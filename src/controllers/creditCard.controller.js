import mongoose from "mongoose";
import UserCreditCard from "../models/userCreditCard.js";
import { sendError, sendSuccess } from "../utils/http.js";

const validId = (id) => mongoose.isValidObjectId(id);
const bodyFor = (req) => req.validated?.body || req.body;
const queryFor = (req) => req.validated?.query || req.query;

const requestUserId = (req, res) => {
  const userId = req.user?.userId;
  if (!validId(userId)) {
    sendError(res, { statusCode: 400, message: "A valid authenticated user is required" });
    return null;
  }
  return userId;
};

const cardId = (req, res) => {
  if (!validId(req.params.id)) {
    sendError(res, { statusCode: 400, message: "Invalid credit card ID" });
    return null;
  }
  return req.params.id;
};

const validationError = (res, message) =>
  sendError(res, { statusCode: 400, message: "Validation failed", details: [message] });

export const createCreditCard = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    if (!userId) return null;
    const data = await UserCreditCard.create({ userId, ...bodyFor(req) });
    return sendSuccess(res, { statusCode: 201, message: "Credit card added successfully", data });
  } catch (error) {
    console.error("Create credit card error:", error);
    return sendError(res, { statusCode: error.name === "ValidationError" ? 400 : 500, message: error.name === "ValidationError" ? "Validation failed" : "Failed to add credit card" });
  }
};

export const getCreditCards = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    if (!userId) return null;
    const { page = 1, limit = 50, sortOrder = "asc" } = queryFor(req);
    const filter = { userId };
    const [data, total] = await Promise.all([
      UserCreditCard.find(filter).sort({ paymentDueDate: sortOrder === "desc" ? -1 : 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      UserCreditCard.countDocuments(filter),
    ]);
    return sendSuccess(res, { message: "Credit cards fetched successfully", data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    console.error("Get credit cards error:", error);
    return sendError(res, { message: "Failed to fetch credit cards" });
  }
};

export const getCreditCardById = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    const id = cardId(req, res);
    if (!userId || !id) return null;
    const data = await UserCreditCard.findOne({ _id: id, userId });
    return data ? sendSuccess(res, { message: "Credit card fetched successfully", data }) : sendError(res, { statusCode: 404, message: "Credit card not found" });
  } catch (error) {
    console.error("Get credit card error:", error);
    return sendError(res, { message: "Failed to fetch credit card" });
  }
};

export const updateCreditCard = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    const id = cardId(req, res);
    if (!userId || !id) return null;
    const update = bodyFor(req);
    const existing = await UserCreditCard.findOne({ _id: id, userId });
    if (!existing) return sendError(res, { statusCode: 404, message: "Credit card not found" });
    const creditLimit = update.creditLimit ?? existing.creditLimit;
    const outstandingAmount = update.outstandingAmount ?? existing.outstandingAmount;
    if (outstandingAmount > creditLimit) return validationError(res, "Outstanding amount cannot exceed credit limit");
    const data = await UserCreditCard.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
    return sendSuccess(res, { message: "Credit card updated successfully", data });
  } catch (error) {
    console.error("Update credit card error:", error);
    return sendError(res, { statusCode: error.name === "ValidationError" ? 400 : 500, message: error.name === "ValidationError" ? "Validation failed" : "Failed to update credit card" });
  }
};

export const deleteCreditCard = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    const id = cardId(req, res);
    if (!userId || !id) return null;
    const data = await UserCreditCard.findOneAndDelete({ _id: id, userId });
    return data ? sendSuccess(res, { message: "Credit card deleted successfully", data: { id: data._id } }) : sendError(res, { statusCode: 404, message: "Credit card not found" });
  } catch (error) {
    console.error("Delete credit card error:", error);
    return sendError(res, { message: "Failed to delete credit card" });
  }
};
