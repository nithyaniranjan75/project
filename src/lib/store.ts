import type {
  CampFilter,
  CampFormInput,
  CampRecord,
  CampStatus,
  CampView,
  DatabaseState,
  DoctorQueueItem,
  FeedbackRecord,
  MedicalRecordView,
  PublicUser,
  RegistrationRecord,
  RegistrationStatus,
  RegistrationView,
  SessionUser,
  TokenView,
  UserRecord,
  UserRole,
  UserStatus,
} from '../types/healthcamp';

const DB_KEY = 'healthcamp_connect_db_v1';
const SESSION_KEY = 'healthcamp_connect_session_v1';

const ACTIVE_REG_STATUSES: RegistrationStatus[] = [
  'registered',
  'completed',
  'approved',
  'pending',
];

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function randomSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2, 14);
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic non-crypto fallback only for non-secure test contexts
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

async function hashPassword(salt: string, password: string): Promise<string> {
  return sha256Hex(`${salt}:${password}`);
}

function buildSeedStateSync(): DatabaseState {
  const created = '2026-12-01';
  return {
    version: 1,
    nextIds: {
      users: 7,
      camps: 5,
      registrations: 6,
      medical_records: 3,
      feedback: 2,
      doctor_assignments: 6,
    },
    users: [
      {
        id: 1,
        name: 'Admin',
        email: 'admin@demo.com',
        passwordSalt: 'seed-admin-salt',
        passwordHash: '',
        role: 'admin',
        status: 'approved',
        is_blocked: false,
        created_at: created,
      },
      {
        id: 2,
        name: 'Dr. Priya Sharma',
        email: 'doctor@demo.com',
        passwordSalt: 'seed-doc1-salt',
        passwordHash: '',
        role: 'doctor',
        status: 'approved',
        is_blocked: false,
        created_at: created,
      },
      {
        id: 3,
        name: 'Dr. Arjun Mehta',
        email: 'doctor2@demo.com',
        passwordSalt: 'seed-doc2-salt',
        passwordHash: '',
        role: 'doctor',
        status: 'approved',
        is_blocked: false,
        created_at: created,
      },
      {
        id: 4,
        name: 'Seva Health Trust',
        email: 'organizer@demo.com',
        passwordSalt: 'seed-org1-salt',
        passwordHash: '',
        role: 'organizer',
        status: 'approved',
        is_blocked: false,
        created_at: created,
      },
      {
        id: 5,
        name: 'Asha Kiran',
        email: 'patient@demo.com',
        passwordSalt: 'seed-pat1-salt',
        passwordHash: '',
        role: 'patient',
        status: 'approved',
        is_blocked: false,
        created_at: created,
      },
      {
        id: 6,
        name: 'Karthik Rao',
        email: 'karthik.org@demo.com',
        passwordSalt: 'seed-org2-salt',
        passwordHash: '',
        role: 'organizer',
        status: 'pending',
        is_blocked: false,
        created_at: '2026-12-12',
      },
    ],
    camps: [
      {
        id: 1,
        camp_name: 'General Community Health Camp',
        camp_type: 'General',
        description:
          'Preventive health screening including blood pressure checks, blood sugar testing, BMI review, and one-on-one physician consultations.',
        location: 'Bengaluru',
        camp_date: '2027-01-16',
        start_time: '09:00',
        end_time: '15:30',
        capacity: 100,
        status: 'approved',
        organizer_id: 4,
        created_at: created,
      },
      {
        id: 2,
        camp_name: 'Free Eye Screening Camp',
        camp_type: 'Eye',
        description:
          'Comprehensive vision testing, cataract screening, diabetic retinopathy guidance, and affordable spectacle referrals.',
        location: 'Mysuru',
        camp_date: '2027-01-22',
        start_time: '09:30',
        end_time: '16:00',
        capacity: 60,
        status: 'approved',
        organizer_id: 4,
        created_at: created,
      },
      {
        id: 3,
        camp_name: 'Dental Care Camp',
        camp_type: 'Dental',
        description:
          'Free dental checkups, cavity assessment, scaling guidance, and oral hygiene consultations for adults and children.',
        location: 'Tumakuru',
        camp_date: '2027-02-05',
        start_time: '09:30',
        end_time: '15:30',
        capacity: 80,
        status: 'approved',
        organizer_id: 4,
        created_at: created,
      },
      {
        id: 4,
        camp_name: 'Family Wellness Camp',
        camp_type: 'General',
        description:
          'Full family preventive checkups covering maternal guidance, pediatric growth tracking, blood pressure, diabetes screening, and lifestyle counseling.',
        location: 'Bengaluru',
        camp_date: '2027-02-14',
        start_time: '09:00',
        end_time: '16:30',
        capacity: 120,
        status: 'approved',
        organizer_id: 4,
        created_at: created,
      },
    ],
    doctor_assignments: [
      { id: 1, doctor_id: 2, camp_id: 1, assigned_date: created },
      { id: 2, doctor_id: 3, camp_id: 2, assigned_date: created },
      { id: 3, doctor_id: 2, camp_id: 3, assigned_date: created },
      { id: 4, doctor_id: 3, camp_id: 4, assigned_date: created },
      { id: 5, doctor_id: 2, camp_id: 4, assigned_date: created },
    ],
    registrations: [
      {
        id: 1,
        user_id: 5,
        camp_id: 1,
        token_code: 'HC2027-101',
        registration_date: '2026-12-10',
        status: 'registered',
      },
      {
        id: 2,
        user_id: 5,
        camp_id: 2,
        token_code: 'HC2027-102',
        registration_date: '2026-12-11',
        status: 'completed',
      },
      {
        id: 3,
        user_id: 5,
        camp_id: 3,
        token_code: 'HC2027-103',
        registration_date: '2026-12-14',
        status: 'completed',
      },
      {
        id: 4,
        user_id: 1,
        camp_id: 1,
        token_code: 'HC2027-104',
        registration_date: '2026-12-14',
        status: 'registered',
      },
      {
        id: 5,
        user_id: 4,
        camp_id: 4,
        token_code: 'HC2027-105',
        registration_date: '2026-12-15',
        status: 'registered',
      },
    ],
    medical_records: [
      {
        id: 1,
        patient_id: 5,
        camp_id: 2,
        doctor_id: 3,
        registration_id: 2,
        symptoms: 'Mild eye strain while reading in low light.',
        diagnosis: 'Early refractive fatigue; no cataract signs.',
        prescription: 'Lubricating eye drops twice daily; anti-glare reading glasses advised.',
        notes: 'Follow up at next annual vision camp.',
        record_date: '2026-12-12',
      },
      {
        id: 2,
        patient_id: 5,
        camp_id: 3,
        doctor_id: 2,
        registration_id: 3,
        symptoms: 'Occasional sensitivity with cold water.',
        diagnosis: 'Mild enamel wear on lower molars.',
        prescription: 'Desensitizing fluoride toothpaste twice daily; soft-bristle brush.',
        notes: 'Good overall gum health. Avoid overly acidic drinks.',
        record_date: '2026-12-15',
      },
    ],
    feedback: [
      {
        id: 1,
        user_id: 5,
        camp_id: 2,
        rating: 5,
        comments: 'Short wait time and Dr. Mehta explained the eye test results very clearly.',
        feedback_date: '2026-12-13',
      },
    ],
  };
}

