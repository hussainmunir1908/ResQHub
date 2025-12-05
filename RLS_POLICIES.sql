-- ============================================
-- ROW LEVEL SECURITY POLICIES FOR RESQHUB
-- ============================================
-- Copy and paste these into your Supabase SQL Editor
-- Run each section separately or all at once

-- ============================================
-- FLAGS TABLE POLICIES
-- ============================================

-- Enable RLS on flags table
ALTER TABLE public.flags ENABLE ROW LEVEL SECURITY;

-- Policy: Volunteers can view all flags
CREATE POLICY "Volunteers can view all flags"
ON public.flags
FOR SELECT
USING (true);

-- Policy: Volunteers can insert their own flags
CREATE POLICY "Volunteers can insert their own flags"
ON public.flags
FOR INSERT
WITH CHECK (auth.uid() = volunteer_id);

-- Policy: Volunteers can update their own flags
CREATE POLICY "Volunteers can update their own flags"
ON public.flags
FOR UPDATE
USING (auth.uid() = volunteer_id)
WITH CHECK (auth.uid() = volunteer_id);

-- Policy: Volunteers can delete their own flags
CREATE POLICY "Volunteers can delete their own flags"
ON public.flags
FOR DELETE
USING (auth.uid() = volunteer_id);

-- ============================================
-- RESPONSES TABLE POLICIES
-- ============================================

-- Enable RLS on responses table
ALTER TABLE public.responses ENABLE ROW LEVEL SECURITY;

-- Policy: Everyone can view responses
CREATE POLICY "Anyone can view responses"
ON public.responses
FOR SELECT
USING (true);

-- Policy: Volunteers can insert their own responses
CREATE POLICY "Volunteers can insert their own responses"
ON public.responses
FOR INSERT
WITH CHECK (auth.uid() = volunteer_id);

-- Policy: Volunteers can update their own responses
CREATE POLICY "Volunteers can update their own responses"
ON public.responses
FOR UPDATE
USING (auth.uid() = volunteer_id)
WITH CHECK (auth.uid() = volunteer_id);

-- Policy: Volunteers can delete their own responses
CREATE POLICY "Volunteers can delete their own responses"
ON public.responses
FOR DELETE
USING (auth.uid() = volunteer_id);

-- ============================================
-- INCIDENTS TABLE POLICIES (UPDATE)
-- ============================================
-- These should already exist, but adding update policies for status and flag counts

-- Policy: Volunteers can update incident status and flag counts
CREATE POLICY "Volunteers can update incident status and flags"
ON public.incidents
FOR UPDATE
USING (true)  -- Any authenticated user can update status/flag counts
WITH CHECK (true);

-- Policy: Victims can update their own incidents (for status = Completed)
CREATE POLICY "Victims can update their own incidents"
ON public.incidents
FOR UPDATE
USING (auth.uid() = victim_id)
WITH CHECK (auth.uid() = victim_id);

-- ============================================
-- NOTES:
-- ============================================
-- If you get errors about policies already existing, you can drop them first:
-- DROP POLICY IF EXISTS "policy_name" ON public.table_name;
--
-- To check existing policies:
-- SELECT * FROM pg_policies WHERE schemaname = 'public';


