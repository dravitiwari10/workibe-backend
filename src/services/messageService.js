const Connection = require("../models/connection");
const Block = require("../models/block");
const Message = require("../models/message");
const notificationService = require("./notificationService");
const mongoose = require("mongoose");

const requireConversation = async (connectionId, userId) => {
  if (!mongoose.isValidObjectId(connectionId)) { const error = new Error("Conversation not found"); error.statusCode = 404; throw error; }
  const connection = await Connection.findOne({_id: connectionId, status: "accepted", $or: [{requester: userId}, {recipient: userId}]}).lean();
  if (!connection) { const error = new Error("Conversation not found"); error.statusCode = 404; throw error; }
  const otherId = connection.requester.toString() === userId.toString() ? connection.recipient : connection.requester;
  const blocked = await Block.exists({$or: [{blocker: userId, blocked: otherId}, {blocker: otherId, blocked: userId}]});
  if (blocked) { const error = new Error("Messaging is unavailable"); error.statusCode = 403; throw error; }
  return {otherId};
};
const list = async (connectionId, userId, before) => {
  await requireConversation(connectionId, userId);
  const query = {connection: connectionId};
  if (before && !Number.isNaN(Date.parse(before))) query.createdAt = {$lt: new Date(before)};
  return Message.find(query).sort({createdAt: -1}).limit(50).populate("sender recipient", "name photoUrl").lean();
};
const send = async (connectionId, userId, rawBody) => {
  const body = typeof rawBody === "string" ? rawBody.trim() : "";
  if (!body || body.length > 4000) { const error = new Error("Message must be between 1 and 4000 characters"); error.statusCode = 400; throw error; }
  const {otherId} = await requireConversation(connectionId, userId);
  const message = await Message.create({connection: connectionId, sender: userId, recipient: otherId, body});
  await notificationService.createNotification({userId: otherId, type: "message", title: "New message", body: body.slice(0, 120), data: {connectionId: String(connectionId)}}).catch(() => {});
  return message;
};
const markRead = async (connectionId, userId) => {
  await requireConversation(connectionId, userId);
  await Message.updateMany({connection: connectionId, recipient: userId, readAt: null}, {$set: {readAt: new Date()}});
};
module.exports = {list, send, markRead};
