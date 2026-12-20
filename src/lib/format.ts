export const HERO_IMAGE = '/src/assets/images/hero_healthcamp_1797745192800.jpg';

export const CAMP_IMAGES: Record<string, string> = {
  Eye: '/src/assets/images/camp_eye_1797745194679.jpg',
  Dental: '/src/assets/images/camp_dental_1797745195114.jpg',
  General: '/src/assets/images/camp_family_1797745194816.jpg',
  Pediatrics: '/src/assets/images/camp_family_1797745194816.jpg',
  Cardiology: '/src/assets/images/camp_family_1797745194816.jpg',
  "Women's Health": '/src/assets/images/camp_family_1797745194816.jpg',
};

export function getCampImage(campType: string): string {
  return CAMP_IMAGES[campType] || '/src/assets/images/camp_family_1797745194816.jpg';
}

export function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return 'TBD';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayTime(timeStr?: string): string {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatTimeRange(start?: string, end?: string): string {
  const s = formatDisplayTime(start);
  const e = formatDisplayTime(end);
  if (s && e) return `${s} – ${e}`;
  return s || e || 'Schedule TBD';
}

export function capitalize(val: string): string {
  if (!val) return '';
  return val.charAt(0).toUpperCase() + val.slice(1);
}

export function getStatusColorClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'approved':
    case 'completed':
      return 'text-[#15803D]';
    case 'registered':
      return 'text-[#0F766E]';
    case 'pending':
      return 'text-[#B45309]';
    case 'rejected':
    case 'cancelled':
    case 'blocked':
    case 'full':
      return 'text-[#B91C1C]';
    default:
      return 'text-[#52645F]';
  }
}

export const CAMP_TYPES = [
  'General',
  'Eye',
  'Dental',
  'Cardiology',
  'Pediatrics',
  "Women's Health",
];

export function dashboardPathForRole(role: string): string {
  switch (role) {
    case 'patient':
      return '/patient/dashboard';
    case 'organizer':
      return '/organizer/dashboard';
    case 'doctor':
      return '/doctor/dashboard';
    case 'admin':
      return '/admin/dashboard';
    default:
      return '/';
  }
}
