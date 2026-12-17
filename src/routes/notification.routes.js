const {Router} = require("express");
const {protect} = require("../middleware/authMiddleware");
const controller = require("../controllers/notification.controller");

const router = Router();
router.use(protect);
router.get("/", controller.list);
router.post("/read-all", controller.markAllRead);
router.patch("/:id/read", controller.markRead);
router.put("/device-token", controller.registerDevice);
router.delete("/device-token", controller.removeDevice);
module.exports = router;
