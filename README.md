# CareerFlow Application

A full-stack job application tracking system with Kanban board, calendar view, and resume management.

## Features

**Dashboard**
- Bento-style home: today's follow-ups, interviews this week, results to record, recruiter follow-ups, applications waiting to hear back
- Pipeline funnel, "reached each stage" chart, rejection reasons, resume performance, offer comparison and replies by source
- Stat tiles and "View all" links open the board already filtered (follow-ups due, offers)

**Job board**
- Kanban board with drag and drop, plus Table and Grid views (bulk move / close / delete in Table)
- Quick filters (follow-up due, upcoming interview, offer stage) and search by company, role or location
- Rejected / no-response / withdrawn jobs move to a collapsible **Closed** lane, with one-click Reopen
- Cards show the next interview, follow-up, offer countdown and days spent in the stage
- Add and edit a job in the same stepped side drawer (Basics, Stages, Recruiter, Pay, More); editing arrives pre-filled and you can jump between steps
- Per-job details drawer: stage pipeline, status, interviews (with Join links), recruiters, compensation, resume, notes, activity log and progress timeline

**Compensation**
- Asked CTC range, fixed / variable / RSU breakdown and your expected CTC
- Offer details with an expiry date, an offered-vs-expected comparison and a rough monthly in-hand estimate for INR offers (new tax regime, PF, professional tax; an estimate, not a payslip)

**Interviews**
- Calendar (default) with Month, Week and Day views; Week and Day are hour-by-hour with each interview at its real time
- List view grouped by Needs action, Today, Tomorrow, This week, Later, Completed and Cancelled
- Interviewers, location and meeting link per interview (Join button), a prep checklist and a questions-asked list
- **Questions bank**: every question you were asked, searchable across all interviews
- Reminders (opt-in browser notifications) and iCal (`.ics`) export

**HR contacts**
- Table with search, follow-up status, sorting and quick filters; add / edit in a side drawer
- Company type (product based with or without DSA, service based, big tech, GCC, startup, fintech / BFSI, consultancy, payroll and more)
- Contact drawer: Call, WhatsApp and Gmail buttons, follow-up reminders, activity log, linked applications and message templates (copy or open in Gmail)
- CSV import / export and a revocable read-only public share link

**Resumes**
- Upload, view, download, rename and delete PDF / DOC / DOCX versions (up to 10 MB); each job picks its resume

**Search and navigation**
- Global search (Ctrl/Cmd + K): applications, interviews, recruiters, resumes and pages
- Sidebar plus a top bar with search, Add job and Add interview; shortcuts `N` (new job) and `/` (search the board)

**Accounts and sessions**
- Username + 6-digit code, Google OAuth, and a one-click demo account with its own private sample data (deleted after 24 hours; "Reload sample data" resets it)
- Shared session with GrowthHub (SSO)

**App and performance**
- Installable PWA with an offline page, service worker, idle prefetching of every page, persisted query cache and an update prompt when a new version is deployed
- Light, Dark or System theme; loading skeletons that match each page and a splash screen
- Field-level encryption at rest (see below)

**Security**
- Helmet headers, CSRF protection, input sanitization, request validation, rate limiting (on by default in production, including a tight limit on demo sign-ups), secure session cookies

## Prerequisites

- Node.js 18+ and npm
- MongoDB (local or cloud instance)
- Google OAuth credentials (optional; code login and guest demo work without)

## Setup Instructions

### 1. Clone and Install Dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Backend Configuration

1. Create a `.env` file in the `backend` directory:

```env
PORT=8000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/platform
SESSION_SECRET=change-me-to-a-long-random-string   # openssl rand -hex 32; must match GrowthHub
ENCRYPTION_KEY=change-me-to-a-long-random-string-32-chars-min   # required in production; see "Data encryption"
JWT_SECRET=change-me-to-another-random-string
FRONTEND_URL=http://localhost:3000
GROWTHHUB_URL=http://localhost:4000
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:4000
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:8000/auth/google/callback
# Optional: COOKIE_DOMAIN, RATE_LIMIT_ENABLED (on in production by default; set false to opt out), AUTH_RATE_LIMIT_ENABLED
```

See `backend/.env.example` for details.

2. Set up Google OAuth:
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select existing
   - Enable Google+ API
   - Create OAuth 2.0 credentials
   - Add authorized redirect URI: `http://localhost:8000/auth/google/callback`
   - Copy Client ID and Client Secret to `.env`

3. Start MongoDB:
   ```bash
   # If using local MongoDB
   mongod
   ```

4. Start the backend server:
   ```bash
   cd backend
   npm run dev
   ```

The backend will run on `http://localhost:8000`

### 3. Frontend Configuration

1. Create a `.env` file in the `frontend` directory:

```env
VITE_API_URL=http://localhost:8000
VITE_GROWTHHUB_URL=http://localhost:4000
```

2. Start the frontend development server:
   ```bash
   cd frontend
   npm run dev
   ```

The frontend will run on `http://localhost:3000`

## Default Setup

New users get default Kanban columns (the guest demo account also gets sample jobs, HR contacts and a resume):
- Applied
- Recruiter Call
- OA
- Phone Screen
- Onsite
- Offer

You can add, rename, or delete columns as needed.

## Project Structure

