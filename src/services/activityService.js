const mongoose = require("mongoose");
const Activity = require("../models/activity");
const { CATEGORY_KEYS } = require("../config/activityCategories");
const Block = require("../models/block");

/**
 * Create a new activity
 */
const createActivity = async (userId, details) => {
  const {
    title,
    description,
    category,
    customCategoryLabel,
    latitude,
    longitude,
    venueName,
    address,
    scheduledAt,
    maxParticipants,
  } = details;

  if (!title || !category || !scheduledAt) {
    const error = new Error("title, category and scheduledAt are required");
    error.statusCode = 400;
    throw error;
  }

  if (new Date(scheduledAt) <= new Date()) {
    const error = new Error("Activity must be scheduled in the future");
    error.statusCode = 400;
    throw error;
  }

  const capacity = Number(maxParticipants);
  if (!Number.isInteger(capacity) || capacity < 2 || capacity > 50) {
    const error = new Error("maxParticipants must be between 2 and 50");
    error.statusCode = 400;
    throw error;
  }

  if (!CATEGORY_KEYS.includes(category)) {
    const error = new Error(`Invalid category. Must be one of: ${CATEGORY_KEYS.join(", ")}`);
    error.statusCode = 400;
    throw error;
  }

  if (category === "other" && !customCategoryLabel) {
    const error = new Error("customCategoryLabel is required when category is 'other'");
    error.statusCode = 400;
    throw error;
  }

  const activity = await Activity.create({
    title,
    description,
    category,
    customCategoryLabel: category === "other" ? customCategoryLabel : "",
    createdBy: userId,
    location: {
      type: "Point",
      coordinates: [longitude || 0, latitude || 0],
      venueName: venueName || "",
      address: address || "",
    },
    scheduledAt,
    maxParticipants: capacity,
    joinApproval: details.joinApproval === "auto" ? "auto" : "manual",
    participants: [{ user: userId, status: "approved" }],
  });

  return activity;
};

/**
 * List activities — filterable by category, and optionally sorted by
 * distance from the requesting user if coordinates + radius are given.
 */
const listActivities = async ({ category, search, userId, userCoords, radiusKm, upcomingOnly = true }) => {
  const hasValidOrigin =
    Array.isArray(userCoords) &&
    userCoords.length === 2 &&
    !(userCoords[0] === 0 && userCoords[1] === 0);

  const matchQuery = {};
  if (userId) {
    const blocks = await Block.find({$or: [{blocker: userId}, {blocked: userId}]}).lean();
    const excludedHostIds = blocks.map((block) => block.blocker.toString() === userId.toString() ? block.blocked : block.blocker);
    matchQuery.createdBy = {$nin: excludedHostIds};
  }
  if (category && category !== "all") matchQuery.category = category;
  if (upcomingOnly) matchQuery.status = { $in: ["upcoming", "ongoing"] };
  if (search) matchQuery.title = { $regex: search, $options: "i" };

  let activities;

  if (!hasValidOrigin) {
    activities = await Activity.find(matchQuery)
      .populate("createdBy", "name photoUrl")
      .sort({ scheduledAt: 1 })
      .lean();
  } else {
    const pipeline = [
      {
        $geoNear: {
          near: { type: "Point", coordinates: userCoords },
          distanceField: "distanceInMeters",
          spherical: true,
          query: matchQuery,
          ...(radiusKm ? { maxDistance: radiusKm * 1000 } : {}),
        },
      },
      { $addFields: { distanceInKm: { $round: [{ $divide: ["$distanceInMeters", 1000] }, 2] } } },
      { $sort: { scheduledAt: 1 } },
      { $project: { distanceInMeters: 0 } },
    ];
    activities = await Activity.aggregate(pipeline);
    await Activity.populate(activities, { path: "createdBy", select: "name photoUrl" });
  }

  return activities.map((a) => ({
    _id: a._id,
    title: a.title,
    category: a.category,
    customCategoryLabel: a.customCategoryLabel,
    host: {
      id: a.createdBy?._id,
      name: a.createdBy?.name || "Unknown",
      avatar: a.createdBy?.photoUrl || "",
    },
    scheduledAt: a.scheduledAt,
    venueName: a.location?.venueName || "",
    address: a.location?.address || "",
    joinedCount: a.participants?.filter((p) => p.status === "approved" || !p.status).length || 0,
    maxParticipants: a.maxParticipants || 0,
    distanceInKm: a.distanceInKm ?? null,
    status: a.status,
    // NEW — lets the frontend disable/hide the Join button correctly
    joinedByMe: userId
      ? a.participants?.some((p) => p.user.toString() === userId.toString() && (p.status === "approved" || !p.status))
      : false,
    joinStatus: userId ? a.participants?.find((p) => p.user.toString() === userId.toString())?.status || null : null,
    isHostedByMe: userId ? a.createdBy?._id?.toString() === userId.toString() : false,
  }));
};

/**
 * Get single activity by id
 */
const getActivityById = async (activityId, currentUserId) => {
  const activity = await Activity.findById(activityId)
    .populate("createdBy", "name profession city")
    .populate("participants.user", "name profession");

  if (!activity) {
    const error = new Error("Activity not found");
    error.statusCode = 404;
    throw error;
  }

  if (currentUserId) {
    const blocked = await Block.exists({$or: [
      {blocker: currentUserId, blocked: activity.createdBy._id},
      {blocker: activity.createdBy._id, blocked: currentUserId},
    ]});
    if (blocked) {
      const error = new Error("Activity not found");
      error.statusCode = 404;
      throw error;
    }
  }

  return activity;
};

