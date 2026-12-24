import mongoose from "mongoose";
import { LOAN_LENDERS } from "../config/loanLenders.js";
import UserLoan from "../models/userLoan.js";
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

const loanId = (req, res) => {
  if (!validId(req.params.id)) {
    sendError(res, { statusCode: 400, message: "Invalid loan ID" });
    return null;
  }
  return req.params.id;
};

export const getLoanLenders = (req, res) => sendSuccess(res, { message: "Loan lenders fetched successfully", data: LOAN_LENDERS });

export const createLoan = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    if (!userId) return null;
    const data = await UserLoan.create({ userId, ...bodyFor(req) });
    return sendSuccess(res, { statusCode: 201, message: "Loan added successfully", data });
  } catch (error) {
    console.error("Create loan error:", error);
    return sendError(res, { statusCode: error.name === "ValidationError" ? 400 : 500, message: error.name === "ValidationError" ? "Validation failed" : "Failed to add loan" });
  }
};

export const getLoans = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    if (!userId) return null;
    const { page = 1, limit = 50, sortOrder = "asc" } = queryFor(req);
    const filter = { userId };
    const [data, total] = await Promise.all([
      UserLoan.find(filter).sort({ emiStartDate: sortOrder === "desc" ? -1 : 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      UserLoan.countDocuments(filter),
    ]);
    return sendSuccess(res, { message: "Loans fetched successfully", data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    console.error("Get loans error:", error);
    return sendError(res, { message: "Failed to fetch loans" });
  }
};

export const getLoanById = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    const id = loanId(req, res);
    if (!userId || !id) return null;
    const data = await UserLoan.findOne({ _id: id, userId });
    return data ? sendSuccess(res, { message: "Loan fetched successfully", data }) : sendError(res, { statusCode: 404, message: "Loan not found" });
  } catch (error) {
    console.error("Get loan error:", error);
    return sendError(res, { message: "Failed to fetch loan" });
  }
};

export const updateLoan = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    const id = loanId(req, res);
    if (!userId || !id) return null;
    const existing = await UserLoan.findOne({ _id: id, userId });
    if (!existing) return sendError(res, { statusCode: 404, message: "Loan not found" });
    const data = await UserLoan.findByIdAndUpdate(id, { $set: bodyFor(req) }, { new: true, runValidators: true });
    return sendSuccess(res, { message: "Loan updated successfully", data });
  } catch (error) {
    console.error("Update loan error:", error);
    return sendError(res, { statusCode: error.name === "ValidationError" ? 400 : 500, message: error.name === "ValidationError" ? "Validation failed" : "Failed to update loan" });
  }
};

export const deleteLoan = async (req, res) => {
  try {
    const userId = requestUserId(req, res);
    const id = loanId(req, res);
    if (!userId || !id) return null;
    const data = await UserLoan.findOneAndDelete({ _id: id, userId });
    return data ? sendSuccess(res, { message: "Loan deleted successfully", data: { id: data._id } }) : sendError(res, { statusCode: 404, message: "Loan not found" });
  } catch (error) {
    console.error("Delete loan error:", error);
    return sendError(res, { message: "Failed to delete loan" });
  }
};

