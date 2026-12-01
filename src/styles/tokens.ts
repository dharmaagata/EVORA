import type {
  IncidentSeverity,
  IncidentStatus,
  TaskPriority,
  TaskStatus,
  UserRole,
} from '../types';

/**
 * EVORA Design System Tokens (Bagian A1–A3)
 * Kontras WCAG terverifikasi:
 * - Mint #21C7A8 hanya untuk latar/ikon non-teks; teks positif memakai #0B7F6B di atas #FFFFFF atau #E6F8F4 (600 weight)
 * - Primary #6D5DFB untuk tombol utama & item aktif; #5B4AE8 untuk teks/link di atas putih atau #EFEDFF
 */
export const EVORA_TOKENS = {
  colors: {
    navy: '#111827',
    navyElevated: '#1F2937',
    primary: '#6D5DFB',
    primaryHover: '#5B4AE8',
    primaryText: '#5B4AE8',
    primaryTint: '#EFEDFF',
    mint: '#21C7A8',
    mintText: '#0B7F6B',
    mintTint: '#E6F8F4',
    danger: '#DC2626',
    dangerHover: '#B91C1C',
    dangerTint: '#FEF2F2',
    warningText: '#B45309',
    warningTint: '#FEF3C7',
    textBody: '#374151',
    textMuted: '#6B7280',
    bgPage: '#F7F8FC',
    surface: '#FFFFFF',
    border: '#E5E7EB',
    // Backward-compatible aliases
    purple: '#6D5DFB',
    purpleHover: '#5B4AE8',
    purpleTint: '#EFEDFF',
    mintDark: '#0B7F6B',
    canvas: '#F7F8FC',
    textPrimary: '#111827',
    textSecondary: '#374151',
    critical: '#DC2626',
    warningDark: '#B45309',
  },
  typography: {
    fontSans: '"Poppins", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    display: 'text-[32px] leading-[40px] font-semibold text-[#111827]',
    h1: 'text-[28px] leading-[36px] font-semibold text-[#111827]',
    h2: 'text-[20px] leading-[28px] font-semibold text-[#111827]',
    h3: 'text-[16px] leading-[24px] font-medium text-[#111827]',
    body: 'text-[14px] leading-[22px] font-normal text-[#374151]',
    caption: 'text-[12px] leading-[16px] font-normal text-[#6B7280]',
    stat: 'text-[32px] leading-[40px] font-bold tabular-nums text-[#111827]',
    // Legacy aliases
    pageTitle: 'text-[24px] sm:text-[28px] font-semibold leading-[32px] sm:leading-[36px] text-[#111827]',
    cardTitle: 'text-[20px] font-semibold leading-[28px] text-[#111827]',
  },
  radii: {
    card: '16px',
    control: '12px',
    pill: '9999px',
  },
  spacing: {
    cardPaddingMobile: '16px',
    cardPaddingDesktop: '24px',
    maxContentWidth: '1200px',
    touchMin: '44px',
  },
  shadows: {
    card: '0 1px 2px rgba(17, 24, 39, 0.06), 0 4px 16px rgba(17, 24, 39, 0.06)',
    cardHover: '0 4px 10px rgba(17, 24, 39, 0.08), 0 10px 24px rgba(17, 24, 39, 0.08)',
    popover: '0 4px 16px rgba(17, 24, 39, 0.12), 0 1px 3px rgba(17, 24, 39, 0.06)',
  },
  logoSrc: '/assets/aistudio/Gradient_Connectivity_Emblem_a37c8de6.png',
} as const;

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; bgClass: string; textClass: string; borderClass: string; dotClass: string }
> = {
  'To Do': {
    label: 'Belum Mulai',
    bgClass: 'bg-[#F7F8FC]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#E5E7EB]',
    dotClass: 'bg-[#6B7280]',
  },
  'In Progress': {
    label: 'Sedang Dikerjakan',
    bgClass: 'bg-[#EFEDFF]',
    textClass: 'text-[#5B4AE8]',
    borderClass: 'border-[#6D5DFB]/25',
    dotClass: 'bg-[#6D5DFB]',
  },
  Done: {
    label: 'Selesai',
    bgClass: 'bg-[#E6F8F4]',
    textClass: 'text-[#0B7F6B]',
    borderClass: 'border-[#21C7A8]/35',
    dotClass: 'bg-[#21C7A8]',
  },
  Blocked: {
    label: 'Terblokir',
    bgClass: 'bg-[#FEF2F2]',
    textClass: 'text-[#DC2626]',
    borderClass: 'border-[#DC2626]/25',
    dotClass: 'bg-[#DC2626]',
  },
};

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; bgClass: string; textClass: string; borderClass: string }
> = {
  Mendesak: {
    label: 'Mendesak',
    bgClass: 'bg-[#FEF2F2]',
    textClass: 'text-[#DC2626]',
    borderClass: 'border-[#DC2626]/25',
  },
  Tinggi: {
    label: 'Tinggi',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#B45309]',
    borderClass: 'border-[#B45309]/25',
  },
  Sedang: {
    label: 'Sedang',
    bgClass: 'bg-[#EFEDFF]',
    textClass: 'text-[#5B4AE8]',
    borderClass: 'border-[#6D5DFB]/25',
  },
  Rendah: {
    label: 'Rendah',
    bgClass: 'bg-[#F7F8FC]',
    textClass: 'text-[#6B7280]',
    borderClass: 'border-[#E5E7EB]',
  },
};

