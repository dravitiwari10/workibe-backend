# Testing Workibe APIs in Postman

Import `Workibe.postman_collection.json` and `Workibe.postman_environment.json` into Postman, then select the **Workibe local** environment.

## Configure the environment

- Set `baseUrl` to `http://localhost:5000` for a backend running on this Mac, or to the deployed backend origin. Do not add a trailing slash.
- Set `email` to an inbox you can read. Set `futureScheduledAt` to a future ISO-8601 timestamp before creating an activity, for example `2027-01-15T14:00:00.000Z`.
- Backend registration and OTP endpoints need MongoDB and SMTP environment variables. Uploads need Cloudinary credentials. Push delivery needs Firebase Admin credentials. These services are optional for the endpoints that do not use them.

## Authenticate

For a new account, run **Register · send verification code**, read the email code, set `otp`, then run **Verify registration OTP · create session**. For an existing account, run **Login · send sign-in code**, set `otp`, then run **Verify login OTP · create session**. The verification requests automatically save the access token, refresh token, and user ID to the selected environment. Protected requests use that access token automatically.

Run **Refresh session · rotate refresh token** to test refresh rotation. It saves the replacement access and refresh tokens. Logout revokes the session and clears the saved tokens.

## Test user-to-user flows

Connections, activity approvals, and chat require two accounts. Create a separate Postman environment for each account so each can keep its own token. Set `targetUserId` to the other account's `userId` when sending a request. The pending-request and connection-list requests save useful IDs for later requests.

The collection covers the routes mounted by the backend: health, auth, user profiles/discovery, connections, activities, messaging, notifications, reports/moderation, uploads, places, and reviews. For image upload requests, attach a local JPEG, PNG, or WebP file in the indicated form-data field.
