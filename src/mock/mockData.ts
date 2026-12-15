import { Location, ProcessingJob, Violation, VehicleOwner, Challan, UserProfile, AdminSettings } from '@/types';

export const initialLocations: Location[] = [
  {
    id: 'loc-1',
    name: 'Main Gate Checkpoint',
    description: 'Primary entry gate monitoring incoming riders',
    created_at: new Date(Date.now() - 30 * 86400000).toISOString()
  },
  {
    id: 'loc-2',
    name: 'North Highway Cam 4',
    description: 'High-speed multi-lane monitor near Exit 5',
    created_at: new Date(Date.now() - 25 * 86400000).toISOString()
  },
  {
    id: 'loc-3',
    name: 'South Junction Signals',
    description: 'Four-way smart intersection camera',
    created_at: new Date(Date.now() - 20 * 86400000).toISOString()
  },
  {
    id: 'loc-4',
    name: 'Central Avenue Flyover',
    description: 'Elevated urban transit corridor camera',
    created_at: new Date(Date.now() - 15 * 86400000).toISOString()
  }
];

export const initialProcessingJobs: ProcessingJob[] = [
  {
    id: 'job-1',
    location_id: 'loc-1',
    file_name: 'morning_rush_hour.mp4',
    file_size: 15420102,
    total_frames: 450,
    processed_frames: 450,
    status: 'completed',
    error_message: null,
    created_at: new Date(Date.now() - 3600000 * 3).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 2.5).toISOString()
  },
  {
    id: 'job-2',
    location_id: 'loc-2',
    file_name: 'highway_speed_test.mp4',
    file_size: 28410293,
    total_frames: 800,
    processed_frames: 800,
    status: 'completed',
    error_message: null,
    created_at: new Date(Date.now() - 3600000 * 1.5).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 1.2).toISOString()
  },
  {
    id: 'job-3',
    location_id: 'loc-3',
    file_name: 'evening_traffic_junction.mp4',
    file_size: 19850120,
    total_frames: 620,
    processed_frames: 620,
    status: 'completed',
    error_message: null,
    created_at: new Date(Date.now() - 1800000).toISOString(),
    updated_at: new Date(Date.now() - 1500000).toISOString()
  }
];

export const initialViolations: Violation[] = [
  {
    id: 'viol-1',
    job_id: 'job-1',
    location_id: 'loc-1',
    frame_timestamp: 12.4,
    frame_image_url: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
    plate_image_url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=200&q=80',
    plate_number: 'MH12DE1432',
    confidence_score: 0.94,
    review_status: 'pending',
    notes: 'Rider without helmet detected at main entrance checkpoint.',
    created_at: new Date(Date.now() - 3600000 * 2.8).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 2.8).toISOString()
  },
  {
    id: 'viol-2',
    job_id: 'job-1',
    location_id: 'loc-1',
    frame_timestamp: 88.7,
    frame_image_url: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80',
    plate_image_url: 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=200&q=80',
    plate_number: 'DL3C1234',
    confidence_score: 0.88,
    review_status: 'confirmed',
    notes: 'Primary driver wearing helmet, pillion passenger missing helmet.',
    created_at: new Date(Date.now() - 3600000 * 2.2).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 2.0).toISOString()
  },
  {
    id: 'viol-3',
    job_id: 'job-2',
    location_id: 'loc-2',
    frame_timestamp: 215.1,
    frame_image_url: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=800&q=80',
    plate_image_url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=200&q=80',
    plate_number: 'KA51MB8810',
    confidence_score: 0.91,
    review_status: 'rejected',
    notes: 'False positive - rider was wearing a dark tinted safety helmet.',
    created_at: new Date(Date.now() - 3600000 * 1.1).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 0.9).toISOString()
  },
  {
    id: 'viol-4',
    job_id: 'job-3',
    location_id: 'loc-3',
    frame_timestamp: 45.2,
    frame_image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80',
    plate_image_url: 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=200&q=80',
    plate_number: 'HR26DQ9981',
    confidence_score: 0.96,
    review_status: 'pending',
    notes: 'No helmet detected at busy intersection. Speed estimated at 58 km/h.',
    created_at: new Date(Date.now() - 1800000).toISOString(),
    updated_at: new Date(Date.now() - 1800000).toISOString()
  },
  {
    id: 'viol-5',
    job_id: 'job-3',
    location_id: 'loc-3',
    frame_timestamp: 112.0,
    frame_image_url: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
    plate_image_url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=200&q=80',
    plate_number: 'UP16AB4321',
    confidence_score: 0.85,
    review_status: 'confirmed',
    notes: 'Double violation: no helmet and aggressive lane changing.',
    created_at: new Date(Date.now() - 1200000).toISOString(),
    updated_at: new Date(Date.now() - 900000).toISOString()
  }
];

