const {Router} = require("express");
const {protect} = require("../middleware/authMiddleware");
const requireModerator = require("../middleware/requireModerator");
const reports = require("../controllers/report.controller");

const router = Router();
router.use(protect, requireModerator);
router.get("/reports", reports.listQueue);
router.patch("/reports/:id", reports.updateStatus);
module.exports = router;
