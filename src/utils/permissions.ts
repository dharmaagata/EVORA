import type {
  FineGrainedPermission,
  MembershipStatus,
  Task,
  UserProfile,
  UserRole,
} from '../types/index.ts';

export const ALL_FINE_GRAINED_PERMISSIONS: {
  key: FineGrainedPermission;
  label: string;
  description: string;
}[] = [
  {
    key: 'manage_tasks',
    label: 'Kelola Tugas Lintas Divisi',
    description: 'Membuat, mengubah, dan menugaskan tugas di semua divisi.',
  },
  {
    key: 'manage_rundown',
    label: 'Kelola Rundown Acara',
    description: 'Menambah, mengubah waktu, mengurutkan, dan memperbarui status rundown.',
  },
  {
    key: 'view_budget',
    label: 'Lihat Anggaran & Saldo',
    description: 'Mengakses ringkasan pemasukan, pengeluaran, dan saldo event.',
  },
  {
    key: 'manage_budget',
    label: 'Kelola Transaksi Anggaran',
    description: 'Mencatat, mengubah, dan menghapus item pemasukan serta pengeluaran.',
  },
  {
    key: 'manage_shifts',
    label: 'Kelola Shift & Override Bentrok',
    description: 'Membuat jadwal shift dan menyetujui penyimpanan shift yang beririsan.',
  },
  {
    key: 'review_urgent',
    label: 'Tinjau & Tangani Urgent Report',
    description: 'Menugaskan responder serta mengubah status laporan ke IN PROGRESS / RESOLVED.',
  },
  {
    key: 'publish_announcements',
    label: 'Terbitkan & Arsipkan Pengumuman',
    description: 'Membuat pengumuman penting dan mengarsipkan pengumuman lama.',
  },
  {
    key: 'manage_divisions',
    label: 'Kelola Struktur Divisi',
    description: 'Menambah dan memperbarui data divisi serta koordinatornya.',
  },
  {
    key: 'manage_members',
    label: 'Kelola Anggota & Room Link',
    description: 'Membuat/menutup Room Link, menyetujui pendaftar, dan mengatur peran.',
  },
  {
    key: 'toggle_day_mode',
    label: 'Kontrol Event Day Mode & Audit',
    description: 'Mengaktifkan atau mengakhiri Event Day Mode dan meninjau Activity Log.',
  },
];

export const ROLE_DISPLAY_LABELS: Record<UserRole, string> = {
  event_leader: 'Event Leader',
  admin: 'Admin',
  division_coordinator: 'Division Coord.',
  treasurer: 'Treasurer',
  member: 'Member',
};

export const ROLE_INDONESIAN_LABELS: Record<UserRole, string> = {
  event_leader: 'Event Leader (Ketua Pelaksana)',
  admin: 'Admin Operasional',
  division_coordinator: 'Koordinator Divisi',
  treasurer: 'Bendahara (Treasurer)',
  member: 'Anggota (Member)',
};

export function getDefaultPermissionsForRole(role: UserRole): FineGrainedPermission[] {
  switch (role) {
    case 'event_leader':
      return ALL_FINE_GRAINED_PERMISSIONS.map((p) => p.key);
    case 'admin':
      return [
        'manage_tasks',
        'manage_rundown',
        'manage_shifts',
        'publish_announcements',
        'manage_divisions',
        'toggle_day_mode',
      ];
    case 'division_coordinator':
      return ['manage_shifts', 'publish_announcements'];
    case 'treasurer':
      return ['view_budget', 'manage_budget'];
    case 'member':
    default:
      return [];
  }
}

export function sanitizePermissionsForRole(
  role: UserRole,
  requested: FineGrainedPermission[]
): FineGrainedPermission[] {
  if (role === 'event_leader') {
    return ALL_FINE_GRAINED_PERMISSIONS.map((p) => p.key);
  }
  const unique = Array.from(new Set(requested));
  // Enforce Slide 5 Matrix: Division Coord. & Member never have Budget access; Treasurer is strictly Finance
  if (role === 'division_coordinator' || role === 'member') {
    return unique.filter((p) => p !== 'view_budget' && p !== 'manage_budget');
  }
  if (role === 'treasurer') {
    return ['view_budget', 'manage_budget'];
  }
  // If manage_budget is granted to Admin, ensure view_budget is also included
  if (unique.includes('manage_budget') && !unique.includes('view_budget')) {
    unique.push('view_budget');
  }
  return unique;
}

