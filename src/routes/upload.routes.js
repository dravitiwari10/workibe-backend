const { Router } = require("express");
const uploadRouter = Router();
const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");
const uploadController = require("../controllers/upload.controller");
const {rateLimit} = require("express-rate-limit");
const uploadLimiter = rateLimit({windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false});

uploadRouter.post("/", protect, uploadLimiter, upload.single("image"), uploadController.uploadImage);
uploadRouter.post("/multiple", protect, uploadLimiter, upload.array("images", 5), uploadController.uploadMultipleImages);

module.exports = uploadRouter;
