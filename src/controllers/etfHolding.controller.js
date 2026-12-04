import mongoose from "mongoose";
import UserEtf from "../models/userEtf.js";
import { getIndianEtfQuote } from "../services/etfData.service.js";

const isId = (value) => mongoose.Types.ObjectId.isValid(value);
const userIdFor = (req, res) => {
  if (!isId(req.user?.userId)) {
    res.status(400).json({ success: false, message: "A valid authenticated user is required" });
    return null;
  }
  return req.user.userId;
};
const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const sendError = (res, error) => res.status(error.statusCode || 500).json({ success: false, message: error.message || "ETF request failed" });
const cleanText = (value) => String(value || "").trim();

const transactionInput = (body = {}) => {
  const symbol = cleanText(body.symbol).toUpperCase();
  const quantity = Number(body.quantity);
  const price = Number(body.price ?? body.purchasePrice);
  const transactionType = cleanText(body.transactionType || "buy").toLowerCase();
  if (!/^[A-Z0-9.-]+\.(NS|BO)$/.test(symbol)) throw Object.assign(new Error("symbol must be an Indian NSE (.NS) or BSE (.BO) ETF symbol"), { statusCode: 400 });
  if (!Number.isFinite(quantity) || quantity <= 0) throw Object.assign(new Error("quantity must be a number greater than zero"), { statusCode: 400 });
  if (!Number.isFinite(price) || price < 0) throw Object.assign(new Error("price or purchasePrice must be a non-negative number"), { statusCode: 400 });
  if (!["buy", "sell"].includes(transactionType)) throw Object.assign(new Error("transactionType must be buy or sell"), { statusCode: 400 });
  const transactionDate = body.transactionDate ? new Date(body.transactionDate) : new Date();
  if (Number.isNaN(transactionDate.getTime())) throw Object.assign(new Error("transactionDate must be a valid date"), { statusCode: 400 });
  return { symbol, quantity, price, transactionType, transactionDate };
};

const calculatePosition = (transactions) => {
  let quantity = 0;
  let cost = 0;
  for (const transaction of [...transactions].sort((a, b) => new Date(a.transactionDate) - new Date(b.transactionDate))) {
    if (transaction.transactionType === "sell") {
      if (transaction.quantity > quantity + Number.EPSILON) throw Object.assign(new Error(`Cannot sell ${transaction.quantity} ETF units; available quantity is ${quantity}`), { statusCode: 409 });
      cost -= (quantity ? cost / quantity : 0) * transaction.quantity;
      quantity -= transaction.quantity;
    } else {
      quantity += transaction.quantity;
      cost += transaction.quantity * transaction.price;
    }
  }
  return { quantity: Math.abs(quantity) < Number.EPSILON ? 0 : quantity, averagePurchasePrice: quantity > Number.EPSILON ? cost / quantity : 0 };
};

const serialize = (etf) => {
  const data = etf.toObject ? etf.toObject() : etf;
  const currentPrice = data.currentPrice ?? data.averagePurchasePrice;
  const investedAmount = data.quantity * data.averagePurchasePrice;
  const currentValue = data.quantity * currentPrice;
  const profitLoss = currentValue - investedAmount;
  const todayChange = data.previousClose == null ? null : data.quantity * (currentPrice - data.previousClose);
  return { ...data, currentPrice, investedAmount: round(investedAmount), currentValue: round(currentValue), profitLoss: round(profitLoss), profitLossPercentage: investedAmount ? round(profitLoss / investedAmount * 100) : null, todayChange: todayChange == null ? null : round(todayChange) };
};

export const addEtfTransaction = async (req, res) => {
  try {
    const userId = userIdFor(req, res); if (!userId) return;
    const transaction = transactionInput(req.body);
    const market = await getIndianEtfQuote(transaction.symbol);
    const quote = market.data;
    let etf = await UserEtf.findOne({ userId, symbol: transaction.symbol });
    if (!etf) etf = new UserEtf({ userId, symbol: transaction.symbol, name: quote.name, exchange: quote.exchange, currency: quote.currency || "INR" });
    etf.transactions.push(transaction);
    const position = calculatePosition(etf.transactions);
    etf.quantity = position.quantity;
    etf.averagePurchasePrice = position.averagePurchasePrice;
    etf.name = cleanText(req.body.name) || quote.name;
    etf.currentPrice = quote.price ?? etf.currentPrice ?? transaction.price;
    etf.previousClose = quote.previousClose ?? etf.previousClose;
    if (req.body.notes !== undefined) etf.notes = cleanText(req.body.notes) || undefined;
    if (req.body.tags !== undefined) etf.tags = Array.isArray(req.body.tags) ? req.body.tags.map(cleanText).filter(Boolean) : [];
    etf.lastUpdated = new Date();
    await etf.save();
    return res.status(etf.transactions.length === 1 ? 201 : 200).json({ success: true, message: "ETF transaction saved successfully", data: serialize(etf), transactionOptions: ["buy", "sell"] });
  } catch (error) { return sendError(res, error); }
};