const DEMO_PASSWORDS: Record<string, string> = {
  'admin@demo.com': 'admin123',
  'doctor@demo.com': 'doctor123',
  'doctor2@demo.com': 'doctor123',
  'organizer@demo.com': 'organizer123',
  'patient@demo.com': 'patient123',
  'karthik.org@demo.com': 'organizer123',
};

function loadDb(): DatabaseState {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.camps)) {
        return parsed;
      }
    }
  } catch {
    // Corrupted local data falls back to clean seed
  }
  const seeded = buildSeedStateSync();
  saveDb(seeded);
  return seeded;
}

function saveDb(state: DatabaseState): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors silently
  }
}

export async function ensureSeedHashes(): Promise<void> {
  const db = loadDb();
  let changed = false;
  for (const user of db.users) {
    if (!user.passwordHash && DEMO_PASSWORDS[user.email]) {
      user.passwordHash = await hashPassword(user.passwordSalt, DEMO_PASSWORDS[user.email]);
      changed = true;
    }
  }
  if (changed) saveDb(db);
}

export function getCurrentUser(): SessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as SessionUser;
    const db = loadDb();
    const user = db.users.find((u) => u.id === session.id);
    if (!user || user.is_blocked) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    if (user.role === 'organizer' && user.status !== 'approved') {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  } catch {
    return null;
  }
}

