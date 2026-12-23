import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    quantity: { type: Number, required: true, min: Number.MIN_VALUE },
    price: { type: Number, required: true, min: 0 },
    transactionType: { type: String, enum: ["buy", "sell"], required: true },
    transactionDate: { type: Date, required: true },
  },
  { _id: true },
);

const userEtfSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    exchange: { type: String, enum: ["NSE", "BSE"], required: true },
    currency: { type: String, default: "INR", uppercase: true, trim: true },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    averagePurchasePrice: { type: Number, required: true, min: 0, default: 0 },
    currentPrice: { type: Number, min: 0 },
    previousClose: { type: Number, min: 0 },
    transactions: { type: [transactionSchema], default: [] },
    notes: { type: String, trim: true, maxlength: 500 },
    tags: { type: [String], default: [] },
    lastUpdated: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

userEtfSchema.index({ userId: 1, symbol: 1 }, { unique: true });
userEtfSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.model("UserEtf", userEtfSchema);
