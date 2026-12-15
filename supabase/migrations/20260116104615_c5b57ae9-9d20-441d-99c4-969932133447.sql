-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'reviewer', 'user');

-- Create user_roles table
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check roles (avoids RLS recursion)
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

-- Create function to check if user has any role (for general authenticated access)
CREATE OR REPLACE FUNCTION public.is_authenticated_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
$$;

-- RLS policies for user_roles table
CREATE POLICY "Users can view own roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can manage all roles"
ON public.user_roles FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Drop existing overly permissive policies on locations
DROP POLICY IF EXISTS "Authenticated users can delete locations" ON public.locations;
DROP POLICY IF EXISTS "Authenticated users can insert locations" ON public.locations;
DROP POLICY IF EXISTS "Authenticated users can update locations" ON public.locations;
DROP POLICY IF EXISTS "Authenticated users can read locations" ON public.locations;

-- New locations policies - read for all authenticated, write for admins/reviewers
CREATE POLICY "Authenticated users can read locations"
ON public.locations FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins and reviewers can insert locations"
ON public.locations FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'reviewer'));

CREATE POLICY "Admins can update locations"
ON public.locations FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete locations"
ON public.locations FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Drop existing overly permissive policies on processing_jobs
DROP POLICY IF EXISTS "Authenticated users can delete processing_jobs" ON public.processing_jobs;
DROP POLICY IF EXISTS "Authenticated users can insert processing_jobs" ON public.processing_jobs;
DROP POLICY IF EXISTS "Authenticated users can update processing_jobs" ON public.processing_jobs;
DROP POLICY IF EXISTS "Authenticated users can read processing_jobs" ON public.processing_jobs;

-- Add user_id column to processing_jobs for ownership tracking
ALTER TABLE public.processing_jobs ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- New processing_jobs policies - users own their jobs
CREATE POLICY "Authenticated users can read processing_jobs"
ON public.processing_jobs FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can insert own processing_jobs"
ON public.processing_jobs FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Users can update own jobs or admins can update all"
ON public.processing_jobs FOR UPDATE
TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can delete own jobs or admins can delete all"
ON public.processing_jobs FOR DELETE
TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- Drop existing overly permissive policies on violations
DROP POLICY IF EXISTS "Authenticated users can delete violations" ON public.violations;
DROP POLICY IF EXISTS "Authenticated users can insert violations" ON public.violations;
DROP POLICY IF EXISTS "Authenticated users can update violations" ON public.violations;
DROP POLICY IF EXISTS "Authenticated users can read violations" ON public.violations;

-- Add user_id column to violations for ownership tracking
ALTER TABLE public.violations ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- New violations policies
CREATE POLICY "Authenticated users can read violations"
ON public.violations FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can insert violations"
ON public.violations FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Reviewers and admins can update violations"
ON public.violations FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'reviewer') OR auth.uid() = user_id);

CREATE POLICY "Admins can delete violations"
ON public.violations FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR auth.uid() = user_id);

-- Auto-assign 'user' role to new users
CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');
  RETURN NEW;
END;
$$;

-- Create trigger to auto-assign role on user creation
DROP TRIGGER IF EXISTS on_auth_user_created_role ON auth.users;
CREATE TRIGGER on_auth_user_created_role
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_role();