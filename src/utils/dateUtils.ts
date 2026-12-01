export const DEFAULT_EVENT_TIMEZONE = 'Asia/Jakarta';

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/**
 * Formats an explicit YYYY-MM-DD date string directly without UTC Date conversion
 * so timezone offsets can never shift the official calendar date by +-1 day.
 */
export function formatOfficialEventDate(
  dateStr: string | null | undefined,
  includeWeekday = true
): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return 'Tanggal acara belum ditetapkan';
  }

  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
    return 'Tanggal tidak valid';
  }

  const monthName = MONTHS_ID[month - 1];

  if (!includeWeekday) {
    return `${day} ${monthName} ${year}`;
  }

  // Compute weekday deterministically using UTC noon to avoid DST/offset boundary shifts
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const weekdayName = DAYS_ID[utcNoon.getUTCDay()];
  return `${weekdayName}, ${day} ${monthName} ${year}`;
}

/**
 * Formats an ISO timestamp string strictly in the configured event timezone (default Asia/Jakarta).
 */
export function formatEventTimestamp(
  isoString: string | undefined | null,
  timezone: string = DEFAULT_EVENT_TIMEZONE,
  options: { includeDate?: boolean; includeTime?: boolean } = { includeDate: true, includeTime: true }
): string {
  if (!isoString) return '-';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return '-';

  const tz = timezone || DEFAULT_EVENT_TIMEZONE;
  const tzLabel =
    tz === 'Asia/Jakarta'
      ? 'WIB'
      : tz === 'Asia/Makassar'
      ? 'WITA'
      : tz === 'Asia/Jayapura'
      ? 'WIT'
      : tz;

  const parts: string[] = [];

  if (options.includeDate) {
    parts.push(
      new Intl.DateTimeFormat('id-ID', {
        timeZone: tz,
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(parsed)
    );
  }

  if (options.includeTime) {
    const timeFormatted = new Intl.DateTimeFormat('id-ID', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(parsed);
    parts.push(`${timeFormatted} ${tzLabel}`);
  }

  return parts.join(', ');
}

/**
 * Returns ONLY the live current time string in the event timezone for contextual display.
 * Never used to overwrite or default eventDate.
 */
export function getCurrentTimezoneTimeString(timezone: string = DEFAULT_EVENT_TIMEZONE): string {
  const tz = timezone || DEFAULT_EVENT_TIMEZONE;
  const tzLabel =
    tz === 'Asia/Jakarta'
      ? 'WIB'
      : tz === 'Asia/Makassar'
      ? 'WITA'
      : tz === 'Asia/Jayapura'
      ? 'WIT'
      : tz;

  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date());

  return `${formatted} ${tzLabel}`;
}

/**
 * Returns today's calendar date string formatted in the event timezone strictly for contextual reference.
 */
export function getContextualTodayFormatted(timezone: string = DEFAULT_EVENT_TIMEZONE): string {
  const tz = timezone || DEFAULT_EVENT_TIMEZONE;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: tz,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

/**
 * Converts HH:mm string to minutes since midnight for accurate schedule comparison.
 */
export function timeToMinutes(timeStr: string): number {
  if (!timeStr || !timeStr.includes(':')) return -1;
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

/**
 * Checks if two HH:mm time ranges overlap strictly (A.start < B.end && B.start < A.end).
 */
export function doTimeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = timeToMinutes(startA);
  const eA = timeToMinutes(endA);
  const sB = timeToMinutes(startB);
  const eB = timeToMinutes(endB);

  if (sA < 0 || eA < 0 || sB < 0 || eB < 0) return false;
  return sA < eB && sB < eA;
}

export function getTimezoneShortLabel(timezone: string = DEFAULT_EVENT_TIMEZONE): string {
  if (timezone === 'Asia/Jakarta') return 'WIB';
  if (timezone === 'Asia/Makassar') return 'WITA';
  if (timezone === 'Asia/Jayapura') return 'WIT';
  return timezone;
}
