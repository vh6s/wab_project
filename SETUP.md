# 🛠️ Project Setup & Getting Started Guide

This document walks you through setting up, configuring, and running both the **Backend** and **Frontend** environments for the project.

---

## 📋 Prerequisites

Before starting, ensure you have the following installed on your machine:
- **[Node.js](https://nodejs.org/)** (v26 Current recommended) & `npm`
- **[Docker](https://www.docker.com/)** and **[Docker Compose](https://docs.docker.com/compose/)**
- **Git**

---

### 📦 Installing Node.js & npm (Latest)

If you do not have Node.js installed yet, choose one of the following methods:

#### Method 1: Using NVM (Node Version Manager - Recommended)
```bash
# 1. Download and install nvm:
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash

# 2. In lieu of restarting the shell:
\. "$HOME/.nvm/nvm.sh"

# 3. Download and install the newest available version of Node.js:
nvm install node
nvm use node
```
*(Tip: In `nvm`, `node` is an alias that always points to the latest current release. If you ever prefer the latest stable LTS, you can use `nvm install --lts`.)*

#### Method 2: Ubuntu / Debian (NodeSource - System-wide)
```bash
# Download and setup NodeSource repository for Node.js 26:
curl -fsSL https://deb.nodesource.com/setup_26.x | sudo -E bash -

# Install Node.js and npm:
sudo apt-get install -y nodejs
```

#### Method 3: Windows & macOS
- **Windows / macOS:** Download installer directly from [nodejs.org](https://nodejs.org/en/download/current).
- **macOS (Homebrew):** `brew install node`

#### Verify Installation
Ensure Node.js and npm are installed correctly:
```bash
node -v   # Should print "v26.x.x"
npm -v    # Should print "11.x.x"
```

---

## 🚀 Quick Start (Single Docker Command)

To build and start the entire system (**PostgreSQL**, **Keycloak**, **DB schema push + initial seed**, **Backend API + Socket.IO**, and **Frontend SPA**) in containers with zero manual `.env` setup:

```bash
docker compose up --build
```

Once healthy, open the application at [http://localhost:3000](http://localhost:3000) (Swagger docs at [http://localhost:4000/api-docs](http://localhost:4000/api-docs), Keycloak at [http://localhost:8080](http://localhost:8080)).

---

## 🛠️ Local Development Setup (Step-by-Step)

### 1. Start PostgreSQL & Keycloak Only
Spin up only the database and Keycloak containers so you can run backend and frontend locally with hot-reload:
```bash
npm run db:up
```
*(Equivalent to `docker compose up -d postgres keycloak keycloak-init`.)*
> Verify the containers are running:
> ```bash
> docker ps
> ```

Keycloak automatically imports the **`boardgames`** realm from `keycloak/realm-export.json` on startup, including the `deskoverz-frontend` OIDC client and pre-configured demo accounts (password: `Password123`).

#### Google přihlášení (volitelné)
Pokud chceš zapnout tlačítko **Pokračovat přes Google**:
1. V [Google Cloud Console](https://console.cloud.google.com/apis/credentials) vytvoř **OAuth client ID** (typ *Web application*) a přidej *Authorized redirect URI*:
   ```text
   http://localhost:8080/realms/boardgames/broker/google/endpoint
   ```
2. Doplň získané `GOOGLE_CLIENT_ID` a `GOOGLE_CLIENT_SECRET` přímo do `backend/.env`.
3. Znovu spusť kontejnery, aby se konfigurace načetla:
   ```bash
   docker compose up -d
   ```

### 2. Configure Environment Variables (Backend)
Create the `.env` configuration file in the `backend/` folder from the template:
```bash
cp backend/.env.template backend/.env
```

Ensure the values in `backend/.env` match your Docker configuration in `compose.yaml`:
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/boardgames?schema=public"
JWT_SECRET="your-generated-256-bit-key-here"
PORT=4000
KEYCLOAK_URL="http://localhost:8080"
KEYCLOAK_REALM="boardgames"
KEYCLOAK_CLIENT_ID="deskoverz-frontend"
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
```

### 3. Install Dependencies
Install packages for the root workspace, backend, and frontend:

```bash
# Install root dependencies (concurrently)
npm install

# Install backend dependencies
cd backend
npm install
cd ..

# Install frontend dependencies
cd frontend
npm install
cd ..
```
*(Or run the shortcut from the root: `npm run install:all`)*

> **Important:** Do **not** use `sudo npm install` (especially when using `nvm`), as it will assign root permissions to `node_modules` and cause `EACCES: permission denied` errors. If you previously ran with `sudo`, fix ownership by running:
> ```bash
> sudo chown -R $USER:$USER .
> ```

### 4. Push Database Schema (Prisma)
Initialize the database tables and apply your Prisma schema:
```bash
npm run db:push
```
*(Or manually via `cd backend && npx prisma db push`)*

### 5. Seed the Database (Recommended for Development)
Populate your database with initial data:

```bash
# Option A: Full development seed (Roles, full BGG CSV games dataset [182k+ games], demo users, and game plugins)
npm run db:seed

# Option B: Seed only the board games catalog from BGG CSV dataset
npm run db:seed:games

# Option C: Production seed only (Essential system roles only)
npm run db:seed:prod
```

> **Granular seed commands (run inside `backend/`):**
> - `npm run db:seed:roles` – Seed only system roles (`USER`, `BUSINESS`, `ADMIN`)
> - `npm run db:seed:games` – Seed the board games catalog from `backend/prisma/data/boardgames2.11.2026.csv` (optional limit: `SEED_GAMES_LIMIT=5000 npm run db:seed:games`)
> - `npm run db:seed:users` – Seed only the development demo accounts (Password: `Password123`)

---

## ⚡ Running Backend & Frontend Together

### Option A: Single Command from Root (Recommended)
Run both backend and frontend concurrently in a single terminal with color-coded logs:

```bash
npm run dev
```

- **[backend]** (blue logs): Express server running on [http://localhost:4000](http://localhost:4000)
- **[frontend]** (green logs): Vite React app running on [http://localhost:3000](http://localhost:3000)

Press `Ctrl + C` once to gracefully stop both servers.

---

### Option B: Two Terminals
If you prefer separate terminal windows:

1. **Terminal 1 – Backend:**
   ```bash
   cd backend
   npm run dev
   ```

2. **Terminal 2 – Frontend:**
   ```bash
   cd frontend
   npm run dev
   ```

---

## 🌐 Network Ports & Services

| Service | Address / URL | Description |
|---|---|---|
| **Frontend** | [http://localhost:3000](http://localhost:3000) | React SPA (Vite + TanStack Router) |
| **Backend API** | [http://localhost:4000](http://localhost:4000) | Express REST API server |
| **Swagger Docs** | [http://localhost:4000/api-docs](http://localhost:4000/api-docs) | Interactive Swagger UI API documentation |
| **Health Check** | [http://localhost:4000/api/health](http://localhost:4000/api/health) | API health check status |
| **PostgreSQL** | `localhost:5432` | Database (`user: postgres`, `password: password`) |
| **Keycloak (OIDC)** | [http://localhost:8080](http://localhost:8080) | Identity Provider (Realm: `boardgames`, Admin: `admin` / `admin`) |
| **Prisma Studio** | [http://localhost:5555](http://localhost:5555) | Web UI database visualizer |

---

## 🔧 Useful Development Commands

- **Seed Database with Sample Data:**
  ```bash
  npm run db:seed
  ```
- **Open Prisma Studio** (visual database browser):
  ```bash
  cd backend
  npx prisma studio
  ```
- **Stop Database Containers:**
  ```bash
  docker compose down
  ```
- **Inspect PostgreSQL Logs:**
  ```bash
  docker compose logs -f postgres
  ```

---

## ❓ Troubleshooting

1. **Database Connection Error:**
   - Verify that Docker is running and the database container is healthy (`docker compose ps`).
   - Check that `DATABASE_URL` in `backend/.env` points to `localhost:5432` with matching credentials.
2. **CORS Errors:**
   - The backend is configured to accept requests from `http://localhost:3000` and `http://localhost:5173`. Make sure your frontend is running on one of these ports.
3. **Port Conflicts:**
   - If port `3000`, `4000`, or `5432` is already in use, check running processes with `lsof -i :<PORT>` and stop the conflicting service.

