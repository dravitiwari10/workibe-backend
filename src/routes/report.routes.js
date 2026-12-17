const {Router} = require("express");
const {protect} = require("../middleware/authMiddleware");
const reports = require("../controllers/report.controller");

const router = Router();
router.post("/", protect, reports.submitReport);
router.get("/mine", protect, reports.listMyReports);
module.exports = router;
