const mongoose = require("mongoose");
const Report = require("../models/report");
const User = require("../models/user");
const Activity = require("../models/activity");

const submitReport = async (req, res) => {
  try {
    const {targetType, targetId, reason, details = ""} = req.body || {};
    if (!['profile', 'activity', 'message'].includes(targetType) || !targetId || !['harassment', 'spam', 'unsafe_meetup', 'fake_profile', 'inappropriate_content', 'other'].includes(reason)) {
      return res.status(400).json({success: false, message: "Choose a valid report target and reason"});
    }
    if (targetType !== 'message' && !mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({success: false, message: "Invalid report target"});
    }
    if (targetType === 'profile' && !(await User.exists({_id: targetId}))) {
      return res.status(404).json({success: false, message: "Profile not found"});
    }
    if (targetType === 'activity' && !(await Activity.exists({_id: targetId}))) {
      return res.status(404).json({success: false, message: "Activity not found"});
    }
    const existing = await Report.findOne({reporter: req.user.id, targetType, targetId, status: {$in: ['open', 'in_review']}});
    if (existing) return res.status(409).json({success: false, message: "You have already reported this item"});
    const report = await Report.create({reporter: req.user.id, targetType, targetId, reason, details: String(details).slice(0, 1000)});
    return res.status(201).json({success: true, message: "Report submitted for review", data: report});
  } catch (err) {
    return res.status(500).json({success: false, message: "Could not submit report"});
  }
};

const listMyReports = async (req, res) => {
  const reports = await Report.find({reporter: req.user.id}).sort({createdAt: -1}).limit(100);
  res.status(200).json({success: true, data: reports});
};

const listQueue = async (req, res) => {
  const reports = await Report.find({status: {$in: ['open', 'in_review']}})
    .populate('reporter', 'name email')
    .sort({createdAt: 1})
    .limit(200);
  res.status(200).json({success: true, data: reports});
};

const updateStatus = async (req, res) => {
  const {status} = req.body || {};
  if (!['in_review', 'resolved', 'dismissed'].includes(status)) {
    return res.status(400).json({success: false, message: "Invalid moderation status"});
  }
  const report = await Report.findByIdAndUpdate(req.params.id, {
    status,
    reviewedBy: req.user.id,
    reviewedAt: new Date(),
  }, {new: true, runValidators: true});
  if (!report) return res.status(404).json({success: false, message: "Report not found"});
  return res.status(200).json({success: true, data: report});
};

module.exports = {submitReport, listMyReports, listQueue, updateStatus};
