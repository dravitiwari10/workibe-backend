const notificationService = require("../services/notificationService");

const list = async (req, res) => {
  const notifications = await notificationService.listNotifications(req.user.id);
  res.status(200).json({success: true, data: notifications});
};

const markRead = async (req, res) => {
  try {
    const notification = await notificationService.markRead(req.user.id, req.params.id);
    return res.status(200).json({success: true, data: notification});
  } catch (err) {
    return res.status(err.statusCode || 500).json({success: false, message: err.message || "Could not update notification"});
  }
};

const markAllRead = async (req, res) => {
  await notificationService.markAllRead(req.user.id);
  res.status(200).json({success: true, message: "Notifications marked as read"});
};

const registerDevice = async (req, res) => {
  try {
    const result = await notificationService.registerDeviceToken(req.user.id, req.body?.token);
    return res.status(200).json({success: true, ...result});
  } catch (err) {
    return res.status(err.statusCode || 500).json({success: false, message: err.message || "Could not register device"});
  }
};

const removeDevice = async (req, res) => {
  const result = await notificationService.removeDeviceToken(req.user.id, req.body?.token);
  res.status(200).json({success: true, ...result});
};

module.exports = {list, markRead, markAllRead, registerDevice, removeDevice};
