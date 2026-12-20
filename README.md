# LoanShield

**Detect Before You Trust.** LoanShield is a responsive English/Tamil loan-message and suspicious-link checker for HACKDAY 2.0 problem FIN07. It uses a transparent JavaScript rules engine; it does not claim to use a trained machine-learning model.

## Requirements

- Node.js 20.19 or newer
- npm
- MongoDB is recommended for persistent accounts and consent-based scan summaries. Without it, accounts and history are temporary in-memory data.

## Run locally

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The Vite development server proxies `/api` requests to Express on port 3001.

### User and administrator access

- Users create an account from the user sign-in screen. Passwords are hashed with bcrypt; the browser receives an HttpOnly, SameSite=Strict session cookie. User accounts cannot self-select an administrator role.
- Administrator access is a separate sign-in flow. Configure `ADMIN_EMAIL` and an `ADMIN_PASSWORD` of at least 14 characters in `.env`; there is no public admin registration. In production, also set a random `JWT_SECRET` of at least 32 characters and use HTTPS.
- Bcrypt passwords are limited to 72 UTF-8 bytes to avoid bcrypt truncation. User sign-in and administrator sign-in use separate API endpoints and the server assigns roles.
- MongoDB persists `users`, `admins`, opted-in `scans`, `quizResults`, `safetyTips`, and `quizQuestions`. Without MongoDB, the application supports a local-memory demo, but its accounts and records are lost on restart.
- The admin console provides aggregate scan statistics, anonymous trends, application health, user activation controls, and bilingual educational/quiz content management. Admins never see original messages or private user history.

To use persistent history, set `MONGODB_URI` in `.env` to a MongoDB connection string and restart the server. Scan summaries are written only after the user checks the opt-in history box, and are scoped to that user. The database never receives original message text, URLs, OTPs, PINs, passwords, or personal identifiers.

The admin account is bootstrapped from the server environment on startup. Set a unique email and a strong password directly in the ignored `.env` file; do not commit credentials. `JWT_SECRET` must be a high-entropy secret in production.

## Authentication and administration APIs

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/admin-login`, `GET /api/auth/me`, `POST /api/auth/logout`
- Authenticated user endpoints: `POST /api/scan`, `POST /api/link-check`, `GET /api/history`, `GET /api/statistics`, quiz questions and results, safety tips
- Admin-only endpoints: `GET /api/admin/statistics`, `GET /api/admin/users`, `PATCH /api/admin/users/:id`, educational tip and quiz-question management

Sessions use signed JWTs in HttpOnly, SameSite=Strict cookies. Admin APIs verify the account role on every request; users cannot register an administrator role.

## Build and run for deployment

```powershell
npm run build
npm start
```

Express serves the generated frontend from `dist` and the API from `/api`. Set `PORT` and, optionally, `MONGODB_URI` in the deployment environment. Use HTTPS at the deployment edge and keep MongoDB credentials in environment secrets, not source control.

## Features

- English, Tamil, and auto-detected scan language; common Tanglish credential-sharing phrases are detected too.
- Message risk score from 0–100 with low (0–29), medium (30–59), and high (60–100) bands, sentence-level highlighting, warning explanations, and safety actions.
- Local URL pattern checks for HTTP, common shorteners, IP-address hosts, lookalike-like patterns, and unusual domains. Links are never opened, and findings are not presented as proof a URL is malicious or safe.
- Dashboard statistics, recent scans, charts, scan history, safety education, and an interactive quiz.
- Ten English and ten Tamil demo messages across low-, medium-, and high-risk examples.
- Input length checks, JSON body limits, request rate limiting, and basic response security headers.

## Privacy and limitations

Message analysis is performed by the local Express application. The message is returned to the browser only as part of the immediate analysis result and is not retained by the server. History is session-local unless the user opts in; opted-in persistence stores only risk score, detected rule IDs, language, message length, scan ID, and timestamp. The link checker inspects text only and never fetches a supplied URL.

The rules are explainable heuristics, not a guarantee or lender verification service. A low-risk score does not establish that a message is genuine. Independently verify lenders and loan terms before sharing information or sending money.

## Tests

```powershell
npm test
npm run build
```
