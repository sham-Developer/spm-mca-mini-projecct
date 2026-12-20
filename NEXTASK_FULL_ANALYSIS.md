# NexTask — Comprehensive Project Analysis

> **Project Name:** NexTask (`saas-app`)  
> **Type:** Full-Stack Multi-Role Project, CRM & HR Workspace Suite  
> **Architecture:** Monorepo (Express.js + Socket.io Backend & React 19 + Vite Frontend)  
> **Workspace Root:** `d:\Projects\PROJECT - WEB\mini-project\f-1`

---

## 1. Executive Summary

**NexTask** is a full-stack enterprise workflow management suite that unifies **Project & Task Management**, **Client Relationship Management (CRM)**, **HR & Personnel Operations (Attendance, Leaves, Documents)**, and **Real-Time Notifications** into a single Role-Based Access Control (RBAC) platform.

It solves the fragmentation of using separate tools for project tracking, client pipelines, and employee management by providing three dedicated, role-guarded workspaces:
1. **Executive Admin Workspace (`/admin`)** — Organization-wide analytics, project portfolio & budget oversight, client pipeline management, and HR/personnel administration.
2. **Operational Project Head Workspace (`/head`)** — Project execution, granular task allocation, daily report approvals, deadline extension reviews, and personal leave management.
3. **Team Member Performance Workspace (`/member`)** — Personal task board, status progression, daily work/hours logging, deadline extension requests, and leave/attendance tracking.

---

## 2. Technology Stack & Dependencies

### Root Monorepo (`package.json`)
- **Orchestration:** `concurrently` (`^8.2.2`) — runs backend and frontend simultaneously via `npm run dev`.
- **Shared/Root:** `compression` (`^1.8.2`), `socket.io` (`^4.8.4`).

### Backend (`backend/package.json`)
- **Runtime & Framework:** Node.js + `express` (`^4.19.2`)
- **Real-Time Communication:** `socket.io` (`^4.8.4`)
- **Database Drivers:**
  - `mongodb` (`^7.9.0`) & `mongoose` (`^9.12.1`)
  - `pg` (`^8.23.0`) & `@supabase/supabase-js` (`^2.39.8`)
- **Middleware & Utilities:** `cors` (`^2.8.5`), `compression` (`^1.8.2`), `dotenv` (`^16.4.5`)
- **Dev Tools:** `nodemon` (`^3.1.0`)

### Frontend (`frontend/package.json`)
- **Core:** `react` (`^19.2.8`), `react-dom` (`^19.2.8`), `react-router-dom` (`^7.18.2`)
- **Build & Tooling:** `vite` (`^8.2.0`), `@vitejs/plugin-react` (`^6.0.4`), `oxlint` (`^1.75.0`)
- **Styling & Icons:** `tailwindcss` (`^4.3.3`), `@tailwindcss/vite` (`^4.3.3`), `@iconify/react` (`^6.0.4`), `lucide-react` (`^1.31.0`)
- **Data Visualization & Export:** `recharts` (`^3.10.1`), `exceljs` (`^4.4.0`)
- **Real-Time Client:** `socket.io-client` (`^4.8.4`)

---

## 3. Repository & Directory Structure

```text
f-1/
├── package.json                        # Root monorepo scripts (dev, backend, frontend)
├── backend/
│   ├── .env                            # Environment configuration
│   ├── package.json                    # Backend dependencies
│   ├── index.js                        # Express REST API + Socket.io server
│   ├── db.js                           # PostgreSQL pool & resilient in-memory fallback
│   ├── mongodb.js                      # MongoDB connection module
│   ├── cache.js                        # Server-side caching layer
│   └── schema.sql                      # Relational database schema & seed data
└── frontend/
    ├── package.json                    # Frontend dependencies
    ├── index.html                      # SPA entry HTML
    └── src/
        ├── main.jsx                    # React root mount
        ├── App.jsx                     # Router, Auth state & RBAC ProtectedLayout
        ├── config.js                   # API base URL & environment config
        ├── socket.js                   # Socket.io client instance
        ├── index.css / App.css         # Tailwind CSS v4 & custom styles
        ├── components/
        │   ├── Header.jsx              # Top bar, notifications, profile menu
        │   ├── Sidebar.jsx             # Role-aware navigation drawer
        │   ├── UIProvider.jsx          # Global toast/modal/UI context
        │   ├── Iconify.jsx             # Icon wrapper
        │   └── Skeleton.jsx            # Loading skeleton states
        ├── pages/
        │   ├── Login.jsx               # Public authentication page
        │   ├── AdminDashboard.jsx      # /admin executive KPIs & charts
        │   ├── ClientManagement.jsx    # /admin/clients CRM pipeline
        │   ├── HRManagement.jsx        # /admin/hr personnel, docs & leaves
        │   ├── Projects.jsx            # Shared projects & tasks board (role-scoped)
        │   ├── ProjectHeadDashboard.jsx# /head operational overview
        │   ├── TeamMemberDashboard.jsx # /member personal performance overview
        │   └── LeavesPermissions.jsx   # /head/leaves & /member/leaves
        └── utils/
            ├── clientCache.js          # Client-side request/data caching
            └── exportUtils.js          # ExcelJS / CSV / PDF export utilities
```

