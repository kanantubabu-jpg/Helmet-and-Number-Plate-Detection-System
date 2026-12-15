-- CONSOLIDATED DATABASE SETUP SCRIPT FOR HELMET & PLATE DETECTOR
-- Copy and paste this script into your Supabase SQL Editor and click "Run" (▶️)

-- =========================================================================
-- 1. BASE TABLES & TIMESTAMPS
-- =========================================================================

-- Create update_updated_at_column function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create locations table
CREATE TABLE IF NOT EXISTS public.locations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create processing_jobs table
CREATE TABLE IF NOT EXISTS public.processing_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_size BIGINT,
  total_frames INTEGER DEFAULT 0,
  processed_frames INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  user_id UUID REFERENCES auth.users(id)
);

-- Create violations table
CREATE TABLE IF NOT EXISTS public.violations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID REFERENCES public.processing_jobs(id) ON DELETE CASCADE,
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  frame_timestamp REAL,
  frame_image_url TEXT,
  plate_image_url TEXT,
  plate_number TEXT,
  confidence_score REAL,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'confirmed', 'rejected')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  user_id UUID REFERENCES auth.users(id)
);

-- Create vehicle_owners table
CREATE TABLE IF NOT EXISTS public.vehicle_owners (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plate_number TEXT NOT NULL UNIQUE,
  owner_name TEXT,
  owner_address TEXT,
  owner_phone TEXT,
  owner_email TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create challans table
CREATE TABLE IF NOT EXISTS public.challans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  violation_id UUID REFERENCES public.violations(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  issued_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  paid BOOLEAN NOT NULL DEFAULT false,
  issued_to_owner_id UUID REFERENCES public.vehicle_owners(id) ON DELETE SET NULL,
  pdf_url TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create login_logs table
CREATE TABLE IF NOT EXISTS public.login_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  login_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ip_address TEXT,
  user_agent TEXT
);

-- =========================================================================
-- 2. TIMESTAMPS SYNCHRONIZATION TRIGGERS
-- =========================================================================

DROP TRIGGER IF EXISTS update_processing_jobs_updated_at ON public.processing_jobs;
CREATE TRIGGER update_processing_jobs_updated_at
BEFORE UPDATE ON public.processing_jobs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_violations_updated_at ON public.violations;
CREATE TRIGGER update_violations_updated_at
BEFORE UPDATE ON public.violations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_vehicle_owners_updated_at ON public.vehicle_owners;
CREATE TRIGGER update_vehicle_owners_updated_at
BEFORE UPDATE ON public.vehicle_owners
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_challans_updated_at ON public.challans;
CREATE TRIGGER update_challans_updated_at
BEFORE UPDATE ON public.challans
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- 3. USER ROLES & AUTOMATED PROFILE ACTIONS
-- =========================================================================

-- Create role enum if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'reviewer', 'user');
  END IF;
END$$;

-- Create user_roles table
CREATE TABLE IF NOT EXISTS public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Create function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Create function to check authenticated users
CREATE OR REPLACE FUNCTION public.is_authenticated_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
$$;

-- Create function to auto-create profile when user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name'
  )
  ON CONFLICT (id) DO NOTHING;
  
  -- Also auto-assign role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new.id, 'admin') -- Grant admin to default users for full control
  ON CONFLICT (user_id, role) DO NOTHING;
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to auto-create profiles
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =========================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- =========================================================================

-- Enable RLS
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Locations policies
DROP POLICY IF EXISTS "Authenticated users can read locations" ON public.locations;
CREATE POLICY "Authenticated users can read locations" ON public.locations FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert locations" ON public.locations;
CREATE POLICY "Authenticated users can insert locations" ON public.locations FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated users can update locations" ON public.locations;
CREATE POLICY "Authenticated users can update locations" ON public.locations FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated users can delete locations" ON public.locations;
CREATE POLICY "Authenticated users can delete locations" ON public.locations FOR DELETE TO authenticated USING (auth.uid() IS NOT NULL);

-- Processing Jobs policies
DROP POLICY IF EXISTS "Users can read own jobs or admins can read all" ON public.processing_jobs;
CREATE POLICY "Users can read own jobs or admins can read all" ON public.processing_jobs FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Authenticated users can insert own processing_jobs" ON public.processing_jobs;
CREATE POLICY "Authenticated users can insert own processing_jobs" ON public.processing_jobs FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

DROP POLICY IF EXISTS "Users can update own jobs or admins can update all" ON public.processing_jobs;
CREATE POLICY "Users can update own jobs or admins can update all" ON public.processing_jobs FOR UPDATE TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Users can delete own jobs or admins can delete all" ON public.processing_jobs;
CREATE POLICY "Users can delete own jobs or admins can delete all" ON public.processing_jobs FOR DELETE TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

-- Violations policies
DROP POLICY IF EXISTS "Users can read own violations or admins/reviewers can read all" ON public.violations;
CREATE POLICY "Users can read own violations or admins/reviewers can read all" ON public.violations FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'reviewer'::app_role));

DROP POLICY IF EXISTS "Authenticated users can insert violations" ON public.violations;
CREATE POLICY "Authenticated users can insert violations" ON public.violations FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

DROP POLICY IF EXISTS "Reviewers and admins can update violations" ON public.violations;
CREATE POLICY "Reviewers and admins can update violations" ON public.violations FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'reviewer'::app_role) OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can delete violations" ON public.violations;
CREATE POLICY "Admins can delete violations" ON public.violations FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR auth.uid() = user_id);

-- Profiles policies
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Authenticated users can create profile" ON public.profiles;
CREATE POLICY "Authenticated users can create profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Users can delete own profile or admins can delete" ON public.profiles;
CREATE POLICY "Users can delete own profile or admins can delete" ON public.profiles FOR DELETE TO authenticated
USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'::app_role));

-- Vehicle Owners & Challans policies
DROP POLICY IF EXISTS "Allow public read vehicle_owners" ON public.vehicle_owners;
CREATE POLICY "Allow public read vehicle_owners" ON public.vehicle_owners FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert vehicle_owners" ON public.vehicle_owners;
CREATE POLICY "Allow public insert vehicle_owners" ON public.vehicle_owners FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read challans" ON public.challans;
CREATE POLICY "Allow public read challans" ON public.challans FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert challans" ON public.challans;
CREATE POLICY "Allow public insert challans" ON public.challans FOR INSERT WITH CHECK (true);

-- User Roles policies
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;
CREATE POLICY "Admins can manage all roles" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- =========================================================================
-- 5. INITIAL DATA SEEDING
-- =========================================================================

-- Insert some default locations
INSERT INTO public.locations (name, description) VALUES
  ('Main Gate', 'Primary entrance checkpoint'),
  ('Highway Junction', 'Major traffic intersection'),
  ('School Zone', 'Near educational institutions')
ON CONFLICT DO NOTHING;

-- Grant permissions to authenticated clients
GRANT SELECT, INSERT, UPDATE, DELETE ON public.locations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.processing_jobs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.violations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vehicle_owners TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.challans TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.login_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
