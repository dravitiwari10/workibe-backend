const User = require("../models/user");
const activityService = require("../services/activityService");
const { ACTIVITY_CATEGORIES } = require("../config/activityCategories");
const notificationService = require("../services/notificationService");

/**
 * POST /api/activities
 * @description Create a new activity
 */
const createActivity = async (req, res) => {
  try {
    const activity = await activityService.createActivity(req.user.id, req.body);
    res.status(201).json({
      success: true,
      message: "Activity created successfully",
      data: activity,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }
};

/**
 * GET /api/activities?category=coffee&radius=10&search=meetup
 * @description List activities, filterable by category/search, sorted by
 * distance when the requesting user's location is known
 */
const listActivities = async (req, res) => {
  try {
    const { category, radius, search } = req.query;
    const radiusKm = radius ? parseFloat(radius) : null;

    const currentUser = await User.findById(req.user.id).select("location");
    const userCoords = currentUser?.location?.coordinates || [0, 0];

    const activities = await activityService.listActivities({
      category,
      search,
      userId: req.user.id, // add this
      userCoords,
      radiusKm,
    });

    res.status(200).json({
      success: true,
      message: "Activities fetched successfully.",
      data: activities,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }
};

/**
 * GET /api/activities/categories
 * @description Return the fixed list of activity categories (for dropdown/filter UI)
 */
const listCategories = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      data: ACTIVITY_CATEGORIES,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }
};

/**
 * GET /api/activities/:id
 * @description Get a single activity with host + participant details
 */
const getActivityById = async (req, res) => {
  try {
    const activity = await activityService.getActivityById(req.params.id, req.user.id);
    res.status(200).json({
      success: true,
      data: activity,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }
};

/**
 * POST /api/activities/:id/join
 * @description Join an activity
 */
const joinActivity = async (req, res) => {
  try {
    const activity = await activityService.joinActivity(req.params.id, req.user.id);
    const participant = activity.participants?.find((p) => p.user.toString() === req.user.id);
    const joinStatus = participant?.status;
    const isApproved = joinStatus === "approved" || !joinStatus;
    if (joinStatus === "requested") {
      await notificationService.createNotification({
        userId: activity.createdBy,
        type: "activity_join_request",
        title: "New activity request",
        body: "A member requested to join your activity.",
        data: {activityId: activity._id.toString(), userId: req.user.id},
      }).catch(() => {});
    }
    res.status(200).json({
      success: true,
      message: isApproved ? "Joined activity successfully" : joinStatus === "requested" ? "Join request sent to the organizer" : "Join request submitted",
      data: activity,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }
};

const respondToJoinRequest = async (req, res) => {
  try {
    const activity = await activityService.respondToJoinRequest(req.params.id, req.user.id, req.params.userId, req.params.action);
    await notificationService.createNotification({
      userId: req.params.userId,
      type: "activity_join_decision",
      title: req.params.action === "approve" ? "Activity request approved" : "Activity request declined",
      body: req.params.action === "approve" ? "You’re confirmed for the activity." : "The organizer declined your request.",
      data: {activityId: activity._id.toString()},
    }).catch(() => {});
    res.status(200).json({success: true, message: `Join request ${req.params.action}d`, data: activity});
  } catch (err) {
    res.status(err.statusCode || 500).json({success: false, message: err.message || "Could not update join request"});
  }
};

const updateActivity = async (req, res) => {
  try {
    const activity = await activityService.updateActivity(req.params.id, req.user.id, req.body || {});
    res.status(200).json({success: true, message: "Activity updated", data: activity});
  } catch (err) {
    res.status(err.statusCode || 500).json({success: false, message: err.message || "Could not update activity"});
  }
};

const cancelActivity = async (req, res) => {
  try {
    const activity = await activityService.cancelActivity(req.params.id, req.user.id);
    const attendeeIds = activity.participants
      .filter((participant) => participant.user.toString() !== req.user.id && (participant.status === "approved" || participant.status === "requested" || !participant.status))
      .map((participant) => participant.user);
    await Promise.all(attendeeIds.map((userId) => notificationService.createNotification({
      userId,
      type: "activity_cancelled",
      title: "Activity cancelled",
      body: `${activity.title} has been cancelled by the organizer.`,
      data: {activityId: activity._id.toString()},
    }).catch(() => {})));
    res.status(200).json({success: true, message: "Activity cancelled", data: activity});
  } catch (err) {
    res.status(err.statusCode || 500).json({success: false, message: err.message || "Could not cancel activity"});
  }
};

/**
 * POST /api/activities/:id/leave
 * @description Leave an activity
 */
const leaveActivity = async (req, res) => {
  try {
    const activity = await activityService.leaveActivity(req.params.id, req.user.id);
    res.status(200).json({
      success: true,
      message: "Left activity successfully",
      data: activity,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }
};

module.exports = {
  createActivity,
  listActivities,
  listCategories,
  getActivityById,
  joinActivity,
  leaveActivity,
  respondToJoinRequest,
  updateActivity,
  cancelActivity,
};