---

## 4. Backend Architecture & Persistence

### Dual-Mode Persistence (`backend/db.js` & `backend/mongodb.js`)
- The backend supports database connectivity (PostgreSQL via `pg` / Supabase and MongoDB via `mongodb` / `mongoose`) alongside a resilient in-memory fallback datastore seeded with demo accounts and sample records.
- This ensures the application remains fully functional for local development, demos, and evaluations even if an external cloud database is paused or unreachable.

### Real-Time & Performance
- **Socket.io (`socket.io`):** Pushes real-time updates (such as notifications, task changes, and approval events) to connected clients.
- **Compression (`compression`):** Compresses HTTP responses for faster payload delivery.
- **Caching (`backend/cache.js` & `frontend/src/utils/clientCache.js`):** Reduces redundant queries and speeds up dashboard rendering.

---

## 5. Database Schema (`backend/schema.sql`)

The relational schema defines **8 core tables** (with UUID primary keys and cascading/nullifying foreign keys):

| Table | Purpose | Key Fields |
| :--- | :--- | :--- |
| **`users`** | Stores Admins, Project Heads, and Team Members | `id`, `email` (UNIQUE), `password_hash`, `full_name`, `role` (`admin` \| `project_head` \| `team_member`), `department`, `designation`, `status` (`active` \| `inactive`), `documents` (JSONB), `employment_type` |
| **`clients`** | CRM lead & client onboarding pipeline | `id`, `name`, `email`, `phone`, `company`, `status` (`lead` \| `follow_up` \| `onboarded`), `follow_up_notes` (JSONB), `onboarded_at` |
| **`projects`** | Project portfolio, budgets, and ownership | `id`, `name`, `client_id` (FK → `clients`), `status` (`planning` \| `active` \| `completed` \| `on_hold`), `start_date`, `end_date`, `budget` (NUMERIC 15,2), `project_head_id` (FK → `users`), `category`, `department`, `priority` |
| **`tasks`** | Granular deliverables assigned to members | `id`, `project_id` (FK → `projects`), `title`, `description`, `assigned_to` (FK → `users`), `status` (`todo` \| `in_progress` \| `completed` \| `review`), `progress` (0–100), `start_date`, `end_date` |
| **`deadline_requests`** | Formal task deadline extension workflow | `id`, `task_id` (FK → `tasks`), `requested_by` (FK → `users`), `current_end_date`, `requested_end_date`, `reason`, `status` (`pending` \| `approved` \| `rejected`) |
| **`reports`** | Daily work reports & hours logged per task | `id`, `task_id` (FK → `tasks`), `submitted_by` (FK → `users`), `content`, `hours_spent`, `progress`, `status` (`submitted` \| `approved`) |
| **`project_history`** | Audit trail of project updates & allocations | `id`, `project_id` (FK → `projects`), `action`, `description`, `performed_by`, `created_at` |
| **`notifications`** | In-app user alerts | `id`, `user_id` (FK → `users`), `title`, `message`, `is_read`, `created_at` |

In addition, the REST API in `backend/index.js` exposes **Attendance**, **Leaves**, and **Timesheets** endpoints (`/api/attendance`, `/api/leaves`, `/api/timesheets/summary`).

---

## 6. Complete REST API Reference (`backend/index.js`)

### Authentication & Health
- `POST /api/auth/login` — Authenticates user credentials and returns user profile/role.
- `GET /api/status` — Server and database health check.

### Users & HR Management
- `GET /api/users` — List all employees/users.
- `GET /api/users/:id` — Fetch single user profile.
- `POST /api/users` — Create/onboard a new user.
- `PUT /api/users/:id` — Update user details, role, status, or documents.
- `DELETE /api/users/:id` — Remove a user.

### Clients (CRM)
- `GET /api/clients` — List all clients and leads.
- `POST /api/clients` — Add a new lead/client.
- `PUT /api/clients/:id` — Update client status (`lead` → `follow_up` → `onboarded`) or follow-up notes.
- `DELETE /api/clients/:id` — Delete a client record.

