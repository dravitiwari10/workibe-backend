const { Router } = require("express");
const activityRouter = Router();
const { protect } = require("../middleware/authMiddleware");
const activityController = require("../controllers/activity.controller");

/**
 * @route POST /api/activities
 * @description Create a new activity
 */
activityRouter.post("/", protect, activityController.createActivity);

/**
 * @route GET /api/activities?category=coffee&radius=10
 * @description List activities, optionally filtered by category / radius
 */
activityRouter.get("/", protect, activityController.listActivities);

/**
 * @route GET /api/activities/categories
 * @description Return the fixed category list (for dropdown/filter UI)
 * NOTE: must be registered before /:id, or Express will treat
 * "categories" as an :id param and this route will never be reached.
 */
activityRouter.get("/categories", protect, activityController.listCategories);

/**
 * @route GET /api/activities/:id
 */
activityRouter.get("/:id", protect, activityController.getActivityById);
activityRouter.put("/:id", protect, activityController.updateActivity);
activityRouter.patch("/:id/cancel", protect, activityController.cancelActivity);
activityRouter.patch("/:id/join-requests/:userId/approve", protect, (req, res, next) => { req.params.action = "approve"; next(); }, activityController.respondToJoinRequest);
activityRouter.patch("/:id/join-requests/:userId/decline", protect, (req, res, next) => { req.params.action = "decline"; next(); }, activityController.respondToJoinRequest);

/**
 * @route POST /api/activities/:id/join
 */
activityRouter.post("/:id/join", protect, activityController.joinActivity);

/**
 * @route POST /api/activities/:id/leave
 */
activityRouter.post("/:id/leave", protect, activityController.leaveActivity);

module.exports = activityRouter;
