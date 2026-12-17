const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema({
  reporter: {type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true},
  targetType: {type: String, enum: ["profile", "activity", "message"], required: true},
  targetId: {type: String, required: true, trim: true},
  reason: {type: String, enum: ["harassment", "spam", "unsafe_meetup", "fake_profile", "inappropriate_content", "other"], required: true},
  details: {type: String, maxlength: 1000, default: ""},
  status: {type: String, enum: ["open", "in_review", "resolved", "dismissed"], default: "open", index: true},
  reviewedBy: {type: mongoose.Schema.Types.ObjectId, ref: "User", default: null},
  reviewedAt: {type: Date, default: null},
}, {timestamps: true});

reportSchema.index({reporter: 1, targetType: 1, targetId: 1, status: 1});

module.exports = mongoose.model("Report", reportSchema);