### Projects & Audit History
- `GET /api/projects` — List projects (filtered by role/head where applicable).
- `GET /api/projects/:id` — Get single project details.
- `POST /api/projects` — Create a new project with budget, dates, client, and Project Head.
- `PUT /api/projects/:id` — Update project metadata or status.
- `DELETE /api/projects/:id` — Delete a project.
- `GET /api/projects/:id/history` — Retrieve audit log for a project.

### Tasks
- `GET /api/tasks` — List tasks.
- `POST /api/tasks` — Create and assign a task.
- `PUT /api/tasks/:id` — Update task status, progress, or dates.
- `DELETE /api/tasks/:id` — Delete a task.

### Deadline Requests & Daily Reports
- `GET /api/deadline-requests` — List deadline extension requests.
- `POST /api/deadline-requests` — Submit a new deadline extension request.
- `PUT /api/deadline-requests/:id` — Approve or reject a deadline request.
- `GET /api/reports` — List submitted work reports.
- `POST /api/reports` — Submit a daily work report with hours spent and progress %.
- `PUT /api/reports/:id` — Approve/update a report.

### Notifications, Attendance, Leaves & Timesheets
- `GET /api/notifications/:userId` — Fetch notifications for a user.
- `PUT /api/notifications/:id/read` — Mark a notification as read.
- `GET /api/attendance` — Fetch attendance records.
- `POST /api/attendance` — Log attendance.
- `GET /api/leaves` — Fetch leave requests.
- `POST /api/leaves` — Submit a leave request.
- `PUT /api/leaves/:id` — Approve/reject a leave request.
- `GET /api/timesheets/summary` — Aggregated hours/timesheet summary.

---

## 7. Frontend Architecture & RBAC Routing (`frontend/src/App.jsx`)

- **Session Persistence:** User session is stored in `localStorage` under `saas_user`.
- **`ProtectedLayout` Wrapper:**
  - Redirects unauthenticated users to `/login`.
  - Enforces `allowedRoles` (`['admin']`, `['project_head']`, or `['team_member']`), automatically redirecting unauthorized role access to the user's designated home workspace (`/admin`, `/head`, or `/member`).
  - Renders the responsive `Sidebar`, `Header`, and main content area.

### Route Map
| Role | Route | Component | Page Title |
| :--- | :--- | :--- | :--- |
| Public | `/login` | `Login` | Login |
| `admin` | `/admin` | `AdminDashboard` | Executive Admin Dashboard |
| `admin` | `/admin/clients` | `ClientManagement` | Client Relationship Pipelines |
| `admin` | `/admin/hr` | `HRManagement` | Personnel & HR Management |
| `admin` | `/admin/projects` | `Projects` | Corporate Projects Analytics |
| `project_head` | `/head` | `ProjectHeadDashboard` | Operational Project Head Dashboard |
| `project_head` | `/head/projects` | `Projects` | Workspace Boards & Allocations |
| `project_head` | `/head/leaves` | `LeavesPermissions` | Leaves & Permissions |
| `team_member` | `/member` | `TeamMemberDashboard` | Team Member Dashboard |
| `team_member` | `/member/projects` | `Projects` | My Tasks & Activity Board |
| `team_member` | `/member/leaves` | `LeavesPermissions` | Leaves & Permissions |

---

## 8. Running & Building Locally

```bash
# Run both backend and frontend concurrently from the root
npm run dev

# Or run individually
npm run backend    # Starts Express + Socket.io (nodemon)
npm run frontend   # Starts Vite dev server

# Frontend build & lint
npm run build --prefix frontend
npm run lint --prefix frontend
```

---

## 9. Architectural Strengths & Production Recommendations

### Strengths
- **Clean Separation of Concerns:** Dedicated role-specific dashboards and a shared, role-scoped `Projects` board reduce code duplication.
- **Resilient Data Layer:** Automatic fallback to in-memory data prevents demo/evaluation failures when external databases are offline.
- **Rich UX:** Tailwind CSS v4, Recharts analytics, ExcelJS exports, skeleton loaders, and Socket.io real-time updates.

### Recommended Next Steps for Production
1. **Password Hashing & JWT Auth:** Replace plaintext demo password matching with `bcrypt` hashing and signed `JWT` tokens for API route protection.
2. **Server-Side RBAC Middleware:** Enforce role checks on Express routes in addition to client-side `ProtectedLayout` guards.
3. **Environment Hardening:** Ensure `.env` secrets are excluded from version control and validated at startup.