export const getEtfs = async (req, res) => {
  try {
    const userId = userIdFor(req, res); if (!userId) return;
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const filter = { userId };
    if (req.query.symbol) filter.symbol = cleanText(req.query.symbol).toUpperCase();
    if (req.query.search) filter.$or = [{ symbol: new RegExp(cleanText(req.query.search), "i") }, { name: new RegExp(cleanText(req.query.search), "i") }];
    const [rows, total] = await Promise.all([UserEtf.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit), UserEtf.countDocuments(filter)]);
    return res.json({ success: true, message: "ETF holdings fetched successfully", data: rows.map(serialize), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { return sendError(res, error); }
};

export const getEtfHoldingById = async (req, res) => {
  try {
    const userId = userIdFor(req, res); if (!userId) return;
    if (!isId(req.params.id)) throw Object.assign(new Error("Invalid ETF holding ID"), { statusCode: 400 });
    const etf = await UserEtf.findOne({ _id: req.params.id, userId });
    if (!etf) throw Object.assign(new Error("ETF holding not found"), { statusCode: 404 });
    return res.json({ success: true, message: "ETF holding fetched successfully", data: serialize(etf) });
  } catch (error) { return sendError(res, error); }
};

export const getEtfHoldings = async (req, res) => {
  try {
    const userId = userIdFor(req, res); if (!userId) return;
    const data = (await UserEtf.find({ userId, quantity: { $gt: 0 } }).sort({ updatedAt: -1 })).map(serialize);
    return res.json({ success: true, message: "Open ETF holdings fetched successfully", data });
  } catch (error) { return sendError(res, error); }
};

const portfolio = async (userId) => (await UserEtf.find({ userId })).map(serialize);
export const getEtfSummary = async (req, res) => {
  try {
    const userId = userIdFor(req, res); if (!userId) return;
    const data = await portfolio(userId);
    const totals = data.reduce((sum, item) => ({ investedAmount: sum.investedAmount + item.investedAmount, currentValue: sum.currentValue + item.currentValue, todayChange: sum.todayChange + (item.todayChange || 0), holdingsCount: sum.holdingsCount + (item.quantity > 0 ? 1 : 0) }), { investedAmount: 0, currentValue: 0, todayChange: 0, holdingsCount: 0 });
    totals.profitLoss = round(totals.currentValue - totals.investedAmount); totals.profitLossPercentage = totals.investedAmount ? round(totals.profitLoss / totals.investedAmount * 100) : null;
    return res.json({ success: true, message: "ETF portfolio summary fetched successfully", data: { ...totals, totalEtfs: data.length } });
  } catch (error) { return sendError(res, error); }
};
export const getEtfNetWorth = getEtfSummary;

export const updateEtf = async (req, res) => {
  try {
    const userId = userIdFor(req, res); if (!userId) return;
    if (!isId(req.params.id)) throw Object.assign(new Error("Invalid ETF holding ID"), { statusCode: 400 });
    const updates = {};
    if (req.body.notes !== undefined) updates.notes = cleanText(req.body.notes) || undefined;
    if (req.body.tags !== undefined) updates.tags = Array.isArray(req.body.tags) ? req.body.tags.map(cleanText).filter(Boolean) : [];
    if (req.body.currentPrice !== undefined) { const value = Number(req.body.currentPrice); if (!Number.isFinite(value) || value < 0) throw Object.assign(new Error("currentPrice must be a non-negative number"), { statusCode: 400 }); updates.currentPrice = value; }
    if (!Object.keys(updates).length) throw Object.assign(new Error("Provide notes, tags, or currentPrice to update"), { statusCode: 400 });
    updates.lastUpdated = new Date();
    const etf = await UserEtf.findOneAndUpdate({ _id: req.params.id, userId }, { $set: updates }, { new: true });
    if (!etf) throw Object.assign(new Error("ETF holding not found"), { statusCode: 404 });
    return res.json({ success: true, message: "ETF holding updated successfully", data: serialize(etf) });
  } catch (error) { return sendError(res, error); }
};

export const deleteEtf = async (req, res) => {
  try {
    const userId = userIdFor(req, res); if (!userId) return;
    if (!isId(req.params.id)) throw Object.assign(new Error("Invalid ETF holding ID"), { statusCode: 400 });
    const etf = await UserEtf.findOneAndDelete({ _id: req.params.id, userId });
    if (!etf) throw Object.assign(new Error("ETF holding not found"), { statusCode: 404 });
    return res.json({ success: true, message: "ETF holding deleted successfully", data: { id: etf.id, symbol: etf.symbol } });
  } catch (error) { return sendError(res, error); }
};

export const refreshEtfPrice = async (req, res) => {
  try {
    const userId = userIdFor(req, res); if (!userId) return;
    if (!isId(req.params.id)) throw Object.assign(new Error("Invalid ETF holding ID"), { statusCode: 400 });
    const etf = await UserEtf.findOne({ _id: req.params.id, userId });
    if (!etf) throw Object.assign(new Error("ETF holding not found"), { statusCode: 404 });
    const { data: quote } = await getIndianEtfQuote(etf.symbol);
    etf.currentPrice = quote.price ?? etf.currentPrice; etf.previousClose = quote.previousClose ?? etf.previousClose; etf.lastUpdated = new Date(); await etf.save();
    return res.json({ success: true, message: "ETF price refreshed successfully", data: serialize(etf) });
  } catch (error) { return sendError(res, error); }
};
