-- Create locations table for multiple checkpoint locations
CREATE TABLE public.locations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create processing_jobs table to track video processing status
CREATE TABLE public.processing_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_size BIGINT,
  total_frames INTEGER DEFAULT 0,
  processed_frames INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create violations table to store detected violations
CREATE TABLE public.violations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID REFERENCES public.processing_jobs(id) ON DELETE CASCADE,
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  frame_timestamp REAL, -- seconds into the video
  frame_image_url TEXT, -- base64 or storage URL
  plate_image_url TEXT, -- cropped plate area
  plate_number TEXT,
  confidence_score REAL,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'confirmed', 'rejected')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables (but allow public access since no auth required for this app)
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.violations ENABLE ROW LEVEL SECURITY;

-- Create public access policies (no authentication required for this monitoring tool)
CREATE POLICY "Allow public read access to locations"
ON public.locations FOR SELECT
USING (true);

CREATE POLICY "Allow public insert access to locations"
ON public.locations FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow public update access to locations"
ON public.locations FOR UPDATE
USING (true);

CREATE POLICY "Allow public delete access to locations"
ON public.locations FOR DELETE
USING (true);

CREATE POLICY "Allow public read access to processing_jobs"
ON public.processing_jobs FOR SELECT
USING (true);

CREATE POLICY "Allow public insert access to processing_jobs"
ON public.processing_jobs FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow public update access to processing_jobs"
ON public.processing_jobs FOR UPDATE
USING (true);

CREATE POLICY "Allow public delete access to processing_jobs"
ON public.processing_jobs FOR DELETE
USING (true);

CREATE POLICY "Allow public read access to violations"
ON public.violations FOR SELECT
USING (true);

CREATE POLICY "Allow public insert access to violations"
ON public.violations FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow public update access to violations"
ON public.violations FOR UPDATE
USING (true);

CREATE POLICY "Allow public delete access to violations"
ON public.violations FOR DELETE
USING (true);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_processing_jobs_updated_at
BEFORE UPDATE ON public.processing_jobs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_violations_updated_at
BEFORE UPDATE ON public.violations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert some default locations
INSERT INTO public.locations (name, description) VALUES
  ('Main Gate', 'Primary entrance checkpoint'),
  ('Highway Junction', 'Major traffic intersection'),
  ('School Zone', 'Near educational institutions');