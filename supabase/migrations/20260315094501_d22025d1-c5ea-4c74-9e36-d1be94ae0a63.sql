
-- Add admin SELECT policy for profiles so admin panel can list users
CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Add delete policy for profiles
CREATE POLICY "Users can delete own profile or admins can delete"
ON public.profiles FOR DELETE
TO authenticated
USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'::app_role));

-- Restrict processing_jobs SELECT to owner/admin
DROP POLICY "Authenticated users can read processing_jobs" ON public.processing_jobs;

CREATE POLICY "Users can read own jobs or admins can read all"
ON public.processing_jobs FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin'::app_role)
);
