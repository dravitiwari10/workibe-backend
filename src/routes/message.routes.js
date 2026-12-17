const {Router} = require("express");
const {protect} = require("../middleware/authMiddleware");
const controller = require("../controllers/message.controller");
const router = Router();
router.use(protect);
router.get("/:connectionId", controller.list);
router.post("/:connectionId", controller.send);
router.post("/:connectionId/read", controller.markRead);
module.exports = router;
