# CareerFlow Application

A full-stack job application tracking system with Kanban board, calendar view, and resume management.

## Features

- **Kanban Board**: Drag & drop job cards across customizable stages, with filters, tags, job sources and reordering
- **Job Management**: Track company, role, location, tags, resume version, notes (Markdown) and stage history
- **Stage Timeline & Analytics**: Per-job stage timeline, stage charts and follow-up reminders widget
- **Interview Tracking**: Schedule, reschedule and manage interview rounds with status tracking (Scheduled, Cleared, Rejected, Offer Received, etc.) and in-app reminders
- **Calendar View**: Monthly/weekly/daily interview calendar with iCal (`.ics`) export
- **HR Contacts**: Store recruiter/HR contacts with company chips, phone normalization and filtering; share a read-only public link (revocable)
- **Resume Manager**: Upload, preview, download and delete multiple resume versions (PDF, DOC, DOCX, up to 10 MB)
- **Authentication**: Username + 6-digit code login/registration (with code regeneration), Google OAuth, and a one-click guest demo account pre-seeded with sample data
- **GrowthHub SSO**: Shared session with GrowthHub for single sign-on
- **Landing Page & PWA**: Marketing landing page, dark/light theme, offline page, web manifest, SEO metadata
- **Security**: Helmet headers, CSRF protection, input sanitization, request validation, rate limiting, secure session cookies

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
JWT_SECRET=change-me-to-another-random-string
FRONTEND_URL=http://localhost:3000
GROWTHHUB_URL=http://localhost:4000
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:4000
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:8000/auth/google/callback
UPLOAD_DIR=./uploads/resumes
# Optional: COOKIE_DOMAIN, RATE_LIMIT_ENABLED, AUTH_RATE_LIMIT_ENABLED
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
    │   ├── pages/           # Landing, Login, Dashboard, Calendar, Interviews, HR Contacts, Resumes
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

### Columns (`/columns`)
- `GET /` · `POST /` · `PUT /:id` · `DELETE /:id`

### Jobs (`/jobs`)
- `GET /` · `POST /` · `PUT /:id` · `DELETE /:id`
- `PATCH /:id/move` - Move job to a different column
- `PATCH /reorder` - Reorder jobs

### Interviews (`/interviews`)
- `GET /` - All interviews
- `POST /` - Create interview
- `GET /jobs/:jobId` - Interviews for a job
- `PUT /:id` · `DELETE /:id`

### HR Contacts (`/hr-contacts`)
- `GET /` · `POST /` · `PUT /:id` · `DELETE /:id`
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

## Notes

- Resume files are stored in `backend/uploads/resumes/`
- Auth uses an HTTP session cookie (signed with `SESSION_SECRET`); a Bearer token fallback is kept for legacy clients
- Sharing `MONGODB_URI` and `SESSION_SECRET` with GrowthHub gives one login across both apps
- The backend deploys to Vercel (`backend/vercel.json`, `npm run build:vercel`)
- MongoDB is used for data persistence

## Troubleshooting

1. **MongoDB connection error**: Ensure MongoDB is running and the connection string is correct
2. **OAuth redirect error**: Verify the callback URL matches exactly in Google Cloud Console
3. **File upload errors**: Ensure the `uploads/resumes` directory exists and has write permissions
4. **CORS errors**: Check that `FRONTEND_URL` in backend `.env` matches your frontend URL

## License

MIT

