const crypto = require("crypto");
const Otp = require("../models/otp");
const User = require("../models/user");
const { sendOtpEmail } = require("../utils/email");

const OTP_TTL_MS = Number(process.env.OTP_TTL_MINUTES || 10) * 60 * 1000;
const OTP_RESEND_SECONDS = Number(process.env.OTP_RESEND_SECONDS || 60);
const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);
const useFixedOtp = process.env.NODE_ENV !== "production" && process.env.DEV_FIXED_OTP === "true";

const digest = (code) => crypto.createHash("sha256").update(code).digest("hex");
const sameDigest = (left, right) => {
  const a = Buffer.from(left || "", "hex");
  const b = Buffer.from(right || "", "hex");
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
};

const generateOtpCode = () =>
  useFixedOtp ? "123123" : crypto.randomInt(100000, 1000000).toString();

const sendOtp = async (email, purpose = "verify_email") => {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail) {
    const error = new Error("Email is required");
    error.statusCode = 400;
    throw error;
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (!user || user.Status === "deleted" || (purpose === "login" && !user.isVerified)) {
    // Use the same response for known and unknown emails on login/reset flows.
    if (purpose === "login" || purpose === "reset_password") return { email: normalizedEmail };
    const error = new Error("No account found for this email");
    error.statusCode = 404;
    throw error;
  }

  const recent = await Otp.findOne({
    email: normalizedEmail,
    purpose,
    createdAt: { $gt: new Date(Date.now() - OTP_RESEND_SECONDS * 1000) },
  }).sort({ createdAt: -1 });
  if (recent) {
    const error = new Error(`Please wait ${OTP_RESEND_SECONDS} seconds before requesting another code`);
    error.statusCode = 429;
    throw error;
  }

  await Otp.updateMany(
    { email: normalizedEmail, purpose, status: "pending" },
    { status: "expired" }
  );

  const code = generateOtpCode();
  await Otp.create({
    email: normalizedEmail,
    otpHash: digest(code),
    purpose,
    status: "pending",
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  if (useFixedOtp) {
    // Test codes are never logged; use the test mailbox or email transport.
    await sendOtpEmail(normalizedEmail, code, purpose, user.name);
  } else {
    await sendOtpEmail(normalizedEmail, code, purpose, user.name);
  }

  return { email: normalizedEmail, expiresInSeconds: Math.floor(OTP_TTL_MS / 1000) };
};

const verifyOtp = async (email, code, purpose = "verify_email") => {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedCode = String(code || "").trim();
  if (!/^\d{6}$/.test(normalizedCode)) {
    const error = new Error("Invalid or expired OTP");
    error.statusCode = 400;
    throw error;
  }

  const record = await Otp.findOne({
    email: normalizedEmail,
    purpose,
    status: "pending",
  }).sort({ createdAt: -1 }).select("+otpHash");

  if (!record || record.expiresAt <= new Date()) {
    if (record) {
      record.status = "expired";
      await record.save();
    }
    const error = new Error("Invalid or expired OTP");
    error.statusCode = 400;
    throw error;
  }

  if (!sameDigest(record.otpHash, digest(normalizedCode))) {
    const updated = await Otp.findOneAndUpdate(
      {_id: record._id, status: "pending", expiresAt: {$gt: new Date()}, attempts: {$lt: OTP_MAX_ATTEMPTS}},
      {$inc: {attempts: 1}},
      {new: true}
    );
    if (updated?.attempts >= OTP_MAX_ATTEMPTS) {
      await Otp.updateOne({_id: record._id, status: "pending"}, {$set: {status: "locked"}});
    }
    const latest = await Otp.findById(record._id).select("status").lean();
    const locked = latest?.status === "locked";
    const error = new Error(locked ? "Too many attempts. Request a new code" : "Invalid or expired OTP");
    error.statusCode = locked ? 429 : 400;
    throw error;
  }

  const consumed = await Otp.findOneAndUpdate(
    {_id: record._id, status: "pending", expiresAt: {$gt: new Date()}, attempts: {$lt: OTP_MAX_ATTEMPTS}},
    {$set: {status: "verified"}},
    {new: true}
  );
  if (!consumed) {
    const error = new Error("Invalid or expired OTP");
    error.statusCode = 400;
    throw error;
  }

  const user = purpose === "verify_email"
    ? await User.findOneAndUpdate({ email: normalizedEmail }, { isVerified: true }, { new: true })
    : await User.findOne({ email: normalizedEmail });

  return { user };
};

module.exports = { sendOtp, verifyOtp };
