import { getIndianEtfQuote, searchIndianEtfs } from "../services/etfData.service.js";

const asForceRefresh = (value) => value === true || value === "true" || value === "1" || value === 1;

const sendError = (res, error) =>
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || "Unable to fetch ETF data",
  });

// Public lookup used before an ETF transaction or watchlist flow is added.
export const searchEtfs = async (req, res) => {
  try {
    const result = await searchIndianEtfs({
      query: req.query.query || req.query.search,
      limit: req.query.limit ?? req.query.count,
      forceRefresh: asForceRefresh(req.query.forceRefresh),
    });
    return res.status(200).json({
      success: true,
      message: "Indian ETFs fetched successfully",
      ...result,
    });
  } catch (error) {
    console.error("ETF search error:", error);
    return sendError(res, error);
  }
};

export const getEtfBySymbol = async (req, res) => {
  try {
    const result = await getIndianEtfQuote(req.params.symbol);
    return res.status(200).json({
      success: true,
      message: "Indian ETF fetched successfully",
      ...result,
    });
  } catch (error) {
    console.error("ETF quote error:", error);
    return sendError(res, error);
  }
};

