const express = require("express");
const router = express.Router();
const { register, verifyRegistration, resendVerification, login, verifyLogin, refresh, forgotPassword, resetPassword,logout,changePassword } = require("../controllers/auth.controller");
const { protect } = require("../middleware/authMiddleware");
const {rateLimit} = require("express-rate-limit");
const authRequestLimiter = rateLimit({windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: "draft-8", legacyHeaders: false, message: {success: false, message: "Too many attempts. Please try again later."}});
const otpVerificationLimiter = rateLimit({windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false, message: {success: false, message: "Too many attempts. Please try again later."}});

/**
@route   POST /auth/register
@desc    Register a new user and send an email verification OTP
@access  Public
*/
router.post("/register", authRequestLimiter, register);

/**
 @route   POST /auth/verify-email
 @desc    Verify a user's email using the OTP sent at registration
 @access  Public
 @body    { email, otp }*/ 
router.post("/verify-email", otpVerificationLimiter, verifyRegistration);

router.post("/resend-verification", authRequestLimiter, resendVerification);

/**
@route   POST /auth/login
@desc    Send a sign-in OTP to an existing account
@access  Public
@body    { email }
 */
router.post("/login", authRequestLimiter, login);

/** @route POST /auth/verify-login-otp @body { email, otp } */
router.post("/verify-login-otp", otpVerificationLimiter, verifyLogin);

/** @route POST /auth/refresh @body { refreshToken } */
router.post("/refresh", refresh);

/**
@route   POST /auth/forgot-password
@desc    Send a password reset OTP to the user's email
@access  Public
@body    { email }
 */
router.post("/forgot-password", authRequestLimiter, forgotPassword);

/**
@route   POST /auth/reset-password
@desc    Verify the reset OTP and set a new password
@access  Public
@body    { email, otp, newPassword } */
router.post("/reset-password", otpVerificationLimiter, resetPassword);

/**
@route   POST /auth/logout
@desc    Log the user out by clearing their refresh token
@access  Private (requires valid access token)
@body    {id}
 */
router.post("/logout", protect, logout);

/**
@route   POST /auth/change-password
@desc    Change password for a logged-in user (requires current password)
@access  Private (requires valid access token)
@body    { currentPassword, newPassword }
 */
router.post("/change-password", protect, changePassword);

module.exports = router;
