import mongoose from "mongoose";

const userCreditCardSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    bankName: {
      type: String,
      required: true,
      trim: true,
      maxlength: [100, "Bank name cannot exceed 100 characters"],
    },
    lastFourDigits: {
      type: String,
      required: true,
      trim: true,
      match: [/^\d{4}$/, "Last four digits must contain exactly 4 digits"],
    },
    creditLimit: {
      type: Number,
      required: true,
      min: [0, "Credit limit cannot be negative"],
    },
    outstandingAmount: {
      type: Number,
      required: true,
      min: [0, "Outstanding amount cannot be negative"],
    },
    paymentDueDate: {
      type: Date,
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

userCreditCardSchema.index({ userId: 1, paymentDueDate: 1 });
userCreditCardSchema.index({ userId: 1, bankName: 1, lastFourDigits: 1 });

export default mongoose.model("UserCreditCard", userCreditCardSchema);