```
.
├── backend/
│   ├── src/
│   │   ├── config/          # Passport, database config
│   │   ├── controllers/     # Route controllers
│   │   ├── lib/             # Auth, session, demo seed data
│   │   ├── middleware/      # Auth, CSRF, rate limit, sanitize, validation
│   │   ├── models/          # Mongoose models
│   │   ├── routes/          # API routes
│   │   ├── services/        # Business logic
│   │   └── index.ts         # Entry point
│   ├── uploads/             # Resume uploads (created automatically)
│   └── package.json
│
└── frontend/
    ├── src/
    │   ├── components/      # React components
    │   │   ├── ui/          # Shadcn UI components
    │   │   ├── KanbanBoard.tsx
    │   │   ├── JobCard.tsx
    │   │   └── ...
    │   ├── hooks/           # Custom hooks (TanStack Query)
    │   ├── pages/           # Landing, Login, Dashboard (Today), Board, Interviews (+ calendar), Job editor drawer, HR Contacts, Resumes
    │   ├── store/           # Zustand stores
    │   ├── types/           # TypeScript types
    │   ├── lib/             # Utilities, API client
    │   └── App.tsx
    └── package.json
```

## API Endpoints

### Auth (`/auth`)
- `POST /auth/login` - Login with username + 6-digit code
- `POST /auth/register` - Register with username, name and code
- `POST /auth/guest` - Log in to the demo guest account
- `POST /auth/exchange` - Exchange a session token (SSO)
- `GET /auth/google` / `GET /auth/google/callback` - Google OAuth
- `GET /auth/me` - Get current user
- `POST /auth/logout` - Logout
- `POST /auth/regenerate-code` - Generate a new login code
- `GET /auth/sso-session` - Create SSO session for GrowthHub
- `POST /auth/guest/reset` - Reset a demo account's sample data (demo accounts only)

### Columns (`/columns`)
- `GET /` · `POST /` · `PUT /:id` · `DELETE /:id`

### Jobs (`/jobs`)
- `GET /` · `POST /` · `PUT /:id` · `DELETE /:id`
- `GET /?q=` / `GET /?id=` - Search (matched after decryption) or fetch one, used by pickers
- `PATCH /:id/move` - Move job to a different column
- `PATCH /reorder` - Reorder jobs
- `POST /:id/activity` · `DELETE /:id/activity/:activityId` - Per-job activity log (notes, calls, emails)

### Interviews (`/interviews`)
- `GET /` - All interviews
- `POST /` - Create interview
- `GET /jobs/:jobId` - Interviews for a job
- `PUT /:id` · `DELETE /:id`

### HR Contacts (`/hr-contacts`)
- `GET /` · `POST /` · `PUT /:id` · `DELETE /:id`
- `GET /?q=` / `GET /?id=` - Search or fetch one, used by pickers
- `POST /:id/log` · `DELETE /:id/log/:logId` · `PATCH /:id/follow-up` - Activity log and follow-up date
- `GET /share` · `POST /share` · `DELETE /share` - Manage public share link

### Public (`/public`)
- `GET /public/hr-contacts/:token` - Read-only shared HR contacts (no auth)

### Resumes (`/resumes`)
- `POST /upload` - Upload resume (multipart/form-data)
- `GET /` - List resumes
- `GET /:id/file` - Download/preview resume file
- `DELETE /:id`

## Development

### Backend
```bash
cd backend
npm run dev    # Development with hot reload
npm run build  # Build for production
npm start      # Run production build
```

### Frontend
```bash
cd frontend
npm run dev    # Development server
npm run build  # Build for production
npm run preview # Preview production build
npm run lint    # ESLint
```

## Data encryption

Sensitive fields are encrypted at rest with AES-256-GCM before they reach MongoDB, so anyone reading the database sees only ciphertext: company, role, job URL, location, tags, all CTC / expected / offered compensation fields, notes, embedded HR details, HR contact details, interview stage, notes, interviewers, location, meeting link, prep checklist and questions, and resume files and names. API responses return plaintext to the signed-in user.

- Set `ENCRYPTION_KEY` (32+ chars, `openssl rand -hex 32`). Production refuses to start without it. **Losing or changing the key makes existing data unreadable.**
- Existing plaintext records still read fine; encrypt them with `cd backend && npm run encrypt:migrate` (re-runnable).
- `npm run encrypt:verify` runs a round-trip check against a throwaway database.
- `npm run migrate:outcomes` derives each job's unified status (`outcome` + `closeReason`) from legacy per-stage statuses; re-runnable.
- Resumes are stored only in the database (encrypted); nothing is written to disk.
- Not encrypted: usernames, names/emails, dates, stage/column names, and database IDs. This protects against database leaks and casual access, not against someone who can read the server's environment variables.

## Notes

- Resume files are stored encrypted in the database (nothing is written to disk)
- Auth uses an HTTP session cookie (signed with `SESSION_SECRET`); a Bearer token fallback is kept for legacy clients
- Sharing `MONGODB_URI` and `SESSION_SECRET` with GrowthHub gives one login across both apps
- The backend deploys to Vercel (`backend/vercel.json`, `npm run build:vercel`)
- MongoDB is used for data persistence
- Account data responses are `Cache-Control: private, no-cache` (the browser revalidates with ETags); built files under `/assets` are cached for a year
- The service worker only runs in production builds. Each build stamps a new cache version, and open tabs get a "new version available" prompt

## Troubleshooting

1. **MongoDB connection error**: Ensure MongoDB is running and the connection string is correct
2. **OAuth redirect error**: Verify the callback URL matches exactly in Google Cloud Console
3. **File upload errors**: Resumes up to 10 MB in PDF, DOC or DOCX; other types are rejected
4. **CORS errors**: Check that `FRONTEND_URL` in backend `.env` matches your frontend URL

## License

MIT

