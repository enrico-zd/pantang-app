import { addDays, editableDates } from './engine';

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayLocal(): string {
  return toDateString(new Date());
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
  } catch {
    return 'Asia/Jakarta';
  }
}

/** Tanggal yang masih boleh di-check-in menurut jam perangkat. */
export function editableDatesNow(): string[] {
  return editableDates(todayLocal(), new Date().getHours());
}

export function yesterdayLocal(): string {
  return addDays(todayLocal(), -1);
}

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[dow]}, ${d} ${MONTHS[m - 1]} ${y}`;
}

export function relativeLabel(date: string): string {
  if (date === todayLocal()) return 'Hari ini';
  if (date === yesterdayLocal()) return 'Kemarin';
  return formatDate(date);
}

export const DAY_INITIALS = ['M', 'S', 'S', 'R', 'K', 'J', 'S'];
