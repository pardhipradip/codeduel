# CodeDuel: Cloud-Based Real-Time Multiplayer Competitive Coding Platform

A competitive multiplayer coding platform built for live 1v1 and group coding battles with real-time test case judging, anti-cheat deterrence, live spectator mode, and dynamic Elo ranking.

## Project Structure
```
codeduel/
  client/   # React + Vite + Tailwind CSS + Monaco Editor (Frontend)
  server/   # Node.js + Express + Supabase Admin (Backend API)
  db/       # PostgreSQL schema, RLS policies, and seed questions
  README.md
```

## Tech Stack
- **Frontend**: React (Vite), Tailwind CSS, Monaco Editor (Hosted on Vercel)
- **Backend**: Node.js, Express (Hosted on Render)
- **Database & Auth & Realtime**: Supabase (PostgreSQL with RLS)
- **Code Execution**: Judge0 CE in Docker on Cloud VM
- **Monitoring / Keep-alive**: UptimeRobot
