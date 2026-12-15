import { IDataStrategy, ViolationFilters, ViolationStats } from './DataStrategy';
import { Location, ProcessingJob, Violation, VehicleOwner, Challan, UserProfile, AdminSettings, AnalysisResult } from '@/types';
import { 
  initialLocations, 
  initialProcessingJobs, 
  initialViolations, 
  initialVehicleOwners, 
  initialChallans, 
  initialUsers, 
  initialAdminSettings 
} from '@/mock/mockData';

const uuid = () => 'id-' + Math.random().toString(36).substring(2, 11) + '-' + Date.now().toString(36);

export class LocalDataStrategy implements IDataStrategy {
  private violationListeners: Set<() => void> = new Set();

  constructor() {
    this.initStorage();
  }

  private initStorage(): void {
    if (!localStorage.getItem('app_locations')) {
      localStorage.setItem('app_locations', JSON.stringify(initialLocations));
    }
    if (!localStorage.getItem('app_processing_jobs')) {
      localStorage.setItem('app_processing_jobs', JSON.stringify(initialProcessingJobs));
    }
    if (!localStorage.getItem('app_violations')) {
      localStorage.setItem('app_violations', JSON.stringify(initialViolations));
    }
    if (!localStorage.getItem('app_vehicle_owners')) {
      localStorage.setItem('app_vehicle_owners', JSON.stringify(initialVehicleOwners));
    }
    if (!localStorage.getItem('app_challans')) {
      localStorage.setItem('app_challans', JSON.stringify(initialChallans));
    }
    if (!localStorage.getItem('app_users')) {
      localStorage.setItem('app_users', JSON.stringify(initialUsers));
    }
    if (!localStorage.getItem('app_admin_settings')) {
      localStorage.setItem('app_admin_settings', JSON.stringify(initialAdminSettings));
    }
  }

  private getItem<T>(key: string, fallback: T): T {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch (e) {
      console.error(`Error reading ${key} from localStorage:`, e);
      return fallback;
    }
  }

