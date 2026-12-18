const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  user: {type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true},
  type: {type: String, enum: ["connection_request", "connection_accepted", "activity_join_request", "activity_join_decision", "activity_updated", "activity_cancelled", "activity_reminder", "message"], required: true},
  title: {type: String, required: true, maxlength: 120},
  body: {type: String, required: true, maxlength: 500},
  data: {type: mongoose.Schema.Types.Mixed, default: {}},
  dedupeKey: {type: String, default: undefined},
  readAt: {type: Date, default: null},
}, {timestamps: true});

notificationSchema.index({user: 1, createdAt: -1});
notificationSchema.index({dedupeKey: 1}, {unique: true, sparse: true});

module.exports = mongoose.model("Notification", notificationSchema);
