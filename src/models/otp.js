const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    otp: {
      type: String,
      select: false,
    },

    otpHash: {
      type: String,
      required: true,
      select: false,
    },

    purpose: {
      type: String,
      enum: ["verify_email", "reset_password", "login"],
      default: "verify_email",
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "verified", "expired", "locked"],
      default: "pending",
    },

    attempts: { type: Number, default: 0 },

    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: true,
  }
);

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpSchema.index({ email: 1, purpose: 1, status: 1, createdAt: -1 });
module.exports = mongoose.model("Otp", otpSchema);