function setSessionUser(user: UserRecord): SessionUser {
  const session: SessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function logoutUser(): void {
  localStorage.removeItem(SESSION_KEY);
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<{ ok: boolean; error?: string; pending?: boolean; user?: SessionUser; message?: string }> {
  await ensureSeedHashes();
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const role = input.role;

  if (!name || !email || !email.includes('@') || password.length < 6) {
    return { ok: false, error: 'Name, valid email, and password (min 6 characters) are required.' };
  }
  if (!['patient', 'organizer', 'doctor', 'admin'].includes(role)) {
    return { ok: false, error: 'Invalid role selection.' };
  }

  const db = loadDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    return { ok: false, error: 'This email is already registered. Please sign in.' };
  }

  const salt = randomSalt();
  const pwHash = await hashPassword(salt, password);
  const status: UserStatus = role === 'organizer' ? 'pending' : 'approved';
  const id = db.nextIds.users++;
  const newUser: UserRecord = {
    id,
    name,
    email,
    passwordSalt: salt,
    passwordHash: pwHash,
    role,
    status,
    is_blocked: false,
    created_at: todayISO(),
  };

  db.users.push(newUser);
  saveDb(db);

  if (role === 'organizer') {
    return {
      ok: true,
      pending: true,
      message: 'Account registered. Please wait for admin approval before signing in.',
    };
  }

  return {
    ok: true,
    pending: false,
    user: setSessionUser(newUser),
    message: 'Registration successful.',
  };
}

export async function loginUser(input: {
  email: string;
  password: string;
  role?: UserRole | '';
}): Promise<{ ok: boolean; error?: string; user?: SessionUser }> {
  await ensureSeedHashes();
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const selectedRole = input.role || '';

  if (!email || !password) {
    return { ok: false, error: 'Email and password are required.' };
  }

  const db = loadDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    return { ok: false, error: 'Wrong email, password, or role.' };
  }

  const expectedHash = await hashPassword(user.passwordSalt, password);
  if (user.passwordHash !== expectedHash) {
    return { ok: false, error: 'Wrong email, password, or role.' };
  }

  if (selectedRole && user.role !== selectedRole) {
    return { ok: false, error: 'Wrong email, password, or role.' };
  }

  if (user.is_blocked) {
    return { ok: false, error: 'Your account has been blocked by the administrator.' };
  }

  if (user.role === 'organizer') {
    if (user.status === 'rejected') {
      return { ok: false, error: 'Your organizer account was rejected by the admin.' };
    }
    if (user.status !== 'approved') {
      return { ok: false, error: 'Your organizer account is still pending admin approval.' };
    }
  }

  return { ok: true, user: setSessionUser(user) };
}

export async function loginDemoRole(role: UserRole): Promise<{ ok: boolean; error?: string; user?: SessionUser }> {
  const emailMap: Record<UserRole, string> = {
    patient: 'patient@demo.com',
    doctor: 'doctor@demo.com',
    organizer: 'organizer@demo.com',
    admin: 'admin@demo.com',
  };
  const email = emailMap[role];
  return loginUser({ email, password: DEMO_PASSWORDS[email], role });
}

