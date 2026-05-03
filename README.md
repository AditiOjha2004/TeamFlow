# TeamFlow — Team Task Manager

A full-stack web app for team collaboration with project management, task tracking, and role-based access control.

## 🚀 Live Demo
Deploy to Railway (see below) and use these demo credentials:
- **Admin:** `admin@demo.com` / `password123`
- **Member:** `member@demo.com` / `password123`

---

## ✨ Features

### Authentication
- JWT-based signup/login
- Persistent sessions via localStorage
- Protected API routes
- Role-based access: **Admin** and **Member**

### Projects
- Admins can create, edit, delete projects
- Add/remove team members per project
- Per-project progress tracking
- Active/archived status

### Tasks
- Create tasks with title, description, priority, due date
- Assign tasks to project members
- 4-status Kanban board: **To Do → In Progress → Review → Done**
- Priority levels: Low, Medium, High, Urgent
- Overdue detection (highlighted in red)
- Task comments

### Dashboard
- Stats: total tasks, completed, in progress, projects
- Overdue task count
- Recent activity

### Role-Based Access
| Action | Admin | Member |
|--------|-------|--------|
| Create projects | ✅ | ❌ |
| Delete projects | ✅ | ❌ |
| Add/remove members | ✅ | ❌ |
| Manage user roles | ✅ | ❌ |
| Create tasks | ✅ | ✅ |
| Edit any task | ✅ | ✅ (own only) |
| Delete tasks | ✅ | ✅ (own only) |
| View all tasks | ✅ | Project-scoped |

---

## 🏗️ Architecture

```
teamflow/
├── server.js              # Express entry point
├── src/
│   ├── database.js        # sql.js SQLite wrapper
│   ├── middleware.js       # JWT auth middleware
│   ├── authRoutes.js      # POST /login, /signup, GET /me
│   ├── projectRoutes.js   # CRUD projects + members
│   ├── taskRoutes.js      # CRUD tasks + comments
│   └── userRoutes.js      # Users + dashboard stats
├── public/
│   └── index.html         # Full SPA frontend
├── seed.js                # Demo data seeder
├── railway.toml           # Railway deployment config
└── .env.example
```

**Stack:**
- **Backend:** Node.js + Express
- **Database:** SQLite via sql.js (pure JS, no native binaries)
- **Auth:** JWT (jsonwebtoken) + bcryptjs
- **Frontend:** Vanilla HTML/CSS/JS SPA

---

## ⚙️ Local Development

```bash
# Clone and install
git clone <your-repo>
cd teamflow
npm install

# Configure environment
cp .env.example .env
# Edit .env: set JWT_SECRET

# Seed demo data
node seed.js

# Start server
npm start
# → http://localhost:3000
```

---

## 🚀 Deploy to Railway

### Step 1: Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/<you>/teamflow.git
git push -u origin main
```

### Step 2: Deploy on Railway
1. Go to [railway.app](https://railway.app) → **New Project**
2. Select **Deploy from GitHub repo**
3. Choose your `teamflow` repository
4. Railway auto-detects Node.js and deploys

### Step 3: Set Environment Variables
In Railway project → **Variables**, add:
```
JWT_SECRET=your-very-secret-key-here-min-32-chars
PORT=3000
```

### Step 4: Seed Production Data (Optional)
In Railway → **Deploy** tab → **Run Command**:
```
node seed.js
```

### Step 5: Get Your URL
Railway provides a URL like `https://teamflow-production-xxxx.up.railway.app`

---

## 📡 REST API Reference

### Auth
```
POST /api/auth/signup     { name, email, password, role }
POST /api/auth/login      { email, password }
GET  /api/auth/me         → current user
```

### Projects
```
GET    /api/projects              → list projects
POST   /api/projects              → create (admin)
GET    /api/projects/:id          → project + members
PUT    /api/projects/:id          → update
DELETE /api/projects/:id          → delete (admin)
POST   /api/projects/:id/members  → add member
DELETE /api/projects/:id/members/:userId
```

### Tasks
```
GET    /api/tasks                 → all tasks (scoped by role)
GET    /api/tasks/my              → my assigned tasks
GET    /api/tasks/project/:id     → project tasks
POST   /api/tasks                 → create task
GET    /api/tasks/:id             → task + comments
PUT    /api/tasks/:id             → update
DELETE /api/tasks/:id             → delete
POST   /api/tasks/:id/comments    → add comment
```

### Users
```
GET  /api/users                   → team members
GET  /api/users/:id               → user profile
PUT  /api/users/:id/role          → change role (admin)
GET  /api/users/stats/dashboard   → dashboard stats
```

All endpoints except `/api/auth/*` require `Authorization: Bearer <token>` header.

---

## 🗄️ Database Schema

```sql
users         (id, name, email, password, role, created_at)
projects      (id, name, description, status, owner_id, created_at)
project_members (id, project_id, user_id, role)
tasks         (id, title, description, status, priority, project_id, 
               assignee_id, creator_id, due_date, created_at, updated_at)
comments      (id, task_id, user_id, content, created_at)
```

---

## 🔒 Security
- Passwords hashed with bcryptjs (10 rounds)
- JWT tokens expire in 7 days
- All data access is user-scoped (members only see their projects)
- Input validation on all endpoints
- SQL injection protected via parameterized queries
