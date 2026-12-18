const express = require("express");
const cors = require("cors");
const {rateLimit} = require("express-rate-limit");
const helmet = require("helmet");
const morgan = require("morgan");
const userRouter = require("./routes/user.routes");
const authRouter = require("./routes/auth.routes")
const activityRouter = require("./routes/activity.routes");
const connectionRouter = require("./routes/connection.routes");
const reviewRouter = require("./routes/review.routes");
const placeRouter = require("./routes/place.routes");
const reportRouter = require("./routes/report.routes");
const moderationRouter = require("./routes/moderation.routes");
const notificationRouter = require("./routes/notification.routes");
const messageRouter = require("./routes/message.routes");

const routes = require("./routes");

const app = express();

const allowedOrigins = new Set((process.env.ALLOWED_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean));
app.use(cors({origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin))}));
if (process.env.TRUST_PROXY) {
  const trustProxy = process.env.TRUST_PROXY;
  app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
}
app.use(helmet());
app.use(morgan(process.env.NODE_ENV === "production" ? ":method :status :response-time ms" : "dev"));

app.use(express.json({limit: "1mb"}));
app.use(express.urlencoded({ extended: true, limit: "1mb", parameterLimit: 100 }));


app.use("/api", routes);
app.use("/api/user", userRouter);
app.use("/auth", authRouter)
app.use("/api/activities", activityRouter);
app.use("/api/connections", connectionRouter);
app.use("/api/reviews", reviewRouter);
app.use("/api/places", placeRouter);
app.use("/api/reports", reportRouter);
app.use("/api/moderation", moderationRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/messages", messageRouter);
const uploadRouter = require("./routes/upload.routes");
app.use("/api/uploads", uploadRouter);
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const isMulterLimit = err.code?.startsWith("LIMIT_");
  const status = err.statusCode || (err.code === "LIMIT_FILE_SIZE" ? 413 : isMulterLimit ? 400 : err.message?.startsWith("Only JPEG") ? 415 : 500);
  if (status >= 500) console.error("Unhandled error:", err.message);
  res.status(status).json({
    success: false,
    message: status >= 500 ? "Something went wrong" : err.message || "Invalid request",
  });
});

module.exports = app;
