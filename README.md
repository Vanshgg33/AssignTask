# TaskFlow — Employee Task Management & Performance Tracking

Production-ready task management and performance tracking platform for teams of 15–20 employees. Replaces Google Sheets workflows with a centralized, role-based system.

---

## Features

- **Role-Based Access Control** — Super Admin, Manager, Employee
- **Task Management** — Create, assign, track, and complete tasks with priority & weight
- **Performance Scoring** — Configurable on-time/late scoring engine
- **Leaderboard** — Monthly, Quarterly, Yearly, All-Time rankings
- **Employee Management** — Full CRUD with department support
- **Reports** — Export to Excel & PDF
- **Holiday Management** — Holiday calendar with due-date warnings
- **Notifications** — In-app + daily cron notifications
- **Dark Mode** — Full dark/light mode support
- **Responsive** — Works on mobile and desktop

---

## Tech Stack

| Layer       | Technology                           |
|-------------|--------------------------------------|
| Frontend    | Next.js 16 (App Router) + TypeScript |
| Database    | PostgreSQL via Supabase              |
| Auth        | Supabase Auth                        |
| UI          | TailwindCSS v4 + shadcn/ui           |
| State       | React Server Components + Server Actions |
| Validation  | Zod v4                               |
| Export      | xlsx + jsPDF                         |
| Deployment  | Vercel                               |

---

## Setup

### 1. Clone & install

```bash
git clone <your-repo>
cd taskflow
npm install
```

### 2. Create Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Note your **Project URL** and **Anon Key** from Settings → API.
3. Note your **Service Role Key** (keep secret — server only).

### 3. Run the database schema

Open the Supabase SQL Editor and run the contents of `database/schema.sql`.

This creates all tables, RLS policies, triggers, and seeds default settings & departments.

### 4. Configure environment variables

```bash
cp .env.local.example .env.local
```

Fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
CRON_SECRET=your-random-secret   # generate: openssl rand -hex 32
```

### 5. Create your first Super Admin

In the Supabase SQL Editor, after creating a user via Authentication → Users → Invite:

```sql
UPDATE public.profiles
SET role = 'super_admin'
WHERE email = 'your-admin@email.com';
```

### 6. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Deployment (Vercel)

```bash
vercel
```

Set all environment variables in Vercel Settings → Environment Variables.

The `vercel.json` configures a daily cron at 8:00 AM UTC to:
- Mark overdue tasks automatically
- Send due-tomorrow notifications
- Send overdue reminders

---

## Role Capabilities

| Feature            | Super Admin | Manager | Employee |
|--------------------|:-----------:|:-------:|:--------:|
| Create employees   | ✓           | ✓       |          |
| Create tasks       | ✓           | ✓       |          |
| View all tasks     | ✓           | ✓       |          |
| Complete tasks     | ✓           | ✓       | ✓        |
| View leaderboard   | ✓           | ✓       | ✓        |
| View reports       | ✓           | ✓       |          |
| Manage holidays    | ✓           | ✓       |          |
| Configure settings | ✓           |         |          |

---

## Scoring Engine

Scores are calculated automatically when a task is marked complete:

```
score = multiplier × task.weight

On-time: multiplier = score_on_time  (default: 100)
Late:    multiplier = score_late     (default: 0)
```

Both multipliers are configurable in **Settings** (Super Admin only).

---

## Project Structure

```
app/
├── (auth)/              # Login, forgot-password, reset-password
├── (dashboard)/         # Protected dashboard routes
│   ├── dashboard/       # Role-specific dashboard
│   ├── tasks/           # Task CRUD + status management
│   ├── employees/       # Employee management
│   ├── leaderboard/     # Performance rankings
│   ├── reports/         # Report generation + export
│   ├── holidays/        # Holiday calendar
│   ├── notifications/   # Notification center
│   └── settings/        # App configuration (admin)
├── api/cron/            # Vercel cron endpoints
components/
├── ui/                  # shadcn/ui components
├── layout/              # Sidebar, Header
├── tasks/               # Task-specific components
├── employees/           # Employee-specific components
├── reports/             # Report components
├── holidays/            # Holiday components
├── notifications/       # Notification components
└── settings/            # Settings components
lib/
├── actions/             # Server Actions (auth, tasks, employees…)
├── supabase/            # Supabase client helpers
├── types/               # TypeScript types
└── utils.ts             # Shared utilities
database/
└── schema.sql           # Complete PostgreSQL schema + RLS + seed
```
