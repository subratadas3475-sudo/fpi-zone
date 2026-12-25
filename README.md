# Feni Government Polytechnic Institute — Student Management System

Full-stack Student Management System (`feni-polytechnic-management-system`) for **Feni Government Polytechnic Institute, Bangladesh**, built with a decoupled Next.js frontend, Express.js REST API backend, and MongoDB Atlas.

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS v4 (JavaScript ES Modules)
- **Backend:** Node.js, Express.js 5, REST API (JavaScript ES Modules)
- **Database:** MongoDB Atlas (official `mongodb` Node.js driver v8, Stable API v1 `strict: true`)
- **Authentication:** bcrypt password hashing + JWT in HTTP-only cookies + Role-Based Access Control

## Role Themes & Portals

| Role | Theme | Primary / Secondary | Dashboard Route |
| --- | --- | --- | --- |
| **Admin** | Navy Blue | `#172554` / `#1E3A8A` | `/admin/dashboard` |
| **Teacher** | Forest Green | `#14532D` / `#166534` | `/teacher/dashboard` |
| **Student** | Orange | `#EA580C` / `#F97316` | `/student/dashboard` |

## Implemented Modules

- **Auth & RBAC:** Single `/login` page for all roles, no public registration, inactive account login block, protected backend endpoints and frontend routes (`frontend/src/proxy.js`).
- **Admin Portal:** Dashboard overview, Students, Teachers, Departments, Semesters, Subjects, Subject Assignments, Class Routines (weekly Sunday–Thursday timetable + conflict detection), Notices (PDF/image attachments + audience scoping), Attendance monitoring, Results & configurable grading rules, Study Materials monitoring, Profile.
- **Teacher Portal:** Dashboard overview, My Routine, Attendance taking/updating/history (prevents duplicates), Results bulk entry/draft/publish (configurable grading rules), Study Materials upload/edit/delete (PDF/DOCX/PPTX/images/external links), Notices, Profile.
- **Student Portal:** Dashboard overview, My Attendance (stats & percentage), My Results (published only + subject-wise summary), Class Routine, Notices, Study Materials download/filter, Profile.

## Quick Start (Local Development)

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure environment variables
- Copy `backend/.env.example` → `backend/.env` and fill in `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_*` seed credentials.
- Copy `frontend/.env.local.example` → `frontend/.env.local` (defaults to `NEXT_PUBLIC_API_URL=http://localhost:5000/api`).

### 3. Initialize database & seed accounts
```bash
npm run db:init
npm run seed:admin
npm run seed:academic
```

### 4. Start development servers
```bash
npm run dev
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000`
- API health check: `GET http://localhost:5000/api/health`
- DB health check: `GET http://localhost:5000/api/health/db`

## Production Build & Deployment

```bash
npm run install:prod
npm run build
npm run start
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for full production deployment instructions covering Next.js frontend, Express.js backend, MongoDB Atlas, file storage, and environment variables. See [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) for schema and index documentation.
