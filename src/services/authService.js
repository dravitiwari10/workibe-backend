const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/user");
const otpService = require("./otpService");

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const publicUser = (user) => {
  if (!user) return null;
  const value = user.toObject ? user.toObject() : { ...user };
  delete value.password;
  delete value.refreshToken;
  delete value.refreshTokenHash;
  delete value.refreshTokenExpiresAt;
  delete value.sessionVersion;
  delete value.fcmTokens;
  delete value.__v;
  return value;
};

const requireJwtSecret = () => {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not configured");
  return process.env.JWT_SECRET;
};

// Older account records may still contain the former `private` value.
// Normalize it before saving so legacy accounts can finish OTP verification.
const normalizePrivacyLevel = (user) => {
  const allowed = User.schema.path("privacyLevel").enumValues;
  if (user.privacyLevel === "private") {
    user.privacyLevel = "hidden";
  } else if (!allowed.includes(user.privacyLevel)) {
    user.privacyLevel = "approximate";
  }
};

const createSession = async (user) => {
  const secret = requireJwtSecret();
  const sessionUser = await User.findById(user._id).select("+sessionVersion");
  if (!sessionUser || sessionUser.Status === "deleted") {
    const error = new Error("Account not found");
    error.statusCode = 401;
    throw error;
  }
  sessionUser.sessionVersion = (sessionUser.sessionVersion || 0) + 1;
  normalizePrivacyLevel(sessionUser);
  const accessToken = jwt.sign(
    { id: sessionUser._id.toString(), sessionVersion: sessionUser.sessionVersion, type: "access" },
    secret,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || "15m" }
  );
  const refreshToken = crypto.randomBytes(48).toString("base64url");
  const refreshExpiresAt = new Date(Date.now() + Number(process.env.JWT_REFRESH_DAYS || 30) * 86400000);
  sessionUser.refreshTokenHash = sha256(refreshToken);
  sessionUser.refreshTokenExpiresAt = refreshExpiresAt;
  await sessionUser.save();
  return {
    user: publicUser(sessionUser),
    accessToken,
    refreshToken,
    accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRY || "15m",
    refreshTokenExpiresAt: refreshExpiresAt,
  };
};

const register = async (details) => {
  const email = String(details.email || "").trim().toLowerCase();
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    const error = new Error("A valid email is required");
    error.statusCode = 400;
    throw error;
  }

  const existing = await User.findOne({ email });
  if (existing?.isVerified) {
    const error = new Error("Email already registered");
    error.statusCode = 409;
    throw error;
  }

  const userData = {
    name: details.name || details.fullName || "",
    contact: details.contact || "",
    profession: details.profession || "",
    company: details.company || "",
    experience: Number(details.experience) || 0,
    city: details.city || "",
    bio: details.bio || "",
    hobbies: Array.isArray(details.hobbies) ? details.hobbies : [],
    location: {
      type: "Point",
      coordinates: [Number(details.longitude) || 0, Number(details.latitude) || 0],
    },
  };

  const user = existing
    ? Object.assign(existing, userData)
    : new User({ email, ...userData });
  normalizePrivacyLevel(user);
  await user.save();
  await otpService.sendOtp(email, "verify_email");
  return { user: publicUser(user), email, isVerified: false };
};

const verifyRegistration = async (email, otp) => {
  const { user } = await otpService.verifyOtp(email, otp, "verify_email");
  if (!user || user.Status === "deleted") {
    const error = new Error("Account not found");
    error.statusCode = 404;
    throw error;
  }
  return createSession(user);
};

const resendVerificationCode = async (email) => {
  await otpService.sendOtp(email, "verify_email");
  return { message: "Verification code sent" };
};

const requestLoginCode = async (email) => {
  await otpService.sendOtp(email, "login");
  // Keep the response identical for unknown and known addresses.
  return { message: "If the account can sign in, a verification code has been sent" };
};

const verifyLoginCode = async (email, otp) => {
  const { user } = await otpService.verifyOtp(email, otp, "login");
  if (!user || !user.isVerified || user.Status === "deleted") {
    const error = new Error("Invalid or expired OTP");
    error.statusCode = 401;
    throw error;
  }
  return createSession(user);
};

const refreshSession = async (refreshToken) => {
  if (typeof refreshToken !== "string" || refreshToken.length < 40) {
    const error = new Error("Invalid or expired refresh token");
    error.statusCode = 401;
    throw error;
  }
  const user = await User.findOne({ refreshTokenHash: sha256(refreshToken) })
    .select("+refreshTokenHash +refreshTokenExpiresAt +sessionVersion");
  if (!user || user.Status === "deleted" || !user.refreshTokenExpiresAt || user.refreshTokenExpiresAt <= new Date()) {
    const error = new Error("Invalid or expired refresh token");
    error.statusCode = 401;
    throw error;
  }
  return createSession(user);
};

const logout = async (userId, deviceToken) => {
  await User.findByIdAndUpdate(userId, {
    $unset: { refreshTokenHash: 1, refreshTokenExpiresAt: 1 },
    $inc: { sessionVersion: 1 },
    ...(typeof deviceToken === "string" && deviceToken.length < 4096 ? {$pull: {fcmTokens: deviceToken}} : {}),
  });
  return { message: "Logged out" };
};

const forgotPassword = async (email) => {
  await otpService.sendOtp(email, "reset_password");
  return { message: "If the account exists, a reset code has been sent" };
};

const resetPassword = async (email, otp, newPassword) => {
  const { user } = await otpService.verifyOtp(email, otp, "reset_password");
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }
  user.password = await bcrypt.hash(newPassword, 10);
  user.refreshTokenHash = "";
  user.refreshTokenExpiresAt = null;
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  await user.save();
  return { message: "Password reset successfully" };
};

// Kept for existing accounts and older clients during migration. The MVP
// mobile client uses email OTP and does not expose password sign-in.
const login = async (email, password) => {
  const user = await User.findOne({ email: String(email || "").trim().toLowerCase() }).select("+password");
  if (!user || !user.password || !user.isVerified || user.Status === "deleted" || !(await bcrypt.compare(password || "", user.password))) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }
  return createSession(user);
};

const changePassword = async (userId, currentPassword, newPassword) => {
  const user = await User.findById(userId).select("+password");
  if (!user?.password || !(await bcrypt.compare(currentPassword || "", user.password))) {
    const error = new Error("Current password is incorrect");
    error.statusCode = 401;
    throw error;
  }
  user.password = await bcrypt.hash(newPassword, 10);
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  user.refreshTokenHash = "";
  user.refreshTokenExpiresAt = null;
  await user.save();
  return { message: "Password changed successfully. Please sign in again." };
};

module.exports = {
  register,
  verifyRegistration,
  resendVerificationCode,
  requestLoginCode,
  verifyLoginCode,
  refreshSession,
  login,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
};
