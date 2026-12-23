const numberValue = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

const stringValue = (value) =>
  typeof value === "string" ? value.trim() : undefined;

const dateValue = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const result = (errors, data) =>
  errors.length ? { success: false, errors } : { success: true, data };

const validateCardFields = (body, { required }) => {
  const errors = [];
  const data = {};

  if (required || body.bankName !== undefined) {
    const bankName = stringValue(body.bankName);
    if (!bankName) errors.push("Bank name is required");
    else if (bankName.length > 100) errors.push("Bank name cannot exceed 100 characters");
    else data.bankName = bankName;
  }

  if (required || body.lastFourDigits !== undefined) {
    const lastFourDigits = stringValue(body.lastFourDigits);
    if (!/^\d{4}$/.test(lastFourDigits || "")) {
      errors.push("lastFourDigits must contain exactly 4 digits");
    } else {
      data.lastFourDigits = lastFourDigits;
    }
  }

  for (const [field, label] of [
    ["creditLimit", "Credit limit"],
    ["outstandingAmount", "Outstanding amount"],
  ]) {
    if (!required && body[field] === undefined) continue;
    const value = numberValue(body[field]);
    if (value === undefined) errors.push(`${label} is required and must be a valid number`);
    else if (value < 0) errors.push(`${label} cannot be negative`);
    else data[field] = value;
  }

  if (data.creditLimit !== undefined && data.outstandingAmount !== undefined && data.outstandingAmount > data.creditLimit) {
    errors.push("Outstanding amount cannot exceed credit limit");
  }

  if (required || body.paymentDueDate !== undefined) {
    const paymentDueDate = dateValue(body.paymentDueDate);
    if (!paymentDueDate) errors.push("Payment due date is required and must be a valid date");
    else data.paymentDueDate = paymentDueDate;
  }

  if (!required && !Object.keys(data).length && !errors.length) {
    errors.push("At least one credit card field is required");
  }

  return result(errors, data);
};

export const createCreditCardSchema = {
  body: (body) => validateCardFields(body, { required: true }),
};

export const updateCreditCardSchema = {
  body: (body) => validateCardFields(body, { required: false }),
};

export const getCreditCardsQuerySchema = {
  query(query) {
    const errors = [];
    const data = {};

    for (const field of ["page", "limit"]) {
      if (query[field] === undefined) continue;
      const value = numberValue(query[field]);
      const max = field === "limit" ? 100 : Number.MAX_SAFE_INTEGER;
      if (!Number.isInteger(value) || value < 1 || value > max) {
        errors.push(`${field} must be a positive integer${field === "limit" ? " up to 100" : ""}`);
      } else data[field] = value;
    }

    if (query.sortOrder !== undefined) {
      const sortOrder = String(query.sortOrder).toLowerCase();
      if (!["asc", "desc"].includes(sortOrder)) errors.push("sortOrder must be asc or desc");
      else data.sortOrder = sortOrder;
    }

    return result(errors, data);
  },
};