export const initialVehicleOwners: VehicleOwner[] = [
  {
    id: 'owner-1',
    plate_number: 'MH12DE1432',
    owner_name: 'Rajesh Kumar',
    phone: '+91 98765 43210',
    email: 'rajesh.kumar@example.com',
    address: 'Flat 402, Sunshine Heights, Pune',
    created_at: new Date(Date.now() - 30 * 86400000).toISOString()
  },
  {
    id: 'owner-2',
    plate_number: 'DL3C1234',
    owner_name: 'Ananya Sharma',
    phone: '+91 98123 45678',
    email: 'ananya.sharma@example.com',
    address: 'B-12, Green Park, New Delhi',
    created_at: new Date(Date.now() - 25 * 86400000).toISOString()
  },
  {
    id: 'owner-3',
    plate_number: 'KA51MB8810',
    owner_name: 'Vikram Reddy',
    phone: '+91 97400 11223',
    email: 'vikram.reddy@example.com',
    address: '77 4th Block, Koramangala, Bengaluru',
    created_at: new Date(Date.now() - 20 * 86400000).toISOString()
  },
  {
    id: 'owner-4',
    plate_number: 'HR26DQ9981',
    owner_name: 'Siddharth Verma',
    phone: '+91 99988 77665',
    email: 'siddharth.v@example.com',
    address: 'Plot 45, Sector 14, Gurugram',
    created_at: new Date(Date.now() - 15 * 86400000).toISOString()
  },
  {
    id: 'owner-5',
    plate_number: 'UP16AB4321',
    owner_name: 'Priya Singh',
    phone: '+91 98877 66554',
    email: 'priya.singh@example.com',
    address: 'C-80, Sector 62, Noida',
    created_at: new Date(Date.now() - 10 * 86400000).toISOString()
  }
];

export const initialChallans: Challan[] = [
  {
    id: 'CHALLAN-2026-001',
    violation_id: 'viol-2',
    plate_number: 'DL3C1234',
    amount: 1000,
    currency: 'INR',
    paid: false,
    issued_at: new Date(Date.now() - 3600000 * 2.0).toISOString(),
    pdf_url: '#',
  },
  {
    id: 'CHALLAN-2026-002',
    violation_id: 'viol-5',
    plate_number: 'UP16AB4321',
    amount: 1000,
    currency: 'INR',
    paid: true,
    issued_at: new Date(Date.now() - 900000).toISOString(),
    pdf_url: '#',
  }
];

export const initialUsers: UserProfile[] = [
  {
    id: 'user-admin',
    email: 'admin@helmets.com',
    full_name: 'Chief Traffic Officer',
    role: 'admin',
    created_at: new Date(Date.now() - 60 * 86400000).toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'user-officer-1',
    email: 'officer1@helmets.com',
    full_name: 'Officer Rajesh V.',
    role: 'officer',
    created_at: new Date(Date.now() - 45 * 86400000).toISOString(),
    updated_at: new Date().toISOString()
  }
];

export const initialAdminSettings: AdminSettings = {
  alertEmail: 'admin@helmets.com',
  alertPhone: '+91 98765 43210',
  emailAlerts: true,
  smsAlerts: false,
  speedThreshold: '60',
  confidenceThreshold: '70'
};
