const Activity = require("../models/activity");
const Notification = require("../models/notification");
const notificationService = require("./notificationService");

const REMINDERS = [
  {minutes: 1440, label: "24 hours"},
  {minutes: 60, label: "1 hour"},
];

const sendUpcomingActivityReminders = async () => {
  const now = new Date();
  const cutoff = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const activities = await Activity.find({
    status: "upcoming",
    scheduledAt: {$gt: now, $lte: cutoff},
    participants: {$elemMatch: {$or: [{status: "approved"}, {status: {$exists: false}}]}},
  }).select("title scheduledAt participants").sort({scheduledAt: 1}).limit(5000).lean();

  const pending = [];
  for (const activity of activities) {
    const minutesUntil = (new Date(activity.scheduledAt).getTime() - now.getTime()) / 60000;
    const participants = activity.participants.filter(p => p.user && (p.status === "approved" || !p.status));
    for (const participant of participants) {
      for (const reminder of REMINDERS) {
        if (minutesUntil > reminder.minutes) continue;
        const dedupeKey = `activity:${activity._id}:user:${participant.user}:reminder:${reminder.minutes}`;
        pending.push({
          userId: participant.user,
          type: "activity_reminder",
          title: `Upcoming activity: ${activity.title}`,
          body: `Your activity starts in ${reminder.label}.`,
          data: {activityId: String(activity._id), reminderMinutes: String(reminder.minutes)},
          dedupeKey,
        });
      }
    }
  }

  if (!pending.length) return;
  const existing = new Set(await Notification.distinct("dedupeKey", {dedupeKey: {$in: pending.map(item => item.dedupeKey)}}));
  const due = pending.filter(item => !existing.has(item.dedupeKey));
  for (let i = 0; i < due.length; i += 50) {
    await Promise.all(due.slice(i, i + 50).map(item => notificationService.createUniqueNotification(item)));
  }
};

const startActivityReminderWorker = () => {
  const run = () => sendUpcomingActivityReminders().catch(error => {
    console.error("Activity reminder worker failed:", error.message);
  });
  run();
  const timer = setInterval(run, 60 * 1000);
  timer.unref?.();
  return () => clearInterval(timer);
};

module.exports = {sendUpcomingActivityReminders, startActivityReminderWorker};
