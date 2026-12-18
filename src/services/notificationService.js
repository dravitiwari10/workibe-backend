const Notification = require("../models/notification");
const User = require("../models/user");
const firebaseAdmin = require("../config/firebaseAdmin");

const createNotification = async ({userId, type, title, body, data = {}}) => {
  const notification = await Notification.create({user: userId, type, title, body, data});
  await sendPush(userId, title, body, data);
  return notification;
};

const createUniqueNotification = async ({userId, type, title, body, data = {}, dedupeKey}) => {
  try {
    const notification = await Notification.create({user: userId, type, title, body, data, dedupeKey});
    await sendPush(userId, title, body, data);
    return notification;
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
};

const sendPush = async (userId, title, body, data) => {
  if (!firebaseAdmin.apps.length) return;
  try {
    const user = await User.findById(userId).select("+fcmTokens");
    const tokens = user?.fcmTokens || [];
    if (!tokens.length) return;
    const result = await firebaseAdmin.messaging().sendEachForMulticast({
      tokens,
      notification: {title, body},
      data: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, String(value)])),
    });
    const invalid = result.responses.flatMap((response, index) =>
      !response.success && ["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(response.error?.code) ? [tokens[index]] : []
    );
    if (invalid.length) await User.findByIdAndUpdate(userId, {$pull: {fcmTokens: {$in: invalid}}});
  } catch (error) {
    console.warn("Push notification delivery failed:", error.code || "delivery_error");
  }
};

const listNotifications = (userId) => Notification.find({user: userId})
  .sort({createdAt: -1})
  .limit(100)
  .lean();

const markRead = async (userId, notificationId) => {
  const result = await Notification.findOneAndUpdate(
    {_id: notificationId, user: userId},
    {$set: {readAt: new Date()}},
    {new: true}
  );
  if (!result) {
    const error = new Error("Notification not found");
    error.statusCode = 404;
    throw error;
  }
  return result;
};

const markAllRead = async (userId) => {
  await Notification.updateMany({user: userId, readAt: null}, {$set: {readAt: new Date()}});
  return {message: "Notifications marked as read"};
};

const registerDeviceToken = async (userId, token) => {
  if (typeof token !== "string" || token.length < 20 || token.length > 4096) {
    const error = new Error("Invalid device token");
    error.statusCode = 400;
    throw error;
  }
  await User.findByIdAndUpdate(userId, {$addToSet: {fcmTokens: token}});
  return {message: "Device registered"};
};

const removeDeviceToken = async (userId, token) => {
  if (token) await User.findByIdAndUpdate(userId, {$pull: {fcmTokens: token}});
  return {message: "Device removed"};
};

module.exports = {createNotification, createUniqueNotification, listNotifications, markRead, markAllRead, registerDeviceToken, removeDeviceToken};
