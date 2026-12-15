DROP POLICY IF EXISTS "Admins and reviewers can insert locations" ON public.locations;
DROP POLICY IF EXISTS "Admins can update locations" ON public.locations;
DROP POLICY IF EXISTS "Admins can delete locations" ON public.locations;

CREATE POLICY "Authenticated users can insert locations"
ON public.locations FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update locations"
ON public.locations FOR UPDATE TO authenticated
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete locations"
ON public.locations FOR DELETE TO authenticated
USING (auth.uid() IS NOT NULL);