# 🎬 CodeDuel — 5-Minute Live Presentation & Demo Script

This step-by-step presentation script is tailored for college project exhibitions, viva voce defenses, and technical evaluations.

---

## ⏱️ Demo Timeline Overview

| Timestamp | Presentation Phase | What You Show on Screen | Key Technical Concept to Say |
| :--- | :--- | :--- | :--- |
| **0:00 - 0:45** | **Introduction & Problem Statement** | CodeDuel Landing Page | Cloud-native computing, ₹0 cost, zero local servers. |
| **0:45 - 1:30** | **Authentication & Practice Sandbox** | Practice Arena (Split Screen Monaco) | Judge0 CE isolated sandbox, sample vs hidden test cases, efficiency scoring. |
| **1:30 - 2:30** | **Friends & 1v1 Synced Duel Challenge** | 2 Browser Windows side-by-side | Supabase Realtime presence, interactive notification, 5-second synced countdown modal. |
| **2:30 - 3:30** | **Live Combat Arena & Code Streaming** | Dual code editing in real-time | Debounced WebSocket streaming, server-authoritative countdown clock. |
| **3:30 - 4:15** | **Anti-Cheat Enforcement Demonstration** | Switch tabs / blur window in Window 1 | Fullscreen lock, visibilitychange, live strike badge in leaderboard, auto-disqualification. |
| **4:15 - 5:00** | **Instant Victory, Results Podium & Elo** | Winner submits code, passes 100% tests | Auto match termination, K=32 Elo calculation, rematch initiation. |

---

## 🎭 Step-by-Step Demo Walkthrough

### Phase 1: The Landing Page & Architecture (0:00 - 0:45)
1. Open the browser to the CodeDuel Landing Page.
2. **What to say**:
   > *"Good morning professors. Today we present CodeDuel, a cloud-based real-time multiplayer competitive coding platform. Traditional online judges like LeetCode or HackerRank run on expensive dedicated infrastructure. Our platform proves that an enterprise-grade competitive coding duel website can be deployed across modern cloud services at exactly zero cost—₹0 hosting fees, no local servers, and 100% free cloud architecture across Vercel (PaaS), Render (PaaS), Supabase (DBaaS), and Judge0 (IaaS container sandbox)."*

---

### Phase 2: Solo Practice Mode & Cloud Sandboxing (0:45 - 1:30)
1. Log into Account A.
2. Navigate to **Practice** and select **Two Sum**.
3. Point out the Monaco Editor (the same editor engine powering VS Code) and the language dropdown (Python, C, C++).
4. Click **Run Sample**: Show execution results (Stdout, execution time in ms, memory usage in KB).
5. Click **Submit Solution**: Show confetti animation and the efficiency score calculation.
6. **What to say**:
   > *"When a student clicks 'Submit', the frontend transmits a JWT to our Express backend. The backend securely retrieves secret hidden benchmark test cases from Supabase PostgreSQL using Row Level Security—hidden tests are never exposed to the client browser. The code runs inside an isolated Judge0 Docker container, returning execution time and memory footprint to calculate a weighted efficiency score."*

---

### Phase 3: Friends Online Presence & 1v1 Synced Duel (1:30 - 2:30)
1. Open a second browser window (e.g. Chrome Incognito) and log into Account B (e.g., friend).
2. On Window A, click the **Friends** button in the top navbar.
3. Show that Account B has a green **Online** status dot powered by Supabase Realtime presence.
4. Click the **⚔️ Duel** button next to Account B.
5. The **Create Match Room** page appears with **Max Players locked to 2**. Click **Send Duel Challenge**.
6. On Window B, a notification pill appears: *"Challenger has challenged you to a 1v1 Duel!"* with **Accept** and **Reject** buttons.
7. Click **Accept**:
   - Both Window A and Window B trigger the **5-second synced countdown modal** (`5... 4... 3... 2... 1... LET'S GO! 🔥`).
   - Confetti bursts and both players automatically enter the Arena simultaneously!

---

### Phase 4: Combat Arena & Real-Time Code Streaming (2:30 - 3:30)
1. In Window A, begin typing code in the editor.
2. In Window B (or as a third Spectator window), show that the code updates live in the watch pane.
3. **What to say**:
   > *"Notice how changes stream without lag. To avoid overwhelming the server or database with thousands of keystroke writes, CodeDuel implements a debounced 1,500ms broadcast over Supabase WebSockets. No database records are written during typing; only ephemeral WebSocket frames are transmitted."*

---

### Phase 5: Anti-Cheat Enforcement in Action (3:30 - 4:15)
1. While inside the Arena in Window A, switch to another browser tab or press `Alt + Tab`.
2. Return to the CodeDuel tab:
   - A red strike alert flashes: *"⚠️ Strike #1/3: Tab Switch / Backgrounding detected!"*
   - In Window B, the leaderboard instantly updates showing Account A with `[⚠️ 1]` strike.
3. Attempt to paste code (`Ctrl + V`) into the editor:
   - A warning appears: *"Clipboard paste blocked by Anti-Cheat!"* Strike increments to `[⚠️ 2]`.
4. Trigger a 3rd strike:
   - Window A shows the **Disqualification Modal**: *"Disqualified from Match: You have exceeded the maximum allowed anti-cheat strikes. Your code editor has been locked."*
5. **What to say**:
   > *"Academic integrity is paramount. CodeDuel implements a four-pillar client-side anti-cheat engine using standard HTML5 visibility and fullscreen APIs. Host and viewers receive real-time alerts whenever a contestant loses window focus, exits fullscreen, or attempts to paste solutions from ChatGPT or StackOverflow."*

---

### Phase 6: Instant Victory, Results Podium & Elo (4:15 - 5:00)
1. In Window B, click **Submit Solution** and pass all test cases.
2. Point out that the match **ends instantly** on both screens without waiting for the 30-minute timer to expire!
3. Window B displays **YOU WIN 🥇** with confetti, while Window A displays **DEFEAT 🥈**.
4. Click **View Match Summary & Elo**:
   - Show the 1st / 2nd place podium cards.
   - Show the calculated Elo changes ($+16$ rating for winner, $-16$ for loser based on the $K=32$ formula).
   - Show the **Rematch** button which creates a fresh linked duel chamber in one click.

---

## 🏆 Summary Checklist for Success
- [x] Both user accounts created and verified in Supabase
- [x] Questions seeded with test cases in database
- [x] Backend running on Render (or local port 5000)
- [x] Frontend running on Vercel (or local port 5173)
- [x] Keep-alive ping configured on UptimeRobot to negate cold starts