export const INCIDENT_SEVERITY_META: Record<
  IncidentSeverity,
  { label: string; bgClass: string; textClass: string; borderClass: string }
> = {
  Critical: {
    label: 'Kritis',
    bgClass: 'bg-[#FEF2F2]',
    textClass: 'text-[#DC2626]',
    borderClass: 'border-[#DC2626]/25',
  },
  High: {
    label: 'Tinggi',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#B45309]',
    borderClass: 'border-[#B45309]/30',
  },
  Medium: {
    label: 'Sedang',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#B45309]',
    borderClass: 'border-[#B45309]/20',
  },
  Low: {
    label: 'Rendah',
    bgClass: 'bg-[#F7F8FC]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#E5E7EB]',
  },
};

export const INCIDENT_STATUS_META: Record<
  IncidentStatus,
  { label: string; bgClass: string; textClass: string; borderClass: string }
> = {
  NEW: {
    label: 'Baru',
    bgClass: 'bg-[#DC2626]',
    textClass: 'text-white',
    borderClass: 'border-[#DC2626]',
  },
  'IN PROGRESS': {
    label: 'Diproses',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#B45309]',
    borderClass: 'border-[#B45309]/30',
  },
  RESOLVED: {
    label: 'Selesai',
    bgClass: 'bg-[#E6F8F4]',
    textClass: 'text-[#0B7F6B]',
    borderClass: 'border-[#21C7A8]/35',
  },
};

export const ROLE_STYLE_META: Record<
  UserRole,
  { badgeBg: string; badgeText: string; iconBg: string; iconText: string; borderClass: string }
> = {
  event_leader: {
    badgeBg: 'bg-[#6D5DFB]',
    badgeText: 'text-white',
    iconBg: 'bg-[#EFEDFF]',
    iconText: 'text-[#5B4AE8]',
    borderClass: 'border-[#6D5DFB]',
  },
  admin: {
    badgeBg: 'bg-[#EFEDFF]',
    badgeText: 'text-[#5B4AE8]',
    iconBg: 'bg-[#EFEDFF]',
    iconText: 'text-[#5B4AE8]',
    borderClass: 'border-[#6D5DFB]/25',
  },
  division_coordinator: {
    badgeBg: 'bg-[#E6F8F4]',
    badgeText: 'text-[#0B7F6B]',
    iconBg: 'bg-[#E6F8F4]',
    iconText: 'text-[#0B7F6B]',
    borderClass: 'border-[#21C7A8]/35',
  },
  treasurer: {
    badgeBg: 'bg-[#111827]',
    badgeText: 'text-white',
    iconBg: 'bg-[#E6F8F4]',
    iconText: 'text-[#0B7F6B]',
    borderClass: 'border-[#111827]',
  },
  member: {
    badgeBg: 'bg-[#F7F8FC]',
    badgeText: 'text-[#374151]',
    iconBg: 'bg-[#F7F8FC]',
    iconText: 'text-[#374151]',
    borderClass: 'border-[#E5E7EB]',
  },
};
