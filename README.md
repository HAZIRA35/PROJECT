# SyncTask | Project & Task Management App

SyncTask is a full-stack, visually rich, and highly responsive Project & Task Management application featuring role-based access control (Admin vs. Member). Built as a unified service, it is optimized for rapid local development and a simple, single-click deployment to **Railway**.

## 🚀 Key Features

*   **Authentication**: Secure SignUp & Login with custom JWT-based authentication.
*   **Role-Based Access Control (RBAC)**:
    *   **Admin**: Full permissions to create/delete projects, manage team memberships (assign/remove users), create/edit/delete tasks, and view site-wide metrics.
    *   **Member**: Permissions to view assigned projects, add tasks, edit/move task status across columns (Kanban view), and view individual dashboard metrics.
*   **Interactive Kanban Board**: Status tracking with "To Do", "In Progress", "In Review", and "Done" columns, with modal overlays for deep task configurations.
*   **Aesthetic Dashboard Analytics**:
    *   Custom SVG-animated circular progress chart simulating completion percentage.
    *   High-level status counters (Active Projects, Finished Tasks, Assigned Tasks, Overdue Warning Flag).
    *   Overdue warnings sheet with quick-access status toggles to update tasks directly from the main feed.
*   **Automatic Seeding**: Seeds rich, realistic demonstration data (3 projects, 4 users, and 10+ tasks with overdue and completed items) on startup if the database is blank.

---

## 🛠️ Technology Stack

*   **Backend**: Node.js, Express, SQLite (`sqlite3` DB driver), JWT, and `bcryptjs` for encryption.
*   **Frontend**: React (scaffolded via Vite), React Router DOM (v6), custom modern CSS styled with fluid grid layouts, glassmorphism filters, and smooth micro-animations.
*   **Tooling**: `concurrently` (runs frontend and backend concurrently in dev), `nodemon` (reloads server code dynamically).

---

## 📂 Project Structure

```
├── client/                 # React Frontend (Vite)
│   ├── src/
│   │   ├── components/     # Layout, Sidebar navigation components
│   │   ├── context/        # AuthContext for session & API fetches
│   │   ├── pages/          # Dashboard, Auth, Projects, ProjectDetails
│   │   ├── App.jsx         # App routing structure
│   │   └── index.css       # Global design token styling sheet
│   └── package.json
├── db.js                   # SQLite schema and auto-seeding setup
├── middleware.js           # JWT validation & role permissions middleware
├── server.js               # Express entrypoint serving API routes & frontend build
├── package.json            # Root dependency configuration & scripts
└── README.md               # Documentation
```

---

## ⚙️ Local Development Setup

### Prerequisites
*   Node.js (v18 or higher recommended)
*   npm (v9 or higher)

### 1. Clone the repository and install root dependencies:
```bash
git clone https://github.com/HAZIRA35/PROJECT.git
cd PROJECT
npm install
```

### 2. Run the application in Dev Mode:
```bash
npm run dev
```
This runs:
*   Express backend on `http://localhost:5005`
*   Vite frontend dev server on `http://localhost:5173` (requests to `/api` are automatically proxied to port 5005).

---

## 🌐 Production & Railway Deployment

Since the Express backend serves the static React build, the entire application is optimized to run as a single service on Railway.

### How Railway Builds SyncTask:
1. Railway detects a Node.js project and runs the root `"build"` script.
2. The `"build"` script installs client-side node packages and compiles the React app into `client/dist`.
3. The Express backend serves `client/dist` statically at `/` and handles route fallbacks, while exposing all `/api` endpoints.
4. Data is stored in a local SQLite file (`database.sqlite`).

### Simple Steps to Deploy:
1. Log in to your [Railway Account](https://railway.app/).
2. Click **New Project** -> **Deploy from GitHub repo**.
3. Select this repository (`HAZIRA35/PROJECT`).
4. Click **Deploy**.
5. Once deployed, go to the project settings in Railway and generate a domain to get your **Live URL**.

---

## 💡 Quick Demo Logins

When you launch the app, you can use these pre-seeded demo accounts (passwords are pre-hashed in the database):

*   **Administrator User**:
    *   **Email**: `admin@example.com`
    *   **Password**: `admin123`
*   **Member User**:
    *   **Email**: `sarah@example.com`
    *   **Password**: `member123`