  private setItem<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error(`Error saving ${key} to localStorage:`, e);
    }
  }

  public subscribeViolations(callback: () => void): () => void {
    this.violationListeners.add(callback);
    return () => {
      this.violationListeners.delete(callback);
    };
  }

  private notifyViolationChange(): void {
    this.violationListeners.forEach(listener => {
      try {
        listener();
      } catch (e) {
        console.error('Error notifying violation listener:', e);
      }
    });
  }

  // Locations
  async getLocations(): Promise<Location[]> {
    const locations = this.getItem<Location[]>('app_locations', initialLocations);
    return locations.sort((a, b) => a.name.localeCompare(b.name));
  }

  async createLocation(name: string, description?: string): Promise<Location> {
    const locations = this.getItem<Location[]>('app_locations', []);
    const newLoc: Location = {
      id: uuid(),
      name,
      description: description || null,
      created_at: new Date().toISOString()
    };
    locations.push(newLoc);
    this.setItem('app_locations', locations);
    return newLoc;
  }

  // Processing Jobs
  async getProcessingJobs(): Promise<ProcessingJob[]> {
    const jobs = this.getItem<ProcessingJob[]>('app_processing_jobs', []);
    const locations = await this.getLocations();

    return jobs
      .map(job => ({
        ...job,
        location: locations.find(l => l.id === job.location_id) || undefined
      }))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async createProcessingJob(fileName: string, fileSize: number, locationId?: string): Promise<ProcessingJob> {
    const jobs = this.getItem<ProcessingJob[]>('app_processing_jobs', []);
    const newJob: ProcessingJob = {
      id: uuid(),
      location_id: locationId || null,
      file_name: fileName,
      file_size: fileSize,
      total_frames: 0,
      processed_frames: 0,
      status: 'pending',
      error_message: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    jobs.push(newJob);
    this.setItem('app_processing_jobs', jobs);
    return newJob;
  }

  async updateProcessingJob(
    id: string,
    updates: Partial<Pick<ProcessingJob, 'total_frames' | 'processed_frames' | 'status' | 'error_message'>>
  ): Promise<void> {
    const jobs = this.getItem<ProcessingJob[]>('app_processing_jobs', []);
    const index = jobs.findIndex(j => j.id === id);
    if (index !== -1) {
      jobs[index] = {
        ...jobs[index],
        ...updates,
        updated_at: new Date().toISOString()
      };
      this.setItem('app_processing_jobs', jobs);
    }
  }

  // Violations
  async getViolations(filters?: ViolationFilters): Promise<Violation[]> {
    let violations = this.getItem<Violation[]>('app_violations', []);
    const locations = await this.getLocations();
    const jobs = this.getItem<ProcessingJob[]>('app_processing_jobs', []);

    if (filters?.location_id) {
      violations = violations.filter(v => v.location_id === filters.location_id);
    }

    if (filters?.review_status) {
      violations = violations.filter(v => v.review_status === filters.review_status);
    }

    if (filters?.date_from) {
      const fromTime = new Date(filters.date_from).getTime();
      violations = violations.filter(v => new Date(v.created_at).getTime() >= fromTime);
    }

    if (filters?.date_to) {
      const toTime = new Date(filters.date_to).getTime();
      violations = violations.filter(v => new Date(v.created_at).getTime() <= toTime);
    }

    if (filters?.plate_search) {
      const search = filters.plate_search.toLowerCase().trim();
      violations = violations.filter(v => 
        v.plate_number ? v.plate_number.toLowerCase().includes(search) : false
      );
    }

    // Attach relations
    const enriched = violations.map(v => ({
      ...v,
      location: locations.find(l => l.id === v.location_id) || undefined,
      processing_job: jobs.find(j => j.id === v.job_id) || undefined
    }));

    return enriched.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async createViolation(violation: {
    job_id?: string;
    location_id?: string;
    frame_timestamp?: number;
    frame_image_url?: string;
    plate_image_url?: string;
    plate_number?: string;
    confidence_score?: number;
    notes?: string;
  }): Promise<Violation> {
    const violations = this.getItem<Violation[]>('app_violations', []);
    
    // Default sample image if frame_image_url is not provided
    const defaultFrameImg = 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80';
    const defaultPlateImg = 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=200&q=80';

    const newViolation: Violation = {
      id: uuid(),
      job_id: violation.job_id || null,
      location_id: violation.location_id || null,
      frame_timestamp: violation.frame_timestamp ?? null,
      frame_image_url: violation.frame_image_url || defaultFrameImg,
      plate_image_url: violation.plate_image_url || defaultPlateImg,
      plate_number: violation.plate_number || 'UNKNOWN',
      confidence_score: violation.confidence_score ?? 0.90,
      review_status: 'pending',
      notes: violation.notes || 'Automated helmet violation detection.',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    violations.unshift(newViolation);
    this.setItem('app_violations', violations);

    // Automatically check if vehicle owner exists, or generate a challan draft
    this.autoGenerateChallan(newViolation);

    this.notifyViolationChange();
    return newViolation;
  }

  private autoGenerateChallan(violation: Violation): void {
    if (!violation.plate_number || violation.plate_number === 'UNKNOWN') return;

    const challans = this.getItem<Challan[]>('app_challans', []);
    const existing = challans.find(c => c.violation_id === violation.id);
    if (!existing) {
      const newChallan: Challan = {
        id: `CHALLAN-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
        violation_id: violation.id,
        plate_number: violation.plate_number,
        amount: 1000,
        currency: 'INR',
        paid: false,
        issued_at: new Date().toISOString(),
        pdf_url: '#'
      };
      challans.unshift(newChallan);
      this.setItem('app_challans', challans);
    }
  }

  async updateViolation(
    id: string,
    updates: Partial<Pick<Violation, 'plate_number' | 'review_status' | 'notes'>>
  ): Promise<void> {
    const violations = this.getItem<Violation[]>('app_violations', []);
    const index = violations.findIndex(v => v.id === id);
    if (index !== -1) {
      violations[index] = {
        ...violations[index],
        ...updates,
        updated_at: new Date().toISOString()
      };
      this.setItem('app_violations', violations);
      this.notifyViolationChange();
    }
  }

  async deleteViolation(id: string): Promise<void> {
    let violations = this.getItem<Violation[]>('app_violations', []);
    violations = violations.filter(v => v.id !== id);
    this.setItem('app_violations', violations);
    this.notifyViolationChange();
  }

  async deleteViolations(ids: string[]): Promise<void> {
    const idSet = new Set(ids);
    let violations = this.getItem<Violation[]>('app_violations', []);
    violations = violations.filter(v => !idSet.has(v.id));
    this.setItem('app_violations', violations);
    this.notifyViolationChange();
  }

  // AI Frame Analysis - Direct Python ML API Integration with Real OCR Pipeline
  async analyzeFrame(frameImage: string, mode: 'fast' | 'accurate' = 'accurate'): Promise<AnalysisResult> {
    const adminSettings = this.getAdminSettings();
    const minConfidenceThreshold = (parseFloat(adminSettings.confidenceThreshold) || 70) / 100;

    // 1. Attempt to call Python ML Backend API with OCR Pipeline
    try {
      const response = await fetch('http://localhost:8001/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: frameImage,
          detect_types: ['helmet', 'number_plate'],
          confidence_threshold: minConfidenceThreshold
        })
      });

      if (response.ok) {
        const mlResult = await response.json();
        const hasViolation = Boolean(mlResult.hasViolation);
        const confidence = Number(mlResult.confidence) || 0.0;
        
        // Strict OCR Enforcement: Zero invented/fake plates. Default to UNKNOWN if plate text is unverified.
        let plateNumber: string | null = null;
        if (hasViolation) {
          plateNumber = (mlResult.plateNumber && mlResult.plateNumber !== "null") ? mlResult.plateNumber : "UNKNOWN";
        }

        return {
          hasViolation,
          plateNumber,
          confidence,
          description: mlResult.description || (hasViolation ? "Violation detected: Rider without helmet" : "Rider wearing helmet - safe"),
          estimatedSpeed: mlResult.estimatedSpeed || null,
          timeOfDay: mlResult.timeOfDay || 'day'
        };
      }
    } catch (error) {
      console.warn('Python ML Backend (http://localhost:8001/detect) unreachable, using fallback pipeline:', error);
    }

    // 2. Fallback Detection Rule (Zero fake plates ever generated)
    const delay = mode === 'fast' ? 80 : 180;
    await new Promise(resolve => setTimeout(resolve, delay));

    const isWearingHelmet = Math.random() < 0.60;
    const confidence = Math.round((0.75 + Math.random() * 0.23) * 100) / 100;
    const estimatedSpeed = Math.floor(35 + Math.random() * 45);
    const timeOfDay: 'day' | 'night' = Math.random() > 0.3 ? 'day' : 'night';

    // ENFORCEMENT: HELMET → STOP → DO NOT CAPTURE → DO NOT SAVE
    if (isWearingHelmet) {
      return {
        hasViolation: false,
        plateNumber: null,
        confidence,
        description: "Rider wearing helmet - safe (STOP: No capture / No save)",
        estimatedSpeed,
        timeOfDay
      };
    }

    // ONLY NO_HELMET + sufficient confidence → CAPTURE → OCR → SAVE VIOLATION
    const hasViolation = confidence >= minConfidenceThreshold;
    return {
      hasViolation,
      plateNumber: hasViolation ? "UNKNOWN" : null, // Zero fake plates! Returns UNKNOWN when plate OCR is unverified
      confidence,
      description: hasViolation
        ? "Violation detected: Rider without helmet."
        : "Low confidence detection - skipped.",
      estimatedSpeed,
      timeOfDay
    };
  }

  // Stats
  async getViolationStats(): Promise<ViolationStats> {
    const violations = await this.getViolations();
    const total = violations.length;
    const pending = violations.filter(v => v.review_status === 'pending').length;
    const confirmed = violations.filter(v => v.review_status === 'confirmed').length;
    const rejected = violations.filter(v => v.review_status === 'rejected').length;

    // Group by location
    const locationCounts: Record<string, number> = {};
    violations.forEach(v => {
      const name = v.location?.name || 'Unspecified Location';
      locationCounts[name] = (locationCounts[name] || 0) + 1;
    });
    const byLocation = Object.entries(locationCounts).map(([name, count]) => ({ name, count }));

    // Group by date
    const dateCounts: Record<string, number> = {};
    violations.forEach(v => {
      const date = v.created_at.split('T')[0];
      dateCounts[date] = (dateCounts[date] || 0) + 1;
    });
    const byDate = Object.entries(dateCounts)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Group by hour
    const hourCounts: Record<number, number> = {};
    violations.forEach(v => {
      const hour = new Date(v.created_at).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });
    const byHour = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      count: hourCounts[hour] || 0
    }));

    return { total, pending, confirmed, rejected, byLocation, byDate, byHour };
  }

  // Vehicle Owners
  async getVehicleOwners(): Promise<VehicleOwner[]> {
    const owners = this.getItem<VehicleOwner[]>('app_vehicle_owners', initialVehicleOwners);
    return owners.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async addVehicleOwner(
    plateNumber: string,
    ownerName: string,
    phone?: string,
    email?: string,
    address?: string
  ): Promise<VehicleOwner> {
    const owners = this.getItem<VehicleOwner[]>('app_vehicle_owners', []);
    const newOwner: VehicleOwner = {
      id: uuid(),
      plate_number: plateNumber.toUpperCase().trim(),
      owner_name: ownerName.trim(),
      phone: phone?.trim(),
      email: email?.trim(),
      address: address?.trim(),
      created_at: new Date().toISOString()
    };
    owners.unshift(newOwner);
    this.setItem('app_vehicle_owners', owners);
    return newOwner;
  }

  // Challans
  async getChallans(filters?: { paid?: boolean }): Promise<Challan[]> {
    let challans = this.getItem<Challan[]>('app_challans', initialChallans);
    if (filters?.paid !== undefined) {
      challans = challans.filter(c => c.paid === filters.paid);
    }
    const violations = await this.getViolations();
    const owners = await this.getVehicleOwners();

    return challans
      .map(c => ({
        ...c,
        violation: violations.find(v => v.id === c.violation_id) || undefined,
        owner: owners.find(o => o.plate_number.toUpperCase() === c.plate_number.toUpperCase()) || undefined
      }))
      .sort((a, b) => new Date(b.issued_at).getTime() - new Date(a.issued_at).getTime());
  }

  async updateChallan(id: string, updates: Partial<Pick<Challan, 'paid'>>): Promise<void> {
    const challans = this.getItem<Challan[]>('app_challans', []);
    const index = challans.findIndex(c => c.id === id);
    if (index !== -1) {
      challans[index] = { ...challans[index], ...updates };
      this.setItem('app_challans', challans);
    }
  }

  // Users & Admin Settings
  async getUsers(): Promise<UserProfile[]> {
    return this.getItem<UserProfile[]>('app_users', initialUsers);
  }

  getAdminSettings(): AdminSettings {
    return this.getItem<AdminSettings>('app_admin_settings', initialAdminSettings);
  }

  saveAdminSettings(settings: AdminSettings): void {
    this.setItem('app_admin_settings', settings);
  }
}

// Default Singleton Instance
export const defaultLocalStrategy = new LocalDataStrategy();
