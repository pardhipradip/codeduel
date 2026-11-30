-- ====================================================================
-- CodeDuel Contest & Role-Based Architecture Migration
-- Run this in Supabase SQL Editor
-- ====================================================================

-- 1. Add 'role' column to public.users ('student' or 'admin')
ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS role TEXT CHECK (role IN ('student', 'admin')) DEFAULT 'student' NOT NULL;

-- 2. Update handle_new_user() trigger to save role from signup metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    user_role TEXT;
BEGIN
    user_role := COALESCE(NEW.raw_user_meta_data->>'role', 'student');
    IF user_role NOT IN ('student', 'admin') THEN
        user_role := 'student';
    END IF;

    INSERT INTO public.users (id, username, email, role, rating, wins, losses)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
        NEW.email,
        user_role,
        1000,
        0,
        0
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Add contest scheduling columns to public.rooms
ALTER TABLE public.rooms
ADD COLUMN IF NOT EXISTS title TEXT,
ADD COLUMN IF NOT EXISTS is_contest BOOLEAN DEFAULT false NOT NULL,
ADD COLUMN IF NOT EXISTS scheduled_start TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS entry_window_min INT DEFAULT 5 NOT NULL;

-- 4. Allow up to 500 students in a hosted contest
ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_max_players_check;
ALTER TABLE public.rooms ADD CONSTRAINT rooms_max_players_check CHECK (max_players >= 2 AND max_players <= 500);
