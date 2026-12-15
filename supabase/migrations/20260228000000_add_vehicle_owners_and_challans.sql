-- Create vehicle_owners and challans tables for automated fines
CREATE TABLE public.vehicle_owners (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plate_number TEXT NOT NULL UNIQUE,
  owner_name TEXT,
  owner_address TEXT,
  owner_phone TEXT,
  owner_email TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.challans (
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

-- Trigger to keep updated_at in sync
CREATE TRIGGER update_vehicle_owners_updated_at
BEFORE UPDATE ON public.vehicle_owners
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_challans_updated_at
BEFORE UPDATE ON public.challans
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Public policies: allow server/service role to manage these tables. Keep permissive for development.
ALTER TABLE public.vehicle_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read vehicle_owners"
ON public.vehicle_owners FOR SELECT
USING (true);

CREATE POLICY "Allow public insert vehicle_owners"
ON public.vehicle_owners FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow public read challans"
ON public.challans FOR SELECT
USING (true);

CREATE POLICY "Allow public insert challans"
ON public.challans FOR INSERT
WITH CHECK (true);