function serializeCamp(db: DatabaseState, camp: CampRecord): CampView {
  const booked = db.registrations.filter(
    (r) => r.camp_id === camp.id && ACTIVE_REG_STATUSES.includes(r.status)
  ).length;
  const assignedIds = db.doctor_assignments
    .filter((da) => da.camp_id === camp.id)
    .map((da) => da.doctor_id);
  const doctors = db.users
    .filter((u) => assignedIds.includes(u.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const organizer = camp.organizer_id ? db.users.find((u) => u.id === camp.organizer_id) : null;

  return {
    ...camp,
    booked,
    slots: Math.max(0, camp.capacity - booked),
    organizer_name: organizer?.name || 'Community Partner',
    doctors: doctors.map((d) => d.name),
    doctor_ids: doctors.map((d) => d.id),
  };
}

export function getPublicStats(): {
  camps_count: number;
  people_served: number;
  volunteers: number;
  cities_count: number;
} {
  const db = loadDb();
  const activeCamps = db.camps.filter((c) => c.status === 'approved' || c.status === 'completed');
  const peopleServed = db.registrations.filter((r) =>
    ['registered', 'completed', 'approved'].includes(r.status)
  ).length;
  const volunteers = db.users.filter(
    (u) => (u.role === 'doctor' || u.role === 'organizer') && u.status === 'approved' && !u.is_blocked
  ).length;
  const cities = new Set(activeCamps.map((c) => c.location.trim()));

  return {
    camps_count: activeCamps.length,
    people_served: peopleServed,
    volunteers,
    cities_count: cities.size,
  };
}

export function getAvailableLocations(): string[] {
  const db = loadDb();
  const set = new Set(
    db.camps.filter((c) => c.status === 'approved').map((c) => c.location.trim())
  );
  return Array.from(set).sort();
}

export function getCamps(filter: CampFilter = {}): CampView[] {
  const db = loadDb();
  const today = todayISO();
  const q = (filter.q || '').trim().toLowerCase();

  return db.camps
    .filter((c) => c.status === 'approved')
    .filter((c) => {
      if (q) {
        const hay = `${c.camp_name} ${c.location} ${c.description} ${c.camp_type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter.location && c.location !== filter.location) return false;
      if (filter.type && c.camp_type !== filter.type) return false;
      if (filter.date && c.camp_date !== filter.date) return false;
      if (filter.upcoming && c.camp_date < today) return false;
      return true;
    })
    .sort((a, b) => a.camp_date.localeCompare(b.camp_date) || a.id - b.id)
    .map((c) => serializeCamp(db, c));
}

export function getCampDetail(
  campId: number,
  currentUser: SessionUser | null
): { camp: CampView | null; myRegistration: { id: number; token_code: string; status: RegistrationStatus } | null } {
  const db = loadDb();
  const camp = db.camps.find((c) => c.id === campId);
  if (!camp) return { camp: null, myRegistration: null };

  let myRegistration: { id: number; token_code: string; status: RegistrationStatus } | null = null;
  if (currentUser && currentUser.role === 'patient') {
    const reg = db.registrations.find((r) => r.user_id === currentUser.id && r.camp_id === campId);
    if (reg) {
      myRegistration = { id: reg.id, token_code: reg.token_code, status: reg.status };
    }
  }

  return { camp: serializeCamp(db, camp), myRegistration };
}

export function registerForCamp(
  campId: number,
  user: SessionUser
): { ok: boolean; error?: string; registration?: { id: number; token_code: string; status: RegistrationStatus; camp_id: number }; alreadyRegistered?: boolean } {
  if (user.role !== 'patient') {
    return { ok: false, error: 'Only patient accounts can register for health camps.' };
  }

  const db = loadDb();
  const camp = db.camps.find((c) => c.id === campId);
  if (!camp || camp.status !== 'approved') {
    return { ok: false, error: 'This camp is not currently open for registration.' };
  }

  const existing = db.registrations.find((r) => r.user_id === user.id && r.camp_id === campId);
  if (existing) {
    return {
      ok: true,
      alreadyRegistered: true,
      registration: {
        id: existing.id,
        token_code: existing.token_code,
        status: existing.status,
        camp_id: campId,
      },
    };
  }

  const booked = db.registrations.filter(
    (r) => r.camp_id === campId && ACTIVE_REG_STATUSES.includes(r.status)
  ).length;
  if (booked >= camp.capacity) {
    return { ok: false, error: 'This camp has reached full capacity.' };
  }

  const regId = db.nextIds.registrations++;
  const year = camp.camp_date.slice(0, 4) || String(new Date().getFullYear());
  const tokenCode = `HC${year}-${100 + regId}`;

  const reg: RegistrationRecord = {
    id: regId,
    user_id: user.id,
    camp_id: campId,
    token_code: tokenCode,
    registration_date: todayISO(),
    status: 'registered',
  };
  db.registrations.push(reg);
  saveDb(db);

  return {
    ok: true,
    alreadyRegistered: false,
    registration: {
      id: reg.id,
      token_code: reg.token_code,
      status: reg.status,
      camp_id: campId,
    },
  };
}

export function getTokenById(regId: number, user: SessionUser): { ok: boolean; error?: string; token?: TokenView } {
  const db = loadDb();
  const reg = db.registrations.find((r) => r.id === regId);
  if (!reg) return { ok: false, error: 'Registration token not found.' };

  if (user.role === 'patient' && reg.user_id !== user.id) {
    return { ok: false, error: 'You do not have permission to view this token.' };
  }

  const patient = db.users.find((u) => u.id === reg.user_id);
  const camp = db.camps.find((c) => c.id === reg.camp_id);
  if (!patient || !camp) return { ok: false, error: 'Associated camp or patient record is missing.' };

  return {
    ok: true,
    token: {
      id: reg.id,
      token_code: reg.token_code,
      status: reg.status,
      patient_name: patient.name,
      patient_email: patient.email,
      camp_id: camp.id,
      camp_name: camp.camp_name,
      camp_type: camp.camp_type,
      camp_date: camp.camp_date,
      start_time: camp.start_time,
      end_time: camp.end_time,
      location: camp.location,
    },
  };
}

export function getPatientDashboard(userId: number): {
  registrations: RegistrationView[];
  medicalHistory: MedicalRecordView[];
  feedbackMap: Record<string, { rating: number; comments: string }>;
} {
  const db = loadDb();
  const registrations: RegistrationView[] = db.registrations
    .filter((r) => r.user_id === userId)
    .map((r) => {
      const camp = db.camps.find((c) => c.id === r.camp_id);
      return {
        id: r.id,
        camp_id: r.camp_id,
        camp_name: camp?.camp_name || 'Health Camp',
        camp_type: camp?.camp_type || 'General',
        camp_date: camp?.camp_date || '',
        start_time: camp?.start_time || '',
        end_time: camp?.end_time || '',
        location: camp?.location || '',
        token_code: r.token_code,
        status: r.status,
      };
    })
    .sort((a, b) => b.camp_date.localeCompare(a.camp_date) || b.id - a.id);

  const medicalHistory: MedicalRecordView[] = db.medical_records
    .filter((m) => m.patient_id === userId)
    .map((m) => {
      const camp = db.camps.find((c) => c.id === m.camp_id);
      const doc = m.doctor_id ? db.users.find((u) => u.id === m.doctor_id) : null;
      return {
        id: m.id,
        camp_id: m.camp_id,
        camp_name: camp?.camp_name || 'Health Camp',
        doctor_name: doc?.name || 'Camp Doctor',
        symptoms: m.symptoms,
        diagnosis: m.diagnosis,
        prescription: m.prescription,
        notes: m.notes,
        record_date: m.record_date,
      };
    })
    .sort((a, b) => b.record_date.localeCompare(a.record_date) || b.id - a.id);

  const feedbackMap: Record<string, { rating: number; comments: string }> = {};
  db.feedback
    .filter((f) => f.user_id === userId)
    .forEach((f) => {
      feedbackMap[String(f.camp_id)] = { rating: f.rating, comments: f.comments };
    });

  return { registrations, medicalHistory, feedbackMap };
}

export function submitFeedback(
  userId: number,
  campId: number,
  rating: number,
  comments: string
): { ok: boolean; error?: string; message?: string } {
  if (rating < 1 || rating > 5) {
    return { ok: false, error: 'Please select a rating between 1 and 5 stars.' };
  }
  const db = loadDb();
  const reg = db.registrations.find((r) => r.user_id === userId && r.camp_id === campId);
  if (!reg || reg.status !== 'completed') {
    return { ok: false, error: 'You can only rate camps with a completed consultation.' };
  }

  const existing = db.feedback.find((f) => f.user_id === userId && f.camp_id === campId);
  if (existing) {
    existing.rating = rating;
    existing.comments = comments.trim();
    existing.feedback_date = todayISO();
  } else {
    const fb: FeedbackRecord = {
      id: db.nextIds.feedback++,
      user_id: userId,
      camp_id: campId,
      rating,
      comments: comments.trim(),
      feedback_date: todayISO(),
    };
    db.feedback.push(fb);
  }
  saveDb(db);
  return { ok: true, message: 'Thank you for sharing your feedback.' };
}

export function getApprovedDoctors(): Array<{ id: number; name: string; email: string }> {
  const db = loadDb();
  return db.users
    .filter((u) => u.role === 'doctor' && u.status === 'approved' && !u.is_blocked)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((u) => ({ id: u.id, name: u.name, email: u.email }));
}

export function getOrganizerDashboard(orgId: number): {
  camps: CampView[];
  doctors: Array<{ id: number; name: string; email: string }>;
} {
  const db = loadDb();
  const camps = db.camps
    .filter((c) => c.organizer_id === orgId)
    .sort((a, b) => a.camp_date.localeCompare(b.camp_date) || b.id - a.id)
    .map((c) => serializeCamp(db, c));
  return { camps, doctors: getApprovedDoctors() };
}

export function createOrganizerCamp(
  orgId: number,
  input: CampFormInput
): { ok: boolean; error?: string; campId?: number } {
  const camp_name = input.camp_name.trim();
  const location = input.location.trim();
  const camp_date = input.camp_date.trim();
  const capacity = Math.floor(Number(input.capacity));

  if (!camp_name || !location || !camp_date || !Number.isFinite(capacity) || capacity < 1) {
    return { ok: false, error: 'Camp name, location, date, and positive capacity are required.' };
  }

  const db = loadDb();
  const id = db.nextIds.camps++;
  const camp: CampRecord = {
    id,
    camp_name,
    camp_type: input.camp_type || 'General',
    description: input.description.trim() || `${input.camp_type || 'General'} health camp at ${location}.`,
    location,
    camp_date,
    start_time: input.start_time || '09:00',
    end_time: input.end_time || '16:00',
    capacity,
    status: 'approved',
    organizer_id: orgId,
    created_at: todayISO(),
  };
  db.camps.push(camp);

  const uniqueDocs = Array.from(new Set(input.doctor_ids));
  for (const docId of uniqueDocs) {
    db.doctor_assignments.push({
      id: db.nextIds.doctor_assignments++,
      doctor_id: docId,
      camp_id: id,
      assigned_date: todayISO(),
    });
  }
  saveDb(db);
  return { ok: true, campId: id };
}

export function updateOrganizerCamp(
  orgId: number,
  campId: number,
  input: CampFormInput
): { ok: boolean; error?: string } {
  const camp_name = input.camp_name.trim();
  const location = input.location.trim();
  const camp_date = input.camp_date.trim();
  const capacity = Math.floor(Number(input.capacity));

  if (!camp_name || !location || !camp_date || !Number.isFinite(capacity) || capacity < 1) {
    return { ok: false, error: 'Camp name, location, date, and positive capacity are required.' };
  }

  const db = loadDb();
  const camp = db.camps.find((c) => c.id === campId && c.organizer_id === orgId);
  if (!camp) {
    return { ok: false, error: 'Camp not found.' };
  }

  const booked = db.registrations.filter(
    (r) => r.camp_id === campId && ACTIVE_REG_STATUSES.includes(r.status)
  ).length;
  if (capacity < booked) {
    return { ok: false, error: `Capacity cannot be less than ${booked} already registered.` };
  }

  camp.camp_name = camp_name;
  camp.camp_type = input.camp_type || 'General';
  camp.description = input.description.trim() || `${camp.camp_type} health camp at ${location}.`;
  camp.location = location;
  camp.camp_date = camp_date;
  camp.start_time = input.start_time || camp.start_time;
  camp.end_time = input.end_time || camp.end_time;
  camp.capacity = capacity;

  db.doctor_assignments = db.doctor_assignments.filter((da) => da.camp_id !== campId);
  const uniqueDocs = Array.from(new Set(input.doctor_ids));
  for (const docId of uniqueDocs) {
    db.doctor_assignments.push({
      id: db.nextIds.doctor_assignments++,
      doctor_id: docId,
      camp_id: campId,
      assigned_date: todayISO(),
    });
  }

  saveDb(db);
  return { ok: true };
}

export function deleteOrganizerCamp(orgId: number, campId: number): { ok: boolean; error?: string } {
  const db = loadDb();
  const camp = db.camps.find((c) => c.id === campId && c.organizer_id === orgId);
  if (!camp) return { ok: false, error: 'Camp not found.' };

  db.medical_records = db.medical_records.filter((m) => m.camp_id !== campId);
  db.feedback = db.feedback.filter((f) => f.camp_id !== campId);
  db.doctor_assignments = db.doctor_assignments.filter((da) => da.camp_id !== campId);
  db.registrations = db.registrations.filter((r) => r.camp_id !== campId);
  db.camps = db.camps.filter((c) => c.id !== campId);
  saveDb(db);
  return { ok: true };
}

export function getDoctorDashboard(doctorId: number): {
  assignedCamps: CampView[];
  queue: DoctorQueueItem[];
  records: MedicalRecordView[];
} {
  const db = loadDb();
  const campIds = db.doctor_assignments
    .filter((da) => da.doctor_id === doctorId)
    .map((da) => da.camp_id);

  const assignedCamps = db.camps
    .filter((c) => campIds.includes(c.id) && (c.status === 'approved' || c.status === 'completed'))
    .sort((a, b) => a.camp_date.localeCompare(b.camp_date))
    .map((c) => serializeCamp(db, c));

  const validCampIds = new Set(assignedCamps.map((c) => c.id));
  const queue: DoctorQueueItem[] = db.registrations
    .filter(
      (r) =>
        validCampIds.has(r.camp_id) &&
        ['registered', 'approved', 'pending'].includes(r.status)
    )
    .sort((a, b) => a.id - b.id)
    .map((r) => {
      const patient = db.users.find((u) => u.id === r.user_id);
      const camp = db.camps.find((c) => c.id === r.camp_id);
      return {
        registration_id: r.id,
        token_code: r.token_code,
        camp_id: r.camp_id,
        patient_id: r.user_id,
        patient_name: patient?.name || 'Patient',
        camp_name: camp?.camp_name || 'Camp',
      };
    });

  const records: MedicalRecordView[] = db.medical_records
    .filter((m) => m.doctor_id === doctorId)
    .sort((a, b) => b.record_date.localeCompare(a.record_date) || b.id - a.id)
    .map((m) => {
      const patient = db.users.find((u) => u.id === m.patient_id);
      const camp = db.camps.find((c) => c.id === m.camp_id);
      const reg = m.registration_id
        ? db.registrations.find((r) => r.id === m.registration_id)
        : null;
      return {
        id: m.id,
        camp_id: m.camp_id,
        camp_name: camp?.camp_name || 'Camp',
        doctor_name: db.users.find((u) => u.id === doctorId)?.name || 'Doctor',
        patient_name: patient?.name || 'Patient',
        token_code: reg?.token_code || `REC-${m.id}`,
        symptoms: m.symptoms,
        diagnosis: m.diagnosis,
        prescription: m.prescription,
        notes: m.notes,
        record_date: m.record_date,
      };
    });

  return { assignedCamps, queue, records };
}

export function saveConsultation(
  doctorId: number,
  input: {
    registration_id: number;
    symptoms: string;
    diagnosis: string;
    prescription: string;
    notes: string;
  }
): { ok: boolean; error?: string; message?: string } {
  const symptoms = input.symptoms.trim();
  const diagnosis = input.diagnosis.trim();
  const prescription = input.prescription.trim();
  if (!symptoms || !diagnosis || !prescription) {
    return { ok: false, error: 'Symptoms, diagnosis, and prescription are required.' };
  }

  const db = loadDb();
  const reg = db.registrations.find((r) => r.id === input.registration_id);
  if (!reg) return { ok: false, error: 'Patient token not found.' };

  const isAssigned = db.doctor_assignments.some(
    (da) => da.doctor_id === doctorId && da.camp_id === reg.camp_id
  );
  if (!isAssigned) {
    return { ok: false, error: 'You are not assigned to this camp.' };
  }

  if (reg.status === 'completed') {
    return { ok: false, error: 'Consultation has already been recorded for this token.' };
  }

  db.medical_records.push({
    id: db.nextIds.medical_records++,
    patient_id: reg.user_id,
    camp_id: reg.camp_id,
    doctor_id: doctorId,
    registration_id: reg.id,
    symptoms,
    diagnosis,
    prescription,
    notes: input.notes.trim(),
    record_date: todayISO(),
  });
  reg.status = 'completed';
  saveDb(db);

  return { ok: true, message: `Consultation saved for token ${reg.token_code}.` };
}

export function getAdminDashboard(): {
  stats: {
    total_users: number;
    total_camps: number;
    total_registrations: number;
    pending_organizers: number;
  };
  users: PublicUser[];
  pendingOrganizers: PublicUser[];
  camps: CampView[];
  doctors: Array<{ id: number; name: string; email: string }>;
  analytics: {
    usersByRole: Array<{ label: string; value: number }>;
    registrationsByCamp: Array<{ label: string; value: number }>;
  };
} {
  const db = loadDb();
  const users: PublicUser[] = db.users
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      blocked: u.is_blocked,
      created_at: u.created_at,
    }));

  const camps = db.camps
    .slice()
    .sort((a, b) => a.camp_date.localeCompare(b.camp_date) || a.id - b.id)
    .map((c) => serializeCamp(db, c));

  const pendingOrganizers = users.filter((u) => u.role === 'organizer' && u.status === 'pending');
  const doctors = getApprovedDoctors();

  const usersByRole = (['patient', 'organizer', 'doctor'] as const).map((role) => ({
    label: role.charAt(0).toUpperCase() + role.slice(1),
    value: users.filter((u) => u.role === role).length,
  }));

  const registrationsByCamp = camps.map((c) => ({
    label: c.camp_name,
    value: c.booked,
  }));

  return {
    stats: {
      total_users: users.length,
      total_camps: camps.length,
      total_registrations: db.registrations.length,
      pending_organizers: pendingOrganizers.length,
    },
    users,
    pendingOrganizers,
    camps,
    doctors,
    analytics: {
      usersByRole,
      registrationsByCamp,
    },
  };
}

export function adminToggleBlockUser(adminId: number, userId: number): { ok: boolean; error?: string; blocked?: boolean } {
  if (adminId === userId) {
    return { ok: false, error: 'You cannot block your own admin account.' };
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: 'User not found.' };
  user.is_blocked = !user.is_blocked;
  saveDb(db);
  return { ok: true, blocked: user.is_blocked };
}

export function adminSetOrganizerApproval(
  userId: number,
  status: 'approved' | 'rejected'
): { ok: boolean; error?: string } {
  const db = loadDb();
  const user = db.users.find((u) => u.id === userId && u.role === 'organizer');
  if (!user) return { ok: false, error: 'Organizer not found.' };
  user.status = status;
  saveDb(db);
  return { ok: true };
}

export function adminDeleteUser(adminId: number, userId: number): { ok: boolean; error?: string } {
  if (adminId === userId) {
    return { ok: false, error: 'You cannot delete your own admin account.' };
  }
  const db = loadDb();
  if (!db.users.some((u) => u.id === userId)) return { ok: false, error: 'User not found.' };

  db.feedback = db.feedback.filter((f) => f.user_id !== userId);
  db.medical_records = db.medical_records
    .filter((m) => m.patient_id !== userId)
    .map((m) => (m.doctor_id === userId ? { ...m, doctor_id: null } : m));
  db.doctor_assignments = db.doctor_assignments.filter((da) => da.doctor_id !== userId);
  db.registrations = db.registrations.filter((r) => r.user_id !== userId);
  db.camps = db.camps.map((c) => (c.organizer_id === userId ? { ...c, organizer_id: null } : c));
  db.users = db.users.filter((u) => u.id !== userId);
  saveDb(db);
  return { ok: true };
}

export function adminSetCampStatus(campId: number, status: CampStatus): { ok: boolean; error?: string } {
  const db = loadDb();
  const camp = db.camps.find((c) => c.id === campId);
  if (!camp) return { ok: false, error: 'Camp not found.' };
  camp.status = status;
  saveDb(db);
  return { ok: true };
}

export function adminAssignDoctors(campId: number, doctorIds: number[]): { ok: boolean; error?: string } {
  const db = loadDb();
  if (!db.camps.some((c) => c.id === campId)) return { ok: false, error: 'Camp not found.' };
  db.doctor_assignments = db.doctor_assignments.filter((da) => da.camp_id !== campId);
  for (const docId of Array.from(new Set(doctorIds))) {
    db.doctor_assignments.push({
      id: db.nextIds.doctor_assignments++,
      doctor_id: docId,
      camp_id: campId,
      assigned_date: todayISO(),
    });
  }
  saveDb(db);
  return { ok: true };
}

export function exportDatabaseJson(): string {
  return JSON.stringify(loadDb(), null, 2);
}

export async function resetDemoDatabase(): Promise<void> {
  const seeded = buildSeedStateSync();
  for (const user of seeded.users) {
    if (DEMO_PASSWORDS[user.email]) {
      user.passwordHash = await hashPassword(user.passwordSalt, DEMO_PASSWORDS[user.email]);
    }
  }
  saveDb(seeded);
}
