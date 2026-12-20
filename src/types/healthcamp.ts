export type UserRole = 'patient' | 'doctor' | 'organizer' | 'admin';
export type UserStatus = 'pending' | 'approved' | 'rejected';
export type CampStatus = 'pending' | 'approved' | 'completed' | 'cancelled';
export type RegistrationStatus =
  | 'pending'
  | 'approved'
  | 'registered'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  is_blocked: boolean;
  created_at: string;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  blocked: boolean;
  created_at: string;
}

export interface CampRecord {
  id: number;
  camp_name: string;
  camp_type: string;
  description: string;
  location: string;
  camp_date: string; // YYYY-MM-DD
  start_time: string; // HH:MM
  end_time: string; // HH:MM
  capacity: number;
  status: CampStatus;
  organizer_id: number | null;
  created_at: string;
}

export interface CampView extends CampRecord {
  booked: number;
  slots: number;
  organizer_name: string;
  doctors: string[];
  doctor_ids: number[];
}

export interface RegistrationRecord {
  id: number;
  user_id: number;
  camp_id: number;
  token_code: string;
  registration_date: string;
  status: RegistrationStatus;
}

export interface RegistrationView {
  id: number;
  camp_id: number;
  camp_name: string;
  camp_type: string;
  camp_date: string;
  start_time: string;
  end_time: string;
  location: string;
  token_code: string;
  status: RegistrationStatus;
}

export interface TokenView {
  id: number;
  token_code: string;
  status: RegistrationStatus;
  patient_name: string;
  patient_email: string;
  camp_id: number;
  camp_name: string;
  camp_type: string;
  camp_date: string;
  start_time: string;
  end_time: string;
  location: string;
}

export interface MedicalRecord {
  id: number;
  patient_id: number;
  camp_id: number;
  doctor_id: number | null;
  registration_id: number | null;
  symptoms: string;
  diagnosis: string;
  prescription: string;
  notes: string;
  record_date: string;
}

export interface MedicalRecordView {
  id: number;
  camp_id: number;
  camp_name: string;
  doctor_name: string;
  patient_name?: string;
  token_code?: string;
  symptoms: string;
  diagnosis: string;
  prescription: string;
  notes: string;
  record_date: string;
}

export interface FeedbackRecord {
  id: number;
  user_id: number;
  camp_id: number;
  rating: number;
  comments: string;
  feedback_date: string;
}

export interface DoctorAssignmentRecord {
  id: number;
  doctor_id: number;
  camp_id: number;
  assigned_date: string;
}

export interface DoctorQueueItem {
  registration_id: number;
  token_code: string;
  camp_id: number;
  patient_id: number;
  patient_name: string;
  camp_name: string;
}

export interface DatabaseState {
  version: number;
  nextIds: {
    users: number;
    camps: number;
    registrations: number;
    medical_records: number;
    feedback: number;
    doctor_assignments: number;
  };
  users: UserRecord[];
  camps: CampRecord[];
  registrations: RegistrationRecord[];
  medical_records: MedicalRecord[];
  feedback: FeedbackRecord[];
  doctor_assignments: DoctorAssignmentRecord[];
}

export interface CampFilter {
  q?: string;
  location?: string;
  type?: string;
  date?: string;
  upcoming?: boolean;
}

export interface CampFormInput {
  camp_name: string;
  camp_type: string;
  description: string;
  location: string;
  camp_date: string;
  start_time: string;
  end_time: string;
  capacity: number;
  doctor_ids: number[];
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'camps' }
  | { page: 'camp'; campId: number }
  | { page: 'token'; regId: number }
  | { page: 'login'; next?: string }
  | { page: 'register'; next?: string }
  | { page: 'patient-dashboard' }
  | { page: 'organizer-dashboard' }
  | { page: 'doctor-dashboard' }
  | { page: 'admin-dashboard' };
