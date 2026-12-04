import YahooFinance from "yahoo-finance2";

const yahooFinance = new YahooFinance({
  suppressNotices: ["yahooSurvey"],
  validation: {
    logErrors: false,
    logOptionsErrors: false,
    allowAdditionalProps: true,
  },
  versionCheck: false,
  logger: {
    info: () => {},
    warn: () => {},
    error: () => {},
    debug: () => {},
    dir: () => {},
  },
});
// added comment for push and test 
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;
const CACHE_MS =
  Number(process.env.ETF_SEARCH_CACHE_DURATION_MINUTES || 2) * 60_000;
const searchCache = new Map();

const asNumber = (value) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const indianExchangeFromSymbol = (symbol) => {
  const normalized = String(symbol || "")
    .trim()
    .toUpperCase();
  if (normalized.endsWith(".NS")) return "NSE";
  if (normalized.endsWith(".BO")) return "BSE";
  return null;
};

const namesFor = (quote) =>
  [
    quote?.displayName,
    quote?.shortName,
    quote?.shortname,
    quote?.longName,
    quote?.longname,
  ].filter(Boolean);

const isIndianEtf = (quote) => {
  const symbol = String(quote?.symbol || "")
    .trim()
    .toUpperCase();
  if (!indianExchangeFromSymbol(symbol)) return false;

  const type = String(quote?.quoteType || quote?.typeDisp || "")
    .trim()
    .toUpperCase();
  const name = namesFor(quote).join(" ");
  const root = symbol.replace(/\.(NS|BO)$/i, "");
  return (
    type === "ETF" ||
    /\b(?:ETF|ETN|exchange[\s-]+traded)\b/i.test(name) ||
    /BEES$/i.test(root)
  );
};

const matchesQuery = (quote, query) => {
  const normalizedQuery = String(query)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  const values = [
    String(quote?.symbol || "").replace(/\.(NS|BO)$/i, ""),
    ...namesFor(quote),
  ];
  return values.some((value) =>
    String(value)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .includes(normalizedQuery),
  );
};

const normalizeEtf = (quote) => {
  const symbol = String(quote?.symbol || "")
    .trim()
    .toUpperCase();
  return {
    symbol,
    name: quote?.longName || quote?.shortName || quote?.displayName || symbol,
    shortName: quote?.shortName || null,
    exchange: indianExchangeFromSymbol(symbol),
    currency: quote?.currency || "INR",
    country: "India",
    instrumentType: "ETF",
    isIndianEtf: true,
    price: asNumber(quote?.regularMarketPrice),
    change: asNumber(quote?.regularMarketChange),
    changePercent: asNumber(quote?.regularMarketChangePercent),
    previousClose: asNumber(quote?.regularMarketPreviousClose),
    dayHigh: asNumber(quote?.regularMarketDayHigh),
    dayLow: asNumber(quote?.regularMarketDayLow),
    volume: asNumber(quote?.regularMarketVolume),
    marketState: quote?.marketState || "UNKNOWN",
    marketTime: quote?.regularMarketTime
      ? new Date(quote.regularMarketTime)
      : null,
  };
};

const normalizeLimit = (value) => {
  if (value === undefined || value === null || value === "")
    return DEFAULT_LIMIT;
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    const error = new Error(
      `limit must be an integer between 1 and ${MAX_LIMIT}`,
    );
    error.statusCode = 400;
    throw error;
  }
  return limit;
};

const requiredQuery = (value) => {
  const query = String(value || "").trim();
  if (!query) {
    const error = new Error("A query or search value is required");
    error.statusCode = 400;
    throw error;
  }
  return query;
};

export const searchIndianEtfs = async ({
  query,
  limit,
  forceRefresh = false,
} = {}) => {
  const cleanQuery = requiredQuery(query);
  const safeLimit = normalizeLimit(limit);
  const cacheKey = `${cleanQuery.toLowerCase()}:${safeLimit}`;
  const cached = searchCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now())
    return cached.value;

  try {
    const response = await yahooFinance.search(
      cleanQuery,
      {
        quotesCount: Math.min(Math.max(safeLimit * 4, 25), 100),
        newsCount: 0,
        region: "IN",
        lang: "en-IN",
      },
      { validateResult: false },
    );
    const seen = new Set();
    const matches = (Array.isArray(response?.quotes) ? response.quotes : [])
      .filter((quote) => isIndianEtf(quote) && matchesQuery(quote, cleanQuery))
      .filter((quote) => {
        const symbol = String(quote.symbol).toUpperCase();
        if (seen.has(symbol)) return false;
        seen.add(symbol);
        return true;
      })
      .slice(0, safeLimit);

    // Autocomplete gives names and symbols but not consistently the latest
    // market fields. Enrich the search results exactly once with live quotes.
    let quoteMap = {};
    if (matches.length) {
      try {
        quoteMap = await yahooFinance.quote(
          matches.map(({ symbol }) => symbol),
          {
            return: "object",
          },
          { validateResult: false },
        );
      } catch (error) {
        console.warn("ETF search quote enrichment failed:", error.message);
      }
    }
    const data = matches.map((item) =>
      normalizeEtf({
        ...item,
        ...(quoteMap?.[item.symbol] ||
          quoteMap?.[String(item.symbol).toUpperCase()] ||
          {}),
        symbol: item.symbol,
      }),
    );

    const value = {
      source: "yahoo-finance2",
      query: cleanQuery,
      total: data.length,
      count: data.length,
      limit: safeLimit,
      meta: {
        region: "IN",
        exchanges: ["NSE", "BSE"],
        provider: "Yahoo Finance",
      },
      data,
    };
    searchCache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_MS });
    return value;
  } catch (cause) {
    if (cause?.statusCode === 400) throw cause;
    const error = new Error("Unable to search Indian ETFs from Yahoo Finance");
    error.statusCode = cause?.statusCode || 502;
    throw error;
  }
};

export const getIndianEtfQuote = async (symbol) => {
  const normalizedSymbol = String(symbol || "")
    .trim()
    .toUpperCase();
  if (!indianExchangeFromSymbol(normalizedSymbol)) {
    const error = new Error(
      "A valid Indian NSE (.NS) or BSE (.BO) ETF symbol is required",
    );
    error.statusCode = 400;
    throw error;
  }

  try {
    const quote = await yahooFinance.quote(
      normalizedSymbol,
      { return: "object" },
      { validateResult: false },
    );
    if (
      !quote ||
      !isIndianEtf({ ...quote, symbol: quote.symbol || normalizedSymbol })
    ) {
      const error = new Error("ETF not found");
      error.statusCode = 404;
      throw error;
    }
    return {
      source: "yahoo-finance2",
      data: normalizeEtf({
        ...quote,
        symbol: quote.symbol || normalizedSymbol,
      }),
    };
  } catch (cause) {
    if (cause?.statusCode) throw cause;
    const error = new Error(
      "Unable to fetch Indian ETF data from Yahoo Finance",
    );
    error.statusCode = 502;
    throw error;
  }
};
