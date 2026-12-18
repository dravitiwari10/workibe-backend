# Workibe Backend

Backend API for **Workibe** — a professional networking and real-world meetup platform built with Node.js, Express.js, MongoDB Atlas, and Firebase.

## 🚀 Tech Stack

- Node.js
- Express.js
- MongoDB Atlas
- Mongoose
- Firebase Admin SDK
- JWT Authentication
- Nodemailer (Email OTP)
- Firebase Cloud Messaging
- MongoDB-backed direct messages between accepted connections

---

## 📂 Project Structure

```
workibe-backend
│
├── src
│   ├── config
│   ├── controllers
│   ├── middleware
│   ├── models
│   ├── routes
│   ├── services
│   ├── utils
│   ├── validations
│   ├── app.js
│   └── server.js
│
├── .env
├── .gitignore
├── package.json
└── README.md
```

---

## 📦 Installation

Clone the repository

```bash
git clone <repository-url>
```

Navigate into the project

```bash
cd workibe-backend
```

Install dependencies

```bash
npm install
```

---

## ⚙️ Environment Variables

Create a `.env` file in the project root.

Example:

```env
PORT=5000

MONGO_URI=

JWT_SECRET=

JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_DAYS=30

OTP_TTL_MINUTES=10
OTP_RESEND_SECONDS=60
OTP_MAX_ATTEMPTS=5

SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=Workibe <no-reply@example.com>

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

FIREBASE_PROJECT_ID=

FIREBASE_CLIENT_EMAIL=

FIREBASE_PRIVATE_KEY=

MODERATOR_EMAILS=moderator@example.com
ALLOWED_ORIGINS=https://app.example.com
TRUST_PROXY=1
```

Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` to enable Firebase Cloud Messaging. Keep all secrets in the deployment environment; never commit a populated `.env` file. For local OTP tests, the fixed test code is disabled by default and must only be enabled outside production with `DEV_FIXED_OTP=true`.

`ALLOWED_ORIGINS` is a comma-separated allowlist for browser clients; native mobile requests without an `Origin` header are allowed. Set `TRUST_PROXY` to the number of trusted reverse-proxy hops used by your hosting provider. Rate limits use an in-memory store and are per process; configure a shared rate-limit store before running multiple backend instances.

---

## ▶️ Running the Project

Development

```bash
npm run dev
```

Production

```bash
npm start
```

---

## 🌐 API Base URL

```
http://localhost:5000/api
```

---

## 📌 Features

- Email OTP Authentication
- Short-lived access JWTs and rotating, hashed refresh tokens
- Privacy-aware discovery, blocking, and reporting with moderator review endpoints
- Activity join requests, host decisions, editing, and cancellation
- Scheduled 24-hour and 1-hour activity reminders with duplicate suppression
- Direct messages restricted to accepted, unblocked connections
- In-app notifications with optional Firebase Cloud Messaging delivery
- JWT Authentication
- User Profile
- Nearby User Discovery
- Activity Management
- Connection Requests
- Firebase Chat
- Push Notifications
- Block & Report Users

---

## 📁 Modules

### Authentication

- Send OTP
- Verify OTP
- Refresh Token
- Logout

### User

- Get Profile
- Update Profile
- Delete Account

### Discovery

- Nearby Professionals
- Profession Filter
- City Filter
- Interest Filter

### Activities

- Create Activity
- Update Activity
- Join Activity
- Cancel Activity

### Connections

- Send Request
- Accept Request
- Reject Request
- Remove Connection

### Notifications

- List Notifications
- Mark as Read

### Reports

- Report User
- Report Activity
- Report Message

---

## 🔒 Authentication

Protected APIs require:

```
Authorization: Bearer <access_token>
```

---

## 📋 Scripts

Development

```bash
npm run dev
```

Production

```bash
npm start
```

---

## 🛠 Database

MongoDB Atlas

Collections

- users
- otp
- activities
- activityParticipants
- connections
- notifications
- reports

Firebase Firestore

- threads
- messages

---

## 👨‍💻 Development Workflow

1. Clone repository
2. Install dependencies
3. Configure `.env`
4. Start server
5. Test APIs using Postman or Thunder Client

---

## 📄 License

ISC