export type PermissionCheckAction =
  | 'manage_event'
  | 'manage_membership'
  | 'manage_divisions'
  | 'manage_rundown'
  | 'view_budget'
  | 'manage_budget'
  | 'toggle_day_mode'
  | 'publish_announcement'
  | 'create_task'
  | 'review_urgent'
  | 'report_urgent'
  | 'manage_shifts'
  | 'view_shifts'
  | 'view_activity_log';

export function isActiveMember(user?: Pick<UserProfile, 'membershipStatus'> | null): boolean {
  return Boolean(user && user.membershipStatus === 'active');
}

export function hasFinePermission(
  user: Pick<UserProfile, 'role' | 'membershipStatus' | 'permissions'>,
  perm: FineGrainedPermission
): boolean {
  if (user.membershipStatus !== 'active') return false;
  if (user.role === 'event_leader') return true;
  return Array.isArray(user.permissions) && user.permissions.includes(perm);
}

export function checkUserPermission(
  user: Pick<UserProfile, 'id' | 'role' | 'membershipStatus' | 'permissions' | 'divisionId'>,
  action: PermissionCheckAction,
  targetDivisionId?: string
): boolean {
  if (user.membershipStatus !== 'active') {
    return false;
  }

  if (user.role === 'event_leader') {
    return true;
  }

  switch (action) {
    case 'manage_event':
      return user.role === 'admin' && hasFinePermission(user, 'toggle_day_mode');
    case 'manage_membership':
      return hasFinePermission(user, 'manage_members');
    case 'manage_divisions':
      return user.role === 'admin' || hasFinePermission(user, 'manage_divisions');
    case 'manage_rundown':
      return user.role === 'admin' || hasFinePermission(user, 'manage_rundown');
    case 'view_budget':
      if (user.role === 'treasurer') return true;
      if (user.role === 'admin') {
        return hasFinePermission(user, 'view_budget') || hasFinePermission(user, 'manage_budget');
      }
      return false;
    case 'manage_budget':
      if (user.role === 'treasurer') return true;
      if (user.role === 'admin') {
        return hasFinePermission(user, 'manage_budget');
      }
      return false;
    case 'toggle_day_mode':
    case 'view_activity_log':
      return user.role === 'admin' || hasFinePermission(user, 'toggle_day_mode');
    case 'review_urgent':
      if (user.role === 'admin') return hasFinePermission(user, 'review_urgent');
      if (user.role === 'division_coordinator') {
        return hasFinePermission(user, 'review_urgent');
      }
      return hasFinePermission(user, 'review_urgent');
    case 'report_urgent':
      return true;
    case 'publish_announcement':
      if (user.role === 'admin') return true;
      if (hasFinePermission(user, 'publish_announcements')) {
        if (user.role === 'division_coordinator' && targetDivisionId && targetDivisionId !== 'all') {
          return targetDivisionId === user.divisionId;
        }
        return user.role === 'division_coordinator' || hasFinePermission(user, 'publish_announcements');
      }
      return false;
    case 'view_shifts':
      return user.role !== 'treasurer';
    case 'manage_shifts':
      if (user.role === 'treasurer') return false;
      if (user.role === 'admin') return true;
      if (user.role === 'division_coordinator') {
        return (!targetDivisionId || targetDivisionId === user.divisionId) && hasFinePermission(user, 'manage_shifts');
      }
      return hasFinePermission(user, 'manage_shifts');
    case 'create_task':
      if (user.role === 'admin' || hasFinePermission(user, 'manage_tasks')) return true;
      if (user.role === 'division_coordinator') {
        return !targetDivisionId || targetDivisionId === user.divisionId;
      }
      return false;
    default:
      return false;
  }
}

export function canUserEditTask(
  user: Pick<UserProfile, 'id' | 'role' | 'membershipStatus' | 'permissions' | 'divisionId'>,
  task: Pick<Task, 'divisionId' | 'picId' | 'supportingMemberIds'>
): boolean {
  if (user.membershipStatus !== 'active') return false;
  if (user.role === 'event_leader' || user.role === 'admin' || hasFinePermission(user, 'manage_tasks')) {
    return true;
  }
  if (user.role === 'division_coordinator' && task.divisionId === user.divisionId) {
    return true;
  }
  if (user.role === 'member') {
    return task.picId === user.id || task.supportingMemberIds.includes(user.id);
  }
  return false;
}

export function getMembershipStatusLabel(status: MembershipStatus): string {
  return status === 'accepted_unassigned'
    ? 'Accepted-Unassigned (Akses Terbatas)'
    : 'Aktif';
}
