export interface Location {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface ProcessingJob {
  id: string;
  location_id: string | null;
  file_name: string;
  file_size: number | null;
  total_frames: number;
  processed_frames: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error_message: string | null;
  created_at: string;
  updated_at: string;
  location?: Location;
}

export interface Violation {
  id: string;
  job_id: string | null;
  location_id: string | null;
  frame_timestamp: number | null;
  frame_image_url: string | null;
  plate_image_url: string | null;
  plate_number: string | null;
  confidence_score: number | null;
  review_status: 'pending' | 'confirmed' | 'rejected';
  notes: string | null;
  created_at: string;
  updated_at: string;
  location?: Location;
  processing_job?: ProcessingJob;
}

export interface VehicleOwner {
  id: string;
  plate_number: string;
  owner_name: string;
  phone?: string;
  email?: string;
  address?: string;
  created_at: string;
}

export interface Challan {
  id: string;
  violation_id: string;
  plate_number: string;
  amount: number;
  currency: string;
  paid: boolean;
  issued_at: string;
  pdf_url?: string;
  violation?: Violation;
  owner?: VehicleOwner;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'officer' | 'viewer';
  created_at: string;
  updated_at: string;
}

export interface AdminSettings {
  alertEmail: string;
  alertPhone: string;
  emailAlerts: boolean;
  smsAlerts: boolean;
  speedThreshold: string;
  confidenceThreshold: string;
}

export interface AnalysisResult {
  hasViolation: boolean;
  plateNumber: string | null;
  confidence: number;
  description: string;
  estimatedSpeed?: number | null;
  timeOfDay?: 'day' | 'night';
}

export interface VideoFrame {
  timestamp: number;
  imageData: string;
}
