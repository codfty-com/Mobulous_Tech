import { LOAN_LENDERS } from "../config/loanLenders.js";
import { LOAN_TYPES } from "../models/userLoan.js";

const numberValue = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

const stringValue = (value) => (typeof value === "string" ? value.trim() : undefined);

const dateValue = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const result = (errors, data) => (errors.length ? { success: false, errors } : { success: true, data });

const validateLoanFields = (body, { required }) => {
  const errors = [];
  const data = {};

  if (required || body.loanType !== undefined) {
    const loanType = stringValue(body.loanType);
    if (!LOAN_TYPES.includes(loanType)) errors.push(`loanType must be one of: ${LOAN_TYPES.join(", ")}`);
    else data.loanType = loanType;
  }

  if (required || body.lender !== undefined) {
    const lender = stringValue(body.lender);
    if (!lender) errors.push("Lender is required");
    else if (!LOAN_LENDERS.includes(lender)) errors.push("Lender must be selected from the supported lender list");
    else data.lender = lender;
  }

  for (const [field, label, min, max, integer] of [
    ["principalAmount", "Principal amount", 0, undefined, false],
    ["interestRatePa", "Interest rate p.a.", 0, 100, false],
    ["tenureMonths", "Tenure (months)", 1, 1200, true],
  ]) {
    if (!required && body[field] === undefined) continue;
    const value = numberValue(body[field]);
    if (value === undefined) errors.push(`${label} is required and must be a valid number`);
    else if (integer && !Number.isInteger(value)) errors.push(`${label} must be a whole number`);
    else if (value < min || (max !== undefined && value > max)) errors.push(`${label} must be between ${min}${max !== undefined ? ` and ${max}` : ""}`);
    else if (field === "principalAmount" && value === 0) errors.push("Principal amount must be greater than zero");
    else data[field] = value;
  }

  if (required || body.emiStartDate !== undefined) {
    const emiStartDate = dateValue(body.emiStartDate);
    if (!emiStartDate) errors.push("EMI start date is required and must be a valid date");
    else data.emiStartDate = emiStartDate;
  }

  if (!required && !Object.keys(data).length && !errors.length) errors.push("At least one loan field is required");

  return result(errors, data);
};

export const createLoanSchema = { body: (body) => validateLoanFields(body, { required: true }) };
export const updateLoanSchema = { body: (body) => validateLoanFields(body, { required: false }) };

export const getLoansQuerySchema = {
  query(query) {
    const errors = [];
    const data = {};

    for (const field of ["page", "limit"]) {
      if (query[field] === undefined) continue;
      const value = numberValue(query[field]);
      const max = field === "limit" ? 100 : Number.MAX_SAFE_INTEGER;
      if (!Number.isInteger(value) || value < 1 || value > max) errors.push(`${field} must be a positive integer${field === "limit" ? " up to 100" : ""}`);
      else data[field] = value;
    }

    if (query.sortOrder !== undefined) {
      const sortOrder = String(query.sortOrder).toLowerCase();
      if (!['asc', 'desc'].includes(sortOrder)) errors.push("sortOrder must be asc or desc");
      else data.sortOrder = sortOrder;
    }

    return result(errors, data);
  },
};

