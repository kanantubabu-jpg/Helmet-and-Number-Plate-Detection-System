import { Location, ProcessingJob, Violation, VehicleOwner, Challan, UserProfile, AdminSettings, AnalysisResult } from '@/types';

export interface ViolationFilters {
  location_id?: string;
  review_status?: string;
  date_from?: string;
  date_to?: string;
  plate_search?: string;
}

export interface ViolationStats {
  total: number;
  pending: number;
  confirmed: number;
  rejected: number;
  byLocation: { name: string; count: number }[];
  byDate: { date: string; count: number }[];
  byHour: { hour: number; count: number }[];
}

export interface IDataStrategy {
  // Locations
  getLocations(): Promise<Location[]>;
  createLocation(name: string, description?: string): Promise<Location>;

  // Processing Jobs
  getProcessingJobs(): Promise<ProcessingJob[]>;
  createProcessingJob(fileName: string, fileSize: number, locationId?: string): Promise<ProcessingJob>;
  updateProcessingJob(id: string, updates: Partial<Pick<ProcessingJob, 'total_frames' | 'processed_frames' | 'status' | 'error_message'>>): Promise<void>;

  // Violations
  getViolations(filters?: ViolationFilters): Promise<Violation[]>;
  createViolation(violation: {
    job_id?: string;
    location_id?: string;
    frame_timestamp?: number;
    frame_image_url?: string;
    plate_image_url?: string;
    plate_number?: string;
    confidence_score?: number;
    notes?: string;
  }): Promise<Violation>;
  updateViolation(id: string, updates: Partial<Pick<Violation, 'plate_number' | 'review_status' | 'notes'>>): Promise<void>;
  deleteViolation(id: string): Promise<void>;
  deleteViolations(ids: string[]): Promise<void>;

  // AI Frame Analysis
  analyzeFrame(frameImage: string, mode?: 'fast' | 'accurate'): Promise<AnalysisResult>;

  // Analytics & Stats
  getViolationStats(): Promise<ViolationStats>;

  // Vehicle Owners & Challans
  getVehicleOwners(): Promise<VehicleOwner[]>;
  addVehicleOwner(plateNumber: string, ownerName: string, phone?: string, email?: string, address?: string): Promise<VehicleOwner>;
  getChallans(filters?: { paid?: boolean }): Promise<Challan[]>;
  updateChallan(id: string, updates: Partial<Pick<Challan, 'paid'>>): Promise<void>;

  // Admin & Users
  getUsers(): Promise<UserProfile[]>;
  getAdminSettings(): AdminSettings;
  saveAdminSettings(settings: AdminSettings): void;

  // Realtime update listener for local state reactive triggers
  subscribeViolations(callback: () => void): () => void;
}
