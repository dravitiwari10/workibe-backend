module.exports = (req, res, next) => {
  const allowed = new Set((process.env.MODERATOR_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean));
  if (!req.user?.email || !allowed.has(req.user.email.toLowerCase())) {
    return res.status(403).json({success: false, message: "Moderator access required"});
  }
  next();
};
