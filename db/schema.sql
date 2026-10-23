-- ====================================================================
-- CodeDuel Database Schema
-- Cloud Platform: Supabase (PostgreSQL with Row Level Security)
-- ====================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ====================================================================
-- 2. USERS TABLE
-- Tracks registered players, ratings, wins, and losses.
-- Synced automatically with Supabase auth.users via trigger.
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    rating INT DEFAULT 1000 NOT NULL,
    wins INT DEFAULT 0 NOT NULL,
    losses INT DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ====================================================================
-- 3. TRIGGER FOR AUTOMATIC USER PROFILE CREATION
-- Fires when a new user signs up through Supabase Auth (Email or Google).
-- ====================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.users (id, username, email, rating, wins, losses)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
        NEW.email,
        1000,
        0,
        0
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ====================================================================
-- 4. QUESTIONS TABLE
-- Stores problem statements, limits, and difficulty.
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    statement TEXT NOT NULL,
    difficulty TEXT CHECK (difficulty IN ('Easy', 'Medium', 'Hard')) DEFAULT 'Easy' NOT NULL,
    tags TEXT[] DEFAULT '{}',
    time_limit_ms INT DEFAULT 2000 NOT NULL,
    memory_limit_mb INT DEFAULT 128 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ====================================================================
-- 5. TEST CASES TABLE
-- Stores sample, hidden, and benchmark test cases.
-- Hidden and benchmark test cases must NEVER be readable by browsers.
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.test_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE NOT NULL,
    input TEXT NOT NULL,
    expected_output TEXT NOT NULL,
    type TEXT CHECK (type IN ('sample', 'hidden', 'benchmark')) NOT NULL
);

-- ====================================================================
-- 6. ROOMS TABLE
-- Tracks active multiplayer matches, criteria, and anti-cheat settings.
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(6) UNIQUE NOT NULL,
    host_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    language TEXT CHECK (language IN ('c', 'cpp', 'python', 'any')) DEFAULT 'any' NOT NULL,
    max_players INT DEFAULT 4 CHECK (max_players >= 2 AND max_players <= 10) NOT NULL,
    criteria TEXT[] DEFAULT '{"tests", "efficiency", "time"}' NOT NULL,
    status TEXT CHECK (status IN ('waiting', 'live', 'finished')) DEFAULT 'waiting' NOT NULL,
    duration_min INT DEFAULT 30 NOT NULL,
    is_public BOOLEAN DEFAULT true NOT NULL,
    started_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    -- Anti-cheat mode configuration
    anti_cheat BOOLEAN DEFAULT false NOT NULL,
    max_violations INT DEFAULT 3 NOT NULL,
    violation_action TEXT CHECK (violation_action IN ('disqualify', 'penalty', 'flag')) DEFAULT 'disqualify' NOT NULL,
    require_fullscreen BOOLEAN DEFAULT false NOT NULL,
    block_paste BOOLEAN DEFAULT false NOT NULL,
    penalty_seconds INT DEFAULT 60 NOT NULL
);

-- ====================================================================
-- 7. ROOM QUESTIONS TABLE
-- Mapping between rooms and questions selected for that match.
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.room_questions (
    room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE NOT NULL,
    question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE NOT NULL,
    order_no INT DEFAULT 1 NOT NULL,
    PRIMARY KEY (room_id, question_id)
);

-- ====================================================================
-- 8. ROOM MEMBERS TABLE
-- Tracks players and spectators inside a room, readiness, and strikes.
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.room_members (
    room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    role TEXT CHECK (role IN ('player', 'spectator', 'host')) DEFAULT 'player' NOT NULL,
    ready BOOLEAN DEFAULT false NOT NULL,
    joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    violation_count INT DEFAULT 0 NOT NULL,
    disqualified BOOLEAN DEFAULT false NOT NULL,
    PRIMARY KEY (room_id, user_id)
);

-- ====================================================================
-- 9. SUBMISSIONS TABLE
-- Stores full code submissions, test verdicts, time, and memory.
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE, -- NULL for solo practice mode
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE NOT NULL,
    code TEXT NOT NULL,
    language TEXT NOT NULL,
    tests_passed INT DEFAULT 0 NOT NULL,
    total_tests INT DEFAULT 0 NOT NULL,
    exec_time_ms NUMERIC DEFAULT 0 NOT NULL,
    memory_kb NUMERIC DEFAULT 0 NOT NULL,
    efficiency_score NUMERIC DEFAULT 0 NOT NULL,
    verdict TEXT NOT NULL,
    submitted_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ====================================================================
