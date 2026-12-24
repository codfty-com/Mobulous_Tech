import mongoose from "mongoose";

const LOAN_TYPES = ["Home", "Car", "Personal", "Education"];

const userLoanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    loanType: {
      type: String,
      required: true,
      enum: LOAN_TYPES,
    },
    lender: {
      type: String,
      required: true,
      trim: true,
      maxlength: [100, "Lender name cannot exceed 100 characters"],
    },
    principalAmount: {
      type: Number,
      required: true,
      min: [0.01, "Principal amount must be greater than zero"],
    },
    interestRatePa: {
      type: Number,
      required: true,
      min: [0, "Interest rate cannot be negative"],
      max: [100, "Interest rate cannot exceed 100%"],
    },
    tenureMonths: {
      type: Number,
      required: true,
      min: [1, "Tenure must be at least one month"],
      max: [1200, "Tenure cannot exceed 1200 months"],
    },
    emiStartDate: {
      type: Date,
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

userLoanSchema.index({ userId: 1, emiStartDate: 1 });
userLoanSchema.index({ userId: 1, loanType: 1 });

export { LOAN_TYPES };
export default mongoose.model("UserLoan", userLoanSchema);

