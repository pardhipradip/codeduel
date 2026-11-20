# ⚔️ CodeDuel — Real-Time Multiplayer Cloud Competitive Coding Platform

> **A 100% Free-Tier, Zero-Local-Server Cloud Platform for Real-Time Competitive Programming Duels, Practice Sandboxes, Anti-Cheat Enforcement, and Live Multiplayer Battles.**

[![Vite](https://img.shields.io/badge/Frontend-React_18_%2B_Vite-646CFF?logo=vite)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Backend-Node.js_%2B_Express-339933?logo=node.js)](https://nodejs.org/)
[![Supabase](https://img.shields.io/badge/Database_%26_Auth-Supabase_PostgreSQL-3ECF8E?logo=supabase)](https://supabase.com/)
[![Judge0](https://img.shields.io/badge/Sandbox-Judge0_CE-00ADD8?logo=docker)](https://ce.judge0.com/)
[![License](https://img.shields.io/badge/Cost-₹0_Free_Cloud-brightgreen)](#cloud-computing-service-models--zero-cost-matrix)

---

## 📑 Table of Contents
1. [Executive Summary](#-executive-summary)
2. [System Architecture Diagram](#-system-architecture-diagram)
3. [Cloud Computing Service Models & Zero-Cost Matrix](#-cloud-computing-service-models--zero-cost-matrix)
4. [Core Features & Engineering Highlights](#-core-features--engineering-highlights)
5. [Mathematical & Algorithmic Foundations](#-mathematical--algorithmic-foundations)
6. [Project Monorepo Directory Structure](#-project-monorepo-directory-structure)
7. [Local Quickstart Guide](#-local-quickstart-guide)
8. [Step-by-Step Cloud Deployment Guide](#-step-by-step-cloud-deployment-guide)
9. [Viva Voce & Technical Defense Q&A](#-viva-voce--technical-defense-qa)

---

## 🚀 Executive Summary

**CodeDuel** is a production-ready, cloud-native real-time multiplayer coding duel platform built to prove that enterprise-grade interactive web applications can be designed, deployed, and scaled indefinitely on **100% free cloud services with zero credit cards and zero hosting fees**.

Unlike traditional coding platforms that require heavy local servers or expensive cloud compute, CodeDuel splits concerns across specialized cloud platforms:
- **Client (PaaS)**: React (Vite) + Tailwind CSS + Monaco Editor deployed on **Vercel Edge Network**.
- **Server (PaaS)**: Node.js Express API on **Render Free Web Service**, kept awake 24/7 via **UptimeRobot** synthetic health monitoring.
- **Data & Realtime (DBaaS / BaaS)**: PostgreSQL, JWT Authentication, and WebSockets hosted on **Supabase** with Row-Level Security (RLS).
- **Execution Engine (IaaS Sandbox)**: Isolated containerized compilers (GCC 9.2, Python 3.8) via **Judge0 CE Public Cloud Sandbox**.

---

## 🏛️ System Architecture Diagram

```
                                      +------------------------------------+
                                      |            USER BROWSER            |
                                      |  (React + Monaco Editor + Realtime)|
                                      +-----------------+------------------+
                                                        |
                    +-----------------------------------+-----------------------------------+
                    | HTTPS REST / Bearer JWT                                              | WebSockets (Realtime)
                    v                                                                      v
      +-----------------------------+                                        +-----------------------------+
      |       RENDER BACKEND        |                                        |      SUPABASE PLATFORM      |
      |   Node.js / Express API     |                                        |  (PostgreSQL + RLS + Auth)  |
      |   (Keep-Alive via Uptime)   |                                        +--------------+--------------+
      +--------------+--------------+                                                       ^
                     |                                                                      |
                     | Submits User Code                                                    | Service Role
                     | & Queries Secret Tests                                               | Verification
                     v                                                                      v
      +-----------------------------+                                        +-----------------------------+
      |       JUDGE0 CE CLOUD       |                                        |    Postgres Realtime Pub    |
      |  Isolated Compiler Sandbox  |                                        |  - room-wait:${code}        |
      |  (C, C++, Python 3.8)       |                                        |  - room:${code}             |
      +-----------------------------+                                        |  - room:${code}:watch       |
                                                                             +-----------------------------+
```

---

## ☁️ Cloud Computing Service Models & Zero-Cost Matrix

Every cloud provider utilized in this project was selected to fulfill university requirements for cloud computing models while incurring exactly **₹0.00** in operational costs:

| Cloud Platform | Service Model | Free Tier Allocation | Responsibility in CodeDuel |
| :--- | :--- | :--- | :--- |
| **Vercel** | **PaaS** (Platform as a Service) | 100 GB Bandwidth, Unlimited Edge Deployments | Compiles and hosts the React single-page frontend. |
| **Render** | **PaaS** (Platform as a Service) | 750 free instance hours / month | Hosts the Node.js Express backend API. |
| **Supabase** | **DBaaS / BaaS** (Database / Backend as a Service) | 500 MB PostgreSQL, 50,000 MAU Auth, 200 Realtime Connections | Persistent relational storage, row-level security, auth & live sockets. |
| **Judge0 CE** | **IaaS / CaaS** (Infrastructure / Container as a Service) | 50 requests/min public tier, unmetered async polling | Sandboxed, resource-isolated compilation and execution of C, C++, Python. |
| **UptimeRobot** | **SaaS** (Software as a Service) | 50 monitors at 5-minute intervals | Pings `/api/health` every 10 minutes to prevent Render free instance sleep. |
| **GitHub** | **SaaS** (Software as a Service) | Unlimited Public/Private Repositories & CI/CD | Version control, branch synchronization, and automatic deploy hooks. |

---

## ⚡ Core Features & Engineering Highlights

### 1. 1v1 Synchronized Friend Duels
- **Direct Challenge**: Users can open their Friends tab, see who is currently online (green presence dot), and tap **Duel**.
- **Automated Configuration**: The room configuration defaults to 2 players locked.
- **In-App Realtime Notification**: The challenged friend receives an interactive notification with **Accept** and **Reject**.
- **Interactive 5-Second Synced Countdown**: When accepted, both duelists see a synchronized `5 -> 4 -> 3 -> 2 -> 1 -> LET'S GO! 🔥` countdown modal with sound effects and confetti before simultaneous entrance into the Combat Arena.
- **Polite Rejection**: If rejected, a non-intrusive alert informs the challenger: `"[Name] has rejected the request for duel"`.

### 2. Live Combat Arena & Auto Instant Victory
- **Instant Finish**: If either player passes 100% of the test cases, the match ends immediately without waiting for the timer to expire. The winner receives a celebratory victory podium, while the opponent receives an immediate defeat notification with a 1-click **Rematch** or **Add Friend** option.
- **Debounced Code Broadcasting**: Contestants stream keystroke snapshots every 1.5 seconds so spectators and hosts can watch their code in real time without lagging the main event loop.

### 3. Anti-Cheat Enforcement Mode
- **Visibility Detection (`document.hidden`)**: Automatically flags tab switches.
- **Window Blur Detection (`window.onblur`)**: Tracks clicking outside the browser window (with 600ms grace period).
- **Fullscreen Locking (`fullscreenchange`)**: Enforces mandatory fullscreen when enabled.
- **Clipboard Block**: Intercepts DOM paste events and Monaco key shortcuts (`Ctrl+V` / `Cmd+V`) inside the code editor.
- **Real-Time Strike Counter & Auto-Disqualification**: Records infractions in the `violations` database table. Host and spectators see real-time strike badges. If strikes reach the room limit (e.g., 3 strikes), the player is instantly disqualified and transitioned to read-only spectator mode.

### 4. Fair Pairwise Elo Rating Engine ($K=32$)
- Uses the standard international chess Elo rating algorithm adapted for multi-contestant matches.
- Winner gains Elo points, defeated players lose Elo points proportional to their expected outcome $E_A = \frac{1}{1 + 10^{(R_B - R_A)/400}}$.

---

## 📐 Mathematical & Algorithmic Foundations

### 1. Efficiency Score Formula
When multiple duelists solve all test cases, tiebreaks are computed using a normalized weighted metric:
$$\text{Score} = 0.70 \times \left(\frac{T}{T_{\text{benchmark}}}\right) + 0.30 \times \left(\frac{M}{M_{\text{benchmark}}}\right)$$
Where:
- $T$ = CPU Execution Time (milliseconds)
- $M$ = Peak RAM Usage (Kilobytes)
- $T_{\text{benchmark}}$ / $M_{\text{benchmark}}$ = Standardized limits configured in `test_cases`.

### 2. Pairwise Elo Rating Update Formula
For two players $A$ and $B$ with ratings $R_A$ and $R_B$:
1. **Expected Probability of Winning**:
   $$E_A = \frac{1}{1 + 10^{(R_B - R_A) / 400}}, \quad E_B = \frac{1}{1 + 10^{(R_A - R_B) / 400}}$$
2. **New Rating After Match Outcome $S_A \in \{1, 0.5, 0\}$**:
   $$R'_A = R_A + K \times (S_A - E_A), \quad K = 32$$

---

## 📂 Project Monorepo Directory Structure

```
codeduel/
├── client/                     # Frontend Application (React + Vite + Tailwind CSS)
│   ├── src/
│   │   ├── components/         # Navbar, Leaderboard, FriendsModal, CountdownModal
│   │   ├── context/            # AuthContext (Supabase Auth + Realtime Presence)
│   │   ├── lib/                # api.js (JWT fetch wrapper), supabaseClient.js
│   │   ├── pages/              # Landing, Auth, Dashboard, Practice, Lobby, CreateRoom, WaitingRoom, Arena, Results
│   │   ├── App.jsx             # React Router v6 setup
│   │   └── main.jsx            # Entry point
│   ├── vercel.json             # Vercel SPA route rewrite rules
│   └── package.json
├── server/                     # Backend API (Node.js + Express)
│   ├── src/
│   │   ├── lib/                # supabaseAdmin.js (Service role client)
│   │   ├── middleware/         # auth.js (JWT verification), rateLimiter.js
│   │   ├── routes/             # judgeRoutes, questionRoutes, roomRoutes, friendRoutes
│   │   ├── services/           # judge0Service, roomService, rankingService
│   │   └── server.js           # Server bootstrap & CORS configuration
│   ├── test-api.js             # Automated end-to-end backend integration tests
│   ├── test-judge0.js          # Cloud execution test script
│   └── package.json
├── db/                         # Database Schema & Migrations
│   ├── schema.sql              # Core tables, RLS policies, realtime publication
│   ├── seed_questions.sql      # 8 algorithmic problems with test cases
│   └── friends.sql             # Friendships & notifications schema
├── render.yaml                 # Render Blueprint configuration
└── README.md                   # Complete platform documentation
```

---

## 💻 Local Quickstart Guide

### Prerequisites
- Node.js v18+ installed
- Active Supabase account (free)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/<your-username>/codeduel.git
cd codeduel

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 2. Configure Environment Variables

**`server/.env`**:
```env
PORT=5000
NODE_ENV=development
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>
JUDGE0_API_URL=https://ce.judge0.com
CLIENT_URL=http://localhost:5173
```

**`client/.env`**:
```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>
VITE_API_URL=http://localhost:5000
```

### 3. Initialize Database
Execute `db/schema.sql`, `db/seed_questions.sql`, and `db/friends.sql` inside the Supabase SQL Editor.

### 4. Run Development Servers
Open two terminal windows:
```bash
# Terminal 1: Backend
cd server
npm run dev

# Terminal 2: Frontend
cd client
npm run dev
```
Navigate to `http://localhost:5173`.

---

## 🌐 Step-by-Step Cloud Deployment Guide

### Step 1: Push Monorepo to GitHub
```bash
git add -A
git commit -m "feat: complete production-ready CodeDuel platform"
git remote add origin https://github.com/<your-github-username>/codeduel.git
git push -u origin master
```

### Step 2: Deploy Backend on Render (PaaS)
1. Go to [Render Dashboard](https://dashboard.render.com/) and click **New + -> Web Service**.
2. Connect your GitHub repository.
3. Configure the service settings:
   - **Name**: `codeduel-server`
   - **Root Directory**: `server`
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node src/server.js`
   - **Instance Type**: `Free`
4. In **Environment Variables**, add:
   - `NODE_ENV`: `production`
   - `PORT`: `5000`
   - `SUPABASE_URL`: `https://<your-ref>.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY`: `<your-supabase-service-role-key>`
   - `JUDGE0_API_URL`: `https://ce.judge0.com`
   - `CLIENT_URL`: `https://<your-app>.vercel.app` (or update after Vercel deployment)
5. Click **Create Web Service**. Note your Render URL (e.g. `https://codeduel-server.onrender.com`).

### Step 3: Deploy Frontend on Vercel (PaaS)
1. Go to [Vercel Dashboard](https://vercel.com/dashboard) and click **Add New... -> Project**.
2. Import your GitHub repository.
3. Configure the project:
   - **Framework Preset**: `Vite`
   - **Root Directory**: Click edit and select `client`
4. Expand **Environment Variables** and add:
   - `VITE_SUPABASE_URL`: `https://<your-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY`: `<your-supabase-anon-key>`
   - `VITE_API_URL`: `https://codeduel-server.onrender.com` (your Render URL)
5. Click **Deploy**. Vercel will build and assign you a global URL (e.g. `https://codeduel.vercel.app`).

### Step 4: Configure Uptime Keep-Alive (Zero Sleep Workaround)
1. Register for free at [UptimeRobot](https://uptimerobot.com/).
2. Click **Add New Monitor**:
   - **Monitor Type**: `HTTP(s)`
   - **Friendly Name**: `CodeDuel Render Backend`
   - **URL (or IP)**: `https://codeduel-server.onrender.com/api/health`
   - **Monitoring Interval**: `Every 10 minutes`
3. Click **Create Monitor**. Your Render service will receive a lightweight ping every 10 minutes, preventing sleep and ensuring 0s cold-start delay for evaluators!

---

## 🎓 Viva Voce & Technical Defense Q&A

### Q1: How did you satisfy the academic requirement for zero server cost?
**Answer**: By leveraging the generous free tiers of 5 specialized cloud services: Vercel (free edge SPA hosting), Render (750 free hours/month web service), Supabase (free PostgreSQL + Auth + Realtime), Judge0 CE (free public compiler sandbox), and UptimeRobot (free HTTP cron pings to negate cold starts). Total ongoing cost is ₹0.00 without entering a credit card.

### Q2: How do you prevent competitors from inspecting network traffic to see hidden test cases?
**Answer**: Row Level Security (RLS) is enabled on the `test_cases` table:
```sql
CREATE POLICY "Only sample test cases readable by clients"
    ON public.test_cases FOR SELECT
    TO authenticated
    USING (type = 'sample');
```
Hidden and benchmark test cases can only be read by the backend using the secret `SUPABASE_SERVICE_ROLE_KEY`. Even if a user examines the Chrome DevTools network tab, only sample test cases are transmitted to the browser.

### Q3: How does the Anti-Cheat Engine operate without invasive desktop software?
**Answer**: It leverages standard W3C Web APIs supported natively by modern browsers:
1. `document.addEventListener('visibilitychange')` detects tab switches.
2. `window.addEventListener('blur')` detects switching to other desktop applications.
3. `document.addEventListener('fullscreenchange')` detects exiting forced fullscreen mode.
4. Monaco Editor event capture intercepts `onPaste` and `Ctrl+V` key events.
Infractions are recorded in the PostgreSQL `violations` table and broadcast over WebSockets to alert room hosts and trigger automatic disqualification if thresholds are breached.

### Q4: How is real-time code synchronization achieved without crashing the server under rapid typing?
**Answer**: Keystroke streaming is debounced at 1,500ms intervals. Code changes only transmit an update if 1.5 seconds have elapsed since the user's last typing pause. Furthermore, streaming occurs over dedicated Supabase Realtime WebSocket channels (`room:${code}:watch`) rather than hitting HTTP database endpoints, ensuring minimal CPU overhead and zero database write amplification.
