const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");
require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/database");
const {startActivityReminderWorker} = require("./services/activityReminderService");

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
    const required = ["MONGO_URI", "JWT_SECRET", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"];
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
    await connectDB();
    startActivityReminderWorker();

    app.listen(PORT, () => {
        console.log(`🚀 Server running on port ${PORT}`);
    });
};

startServer().catch((error) => {
    console.error("Application startup failed:", error.message);
    process.exitCode = 1;
});