-- 10. RESULTS TABLE
-- Final rankings, efficiency, finish times, and Elo rating changes.
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE, -- NULL for solo practice mode
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    rank INT NOT NULL,
    tests_passed INT DEFAULT 0 NOT NULL,
    efficiency NUMERIC DEFAULT 0 NOT NULL,
    finish_time INT DEFAULT 0 NOT NULL, -- Seconds from match start
    violations INT DEFAULT 0 NOT NULL,
    penalty_ms INT DEFAULT 0 NOT NULL,
    rating_change INT DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ====================================================================
-- 11. ACHIEVEMENTS TABLE
-- Stores badges earned by players (First Win, Speed Demon, etc.).
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    badge TEXT NOT NULL,
    earned_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ====================================================================
-- 12. VIOLATIONS TABLE
-- Tracks tab switches, window blurs, fullscreen exits, and paste events.
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.violations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE, -- NULL for solo practice mode
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    type TEXT CHECK (type IN ('tab_hidden', 'window_blur', 'fullscreen_exit', 'paste', 'copy')) NOT NULL,
    occurred_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    duration_ms INT DEFAULT 0 NOT NULL
);

-- ====================================================================
-- 13. ROW LEVEL SECURITY (RLS) POLICIES
-- Ensures data security and prevents client tampering.
-- ====================================================================

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.violations ENABLE ROW LEVEL SECURITY;

-- 13.1 USERS Policies
CREATE POLICY "Users are readable by anyone authenticated"
    ON public.users FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Users can only update their own profile"
    ON public.users FOR UPDATE
    TO authenticated
    USING (auth.uid() = id);

-- 13.2 QUESTIONS Policies
CREATE POLICY "Questions are readable by anyone authenticated"
    ON public.questions FOR SELECT
    TO authenticated
    USING (true);

-- 13.3 TEST CASES Policies (CRUCIAL SECURITY: HIDE SECRET TESTS)
-- Only sample test cases are visible to client browsers.
-- Hidden and benchmark test cases are NEVER readable by clients;
-- only the backend service role can read them!
CREATE POLICY "Only sample test cases readable by clients"
    ON public.test_cases FOR SELECT
    TO authenticated
    USING (type = 'sample');

-- 13.4 ROOMS Policies
CREATE POLICY "Rooms readable by authenticated users"
    ON public.rooms FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Authenticated users can create rooms"
    ON public.rooms FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = host_id);

CREATE POLICY "Host can update room"
    ON public.rooms FOR UPDATE
    TO authenticated
    USING (auth.uid() = host_id);

-- 13.5 ROOM MEMBERS Policies
CREATE POLICY "Room members readable by authenticated"
    ON public.room_members FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Authenticated users can join rooms"
    ON public.room_members FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members can update their own status or host can update"
    ON public.room_members FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id OR EXISTS (
        SELECT 1 FROM public.rooms WHERE id = room_members.room_id AND host_id = auth.uid()
    ));

-- 13.6 SUBMISSIONS Policies
-- Live submissions can only be seen by the submitter, host, or spectators
CREATE POLICY "Submissions visible to owner, host, or spectators"
    ON public.submissions FOR SELECT
    TO authenticated
    USING (
        auth.uid() = user_id OR
        EXISTS (
            SELECT 1 FROM public.rooms WHERE id = submissions.room_id AND host_id = auth.uid()
        ) OR
        EXISTS (
            SELECT 1 FROM public.room_members WHERE room_id = submissions.room_id AND user_id = auth.uid() AND role = 'spectator'
        )
    );

CREATE POLICY "Users can insert their own submissions"
    ON public.submissions FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- 13.7 RESULTS Policies
CREATE POLICY "Results readable by anyone authenticated"
    ON public.results FOR SELECT
    TO authenticated
    USING (true);

-- 13.8 ACHIEVEMENTS Policies
CREATE POLICY "Achievements readable by anyone authenticated"
    ON public.achievements FOR SELECT
    TO authenticated
    USING (true);

-- 13.9 VIOLATIONS Policies
CREATE POLICY "Violations readable by room host or submitter"
    ON public.violations FOR SELECT
    TO authenticated
    USING (
        auth.uid() = user_id OR
        EXISTS (
            SELECT 1 FROM public.rooms WHERE id = violations.room_id AND host_id = auth.uid()
        )
    );

-- ====================================================================
-- 14. ENABLE REALTIME PUBLICATION
-- Enables live WebSocket broadcasts for rooms, members, and judging.
-- ====================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE 
    public.rooms,
    public.room_members,
    public.submissions,
    public.violations,
    public.results;
