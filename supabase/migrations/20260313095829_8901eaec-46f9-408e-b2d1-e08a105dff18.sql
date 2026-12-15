
DROP POLICY "Authenticated users can read violations" ON public.violations;

CREATE POLICY "Users can read own violations or admins/reviewers can read all"
ON public.violations FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id 
  OR public.has_role(auth.uid(), 'admin'::app_role) 
  OR public.has_role(auth.uid(), 'reviewer'::app_role)
);