/**
 * Join an activity
 */
const joinActivity = async (activityId, userId) => {
  const activity = await Activity.findById(activityId);

  if (!activity) {
    const error = new Error("Activity not found");
    error.statusCode = 404;
    throw error;
  }

  const blocked = await Block.exists({$or: [
    {blocker: userId, blocked: activity.createdBy},
    {blocker: activity.createdBy, blocked: userId},
  ]});
  if (blocked) {
    const error = new Error("You cannot join this activity");
    error.statusCode = 403;
    throw error;
  }

  const alreadyJoined = activity.participants.some(
    (p) => p.user.toString() === userId.toString()
  );
  if (alreadyJoined) {
    const error = new Error("You already joined this activity");
    error.statusCode = 409;
    throw error;
  }

  const approvedCount = activity.participants.filter((p) => p.status === "approved" || !p.status).length;
  if (activity.joinApproval === "auto" && activity.maxParticipants > 0 && approvedCount >= activity.maxParticipants) {
    const error = new Error("This activity is full");
    error.statusCode = 409;
    throw error;
  }

  activity.participants.push({ user: userId, status: activity.joinApproval === "auto" ? "approved" : "requested" });
  await activity.save();

  return activity;
};

const respondToJoinRequest = async (activityId, organizerId, participantId, action) => {
  const activity = await Activity.findById(activityId);
  if (!activity) {
    const error = new Error("Activity not found");
    error.statusCode = 404;
    throw error;
  }
  if (activity.createdBy.toString() !== organizerId.toString()) {
    const error = new Error("Only the organizer can manage join requests");
    error.statusCode = 403;
    throw error;
  }
  const participant = activity.participants.find((item) => item.user.toString() === participantId.toString());
  if (!participant || participant.status !== "requested") {
    const error = new Error("Join request not found");
    error.statusCode = 404;
    throw error;
  }
  if (action === "approve") {
    const approvedCount = activity.participants.filter((item) => item.status === "approved" || !item.status).length;
    if (approvedCount >= activity.maxParticipants) {
      const error = new Error("This activity is full");
      error.statusCode = 409;
      throw error;
    }
    participant.status = "approved";
  } else participant.status = "declined";
  await activity.save();
  return activity;
};

/**
 * Leave an activity
 */
const leaveActivity = async (activityId, userId) => {
  const activity = await Activity.findById(activityId);

  if (!activity) {
    const error = new Error("Activity not found");
    error.statusCode = 404;
    throw error;
  }

  activity.participants = activity.participants.filter(
    (p) => p.user.toString() !== userId.toString()
  );
  await activity.save();

  return activity;
};

const updateActivity = async (activityId, organizerId, changes) => {
  const activity = await Activity.findById(activityId);
  if (!activity) {
    const error = new Error("Activity not found");
    error.statusCode = 404;
    throw error;
  }
  if (activity.createdBy.toString() !== organizerId.toString()) {
    const error = new Error("Only the organizer can edit this activity");
    error.statusCode = 403;
    throw error;
  }
  if (activity.status !== "upcoming") {
    const error = new Error("Only upcoming activities can be edited");
    error.statusCode = 409;
    throw error;
  }
  const allowed = ["title", "description", "category", "customCategoryLabel", "scheduledAt", "maxParticipants", "joinApproval"];
  for (const key of allowed) if (changes[key] !== undefined) activity[key] = changes[key];
  if (changes.maxParticipants !== undefined) {
    const capacity = Number(changes.maxParticipants);
    const confirmed = activity.participants.filter((p) => p.status === "approved" || !p.status).length;
    if (!Number.isInteger(capacity) || capacity < 2 || capacity > 50 || capacity < confirmed) {
      const error = new Error("Capacity must be 2–50 and cannot be lower than confirmed attendees");
      error.statusCode = 400;
      throw error;
    }
    activity.maxParticipants = capacity;
  }
  if (changes.scheduledAt && new Date(changes.scheduledAt) <= new Date()) {
    const error = new Error("Activity must be scheduled in the future");
    error.statusCode = 400;
    throw error;
  }
  if (changes.latitude !== undefined || changes.longitude !== undefined || changes.venueName !== undefined || changes.address !== undefined) {
    const [longitude, latitude] = activity.location.coordinates;
    activity.location = {
      type: "Point",
      coordinates: [Number(changes.longitude ?? longitude), Number(changes.latitude ?? latitude)],
      venueName: changes.venueName ?? activity.location.venueName,
      address: changes.address ?? activity.location.address,
    };
  }
  return activity.save();
};

const cancelActivity = async (activityId, organizerId) => {
  const activity = await Activity.findById(activityId);
  if (!activity) {
    const error = new Error("Activity not found");
    error.statusCode = 404;
    throw error;
  }
  if (activity.createdBy.toString() !== organizerId.toString()) {
    const error = new Error("Only the organizer can cancel this activity");
    error.statusCode = 403;
    throw error;
  }
  if (activity.status !== "upcoming") {
    const error = new Error("Only upcoming activities can be cancelled");
    error.statusCode = 409;
    throw error;
  }
  activity.status = "cancelled";
  return activity.save();
};

module.exports = {
  createActivity,
  listActivities,
  getActivityById,
  joinActivity,
  leaveActivity,
  respondToJoinRequest,
  updateActivity,
  cancelActivity,
};
