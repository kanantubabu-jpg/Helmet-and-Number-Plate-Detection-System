import { defaultLocalStrategy } from "@/strategies/LocalDataStrategy";
import { Location, ProcessingJob, Violation, AnalysisResult, VehicleOwner, Challan, UserProfile, AdminSettings } from "@/types";

// Locations
export async function getLocations(): Promise<Location[]> {
  return defaultLocalStrategy.getLocations();
}

export async function createLocation(name: string, description?: string): Promise<Location> {
  return defaultLocalStrategy.createLocation(name, description);
}

// Processing Jobs
export async function createProcessingJob(fileName: string, fileSize: number, locationId?: string): Promise<ProcessingJob> {
  return defaultLocalStrategy.createProcessingJob(fileName, fileSize, locationId);
}

export async function updateProcessingJob(
  id: string, 
  updates: Partial<Pick<ProcessingJob, 'total_frames' | 'processed_frames' | 'status' | 'error_message'>>
): Promise<void> {
  return defaultLocalStrategy.updateProcessingJob(id, updates);
}

export async function getProcessingJobs(): Promise<ProcessingJob[]> {
  return defaultLocalStrategy.getProcessingJobs();
}

// Violations
export async function createViolation(violation: {
  job_id?: string;
  location_id?: string;
  frame_timestamp?: number;
  frame_image_url?: string;
  plate_image_url?: string;
  plate_number?: string;
  confidence_score?: number;
  notes?: string;
}): Promise<Violation> {
  return defaultLocalStrategy.createViolation(violation);
}

export async function getViolations(filters?: {
  location_id?: string;
  review_status?: string;
  date_from?: string;
  date_to?: string;
  plate_search?: string;
}): Promise<Violation[]> {
  return defaultLocalStrategy.getViolations(filters);
}

export async function updateViolation(
  id: string, 
  updates: Partial<Pick<Violation, 'plate_number' | 'review_status' | 'notes'>>
): Promise<void> {
  return defaultLocalStrategy.updateViolation(id, updates);
}

export async function deleteViolation(id: string): Promise<void> {
  return defaultLocalStrategy.deleteViolation(id);
}

export async function deleteViolations(ids: string[]): Promise<void> {
  return defaultLocalStrategy.deleteViolations(ids);
}

// AI Frame Analysis
export async function analyzeFrame(frameImage: string, mode: 'fast' | 'accurate' = 'accurate'): Promise<AnalysisResult> {
  return defaultLocalStrategy.analyzeFrame(frameImage, mode);
}

// Analytics Stats
export async function getViolationStats() {
  return defaultLocalStrategy.getViolationStats();
}

// Vehicle Owners & Challans
export async function getVehicleOwners(): Promise<VehicleOwner[]> {
  return defaultLocalStrategy.getVehicleOwners();
}

export async function addVehicleOwner(
  plateNumber: string,
  ownerName: string,
  phone?: string,
  email?: string,
  address?: string
): Promise<VehicleOwner> {
  return defaultLocalStrategy.addVehicleOwner(plateNumber, ownerName, phone, email, address);
}

export async function getChallans(filters?: { paid?: boolean }): Promise<Challan[]> {
  return defaultLocalStrategy.getChallans(filters);
}

export async function updateChallan(id: string, updates: Partial<Pick<Challan, 'paid'>>): Promise<void> {
  return defaultLocalStrategy.updateChallan(id, updates);
}

// Users & Settings
export async function getUsers(): Promise<UserProfile[]> {
  return defaultLocalStrategy.getUsers();
}

export function getAdminSettings(): AdminSettings {
  return defaultLocalStrategy.getAdminSettings();
}

export function saveAdminSettings(settings: AdminSettings): void {
  return defaultLocalStrategy.saveAdminSettings(settings);
}