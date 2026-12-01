import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  ActivityLog,
  Announcement,
  AppNotification,
  AuthAccount,
  BudgetItem,
  Division,
  EventInfo,
  FineGrainedPermission,
  ImpactAlert,
  Incident,
  IncidentStatus,
  InvitationLink,
  JoinRequest,
  MembershipStatus,
  OperationalChecklist,
  OperationalUpdate,
  RoomSummary,
  RundownItem,
  RundownStatus,
  Shift,
  ShiftHandover,
  Task,
  TaskStatus,
  UserProfile,
  UserRole,
} from '../types';
import {
  canUserEditTask,
  checkUserPermission,
  hasFinePermission,
  PermissionCheckAction,
} from '../utils/permissions';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

export interface DemoAccountSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole | null;
  roleLabel: string;
  membershipStatus: MembershipStatus | 'prospective';
  roleTitle: string;
  divisionName: string;
}

export interface InvitePreviewPayload {
  invite: {
    id: string;
    token: string;
    label: string;
    isActive: boolean;
    defaultRole: UserRole;
    defaultDivisionId: string;
    defaultDivisionName: string;
  };
  room: {
    id: string;
    name: string;
    tagline: string;
    eventDate: string | null;
    venue: string;
    status: EventInfo['status'];
    organizerName?: string;
  };
  divisions: { id: string; name: string; description: string }[];
  callerStatus: {
    isMember: boolean;
    membershipStatus: MembershipStatus | null;
    role: UserRole | null;
    hasPendingRequest: boolean;
    requests: JoinRequest[];
  } | null;
}

export interface ShiftConflictItem {
  memberId: string;
  memberName: string;
  conflictingShiftId: string;
  conflictingShiftName: string;
  timeRange: string;
}

interface RoomStatePayload {
  limitedAccess: boolean;
  currentUser: UserProfile;
  eventInfo: EventInfo;
  users: UserProfile[];
  divisions: Division[];
  tasks: Task[];
  rundown: RundownItem[];
  impactAlerts: ImpactAlert[];
  operationalUpdates: OperationalUpdate[];
  budget: BudgetItem[];
  shifts: Shift[];
  handovers: ShiftHandover[];
  incidents: Incident[];
  announcements: Announcement[];
  checklists: OperationalChecklist[];
  activityLogs: ActivityLog[];
  notifications: AppNotification[];
  invitationLinks: InvitationLink[];
  joinRequests: JoinRequest[];
}

export type PermissionAction = PermissionCheckAction;

interface EventContextType {
  // Auth & Multi-Room
  authAccount: Omit<AuthAccount, 'passwordSalt' | 'passwordHash'> | null;
  demoAccounts: DemoAccountSummary[];
  rooms: RoomSummary[];
  activeRoomId: string | null;
  isLoadingRoom: boolean;
  limitedAccess: boolean;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    studentId?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  demoSignIn: (userId: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  switchRoom: (roomId: string) => Promise<void>;
  createRoom: (payload: {
    name: string;
    venue: string;
    eventDate: string | null;
    startTime: string;
    endTime: string;
    city: string;
    tagline?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  inspectInviteToken: (token: string) => Promise<{ ok: boolean; data?: InvitePreviewPayload; error?: string }>;
  submitJoinRequest: (
    token: string,
    payload: { preferredDivisionId: string; note: string; phone?: string; studentId?: string }
  ) => Promise<{ ok: boolean; error?: string }>;

  // Core Room Data
  eventInfo: EventInfo | null;
  users: UserProfile[];
  currentUser: UserProfile | null;
  divisions: Division[];
  tasks: Task[];
  rundown: RundownItem[];
  impactAlerts: ImpactAlert[];
  operationalUpdates: OperationalUpdate[];
  budget: BudgetItem[];
  shifts: Shift[];
  handovers: ShiftHandover[];
  incidents: Incident[];
  announcements: Announcement[];
  checklists: OperationalChecklist[];
  activityLogs: ActivityLog[];
  notifications: AppNotification[];
  invitationLinks: InvitationLink[];
  joinRequests: JoinRequest[];

  // UI state
  isDayMode: boolean;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedDivisionFilter: string;
  setSelectedDivisionFilter: (divId: string) => void;
  toasts: ToastMessage[];
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Permission Helpers
  canPerform: (action: PermissionAction, targetDivisionId?: string) => boolean;
  canEditTask: (task: Task) => boolean;
  hasFinePerm: (perm: FineGrainedPermission) => boolean;

  // Room Actions
  switchUser: (userId: string) => void;
  updateEventInfo: (updates: Partial<EventInfo>) => Promise<{ ok: boolean; error?: string }>;
  toggleDayMode: (active: boolean) => Promise<void>;
  resetDemoData: () => Promise<void>;

  // Membership & Room Links
  createInvitationLink: (payload: {
    label: string;
    defaultRole: UserRole;
    defaultDivisionId: string;
  }) => Promise<InvitationLink | null>;
  revokeInvitationLink: (linkId: string) => Promise<void>;
  approveJoinRequest: (
    requestId: string,
    options: {
      mode: 'accepted_unassigned' | 'active';
      role?: UserRole;
      divisionId?: string;
      roleTitle?: string;
      permissions?: FineGrainedPermission[];
    }
  ) => Promise<void>;
  rejectJoinRequest: (requestId: string, reason?: string) => Promise<void>;
  updateMemberAccess: (
    userId: string,
    updates: {
      role: UserRole;
      membershipStatus: MembershipStatus;
      divisionId: string;
      permissions: FineGrainedPermission[];
      roleTitle?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;

  // Tasks
  createTask: (
    task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<{ ok: boolean; error?: string }>;
  updateTask: (taskId: string, updates: Partial<Task>) => Promise<{ ok: boolean; error?: string }>;
  updateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  addTaskNote: (taskId: string, note: string) => Promise<void>;

  // Rundown
  createRundownItem: (
    item: Omit<RundownItem, 'id' | 'order' | 'history'>
  ) => Promise<{ ok: boolean; error?: string }>;
  updateRundownItem: (
    id: string,
    updates: Partial<RundownItem>,
    reason?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  updateRundownStatus: (id: string, status: RundownStatus) => Promise<void>;
  deleteRundownItem: (id: string) => Promise<void>;
  reorderRundownItem: (id: string, direction: 'up' | 'down') => Promise<void>;

  // Impact Alerts
  updateImpactAlertStatus: (alertId: string, status: ImpactAlert['status'], notes?: string) => Promise<void>;

  // Divisions
  createDivision: (div: Omit<Division, 'id'>) => Promise<{ ok: boolean; error?: string }>;
  updateDivision: (divId: string, updates: Partial<Division>) => Promise<void>;

  // Budget
  createBudgetItem: (item: Omit<BudgetItem, 'id'>) => Promise<{ ok: boolean; error?: string }>;
  updateBudgetItem: (id: string, updates: Partial<BudgetItem>) => Promise<{ ok: boolean; error?: string }>;
  deleteBudgetItem: (id: string) => Promise<void>;

  // Shifts & Handovers
  createShift: (
    shift: Omit<Shift, 'id'>,
    confirmOverlap?: boolean
  ) => Promise<{ ok: boolean; conflicts?: ShiftConflictItem[]; error?: string }>;
  updateShift: (
    shiftId: string,
    updates: Partial<Shift>,
    confirmOverlap?: boolean
  ) => Promise<{ ok: boolean; conflicts?: ShiftConflictItem[]; error?: string }>;
  createHandover: (handover: Omit<ShiftHandover, 'id' | 'timestamp' | 'status'>) => Promise<void>;
  acknowledgeHandover: (handoverId: string) => Promise<void>;

  // Urgent Reports (Incidents)
  createIncident: (
    inc: Omit<Incident, 'id' | 'code' | 'timestamp' | 'history' | 'status'>
  ) => Promise<{ ok: boolean; error?: string }>;
  updateIncidentStatus: (
    incId: string,
    status: IncidentStatus,
    notes?: string,
    responderId?: string
  ) => Promise<{ ok: boolean; error?: string }>;

  // Announcements
  createAnnouncement: (
    ann: Omit<Announcement, 'id' | 'timestamp' | 'readByIds' | 'isArchived'>
  ) => Promise<{ ok: boolean; error?: string }>;
  archiveAnnouncement: (annId: string, isArchived: boolean) => Promise<void>;
  markAnnouncementRead: (annId: string) => Promise<void>;

  // Checklists & Notifications
  createChecklist: (item: Omit<OperationalChecklist, 'id' | 'status'>) => Promise<void>;
  toggleChecklist: (chkId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const EventContext = createContext<EventContextType | undefined>(undefined);

export const EventProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // In-memory session token (never persisted in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authAccount, setAuthAccount] = useState<Omit<AuthAccount, 'passwordSalt' | 'passwordHash'> | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountSummary[]>([]);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [isLoadingRoom, setIsLoadingRoom] = useState(false);

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedDivisionFilter, setSelectedDivisionFilter] = useState<string>('all');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const apiFetch = useCallback(
    async <T = unknown>(
      url: string,
      options: RequestInit = {},
      tokenOverride?: string | null
    ): Promise<{ ok: boolean; status: number; data?: T; error?: string }> => {
      const tokenToUse = tokenOverride !== undefined ? tokenOverride : authToken;
      const headers = new Headers(options.headers || {});
      if (!headers.has('Content-Type') && options.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (tokenToUse) {
        headers.set('Authorization', `Bearer ${tokenToUse}`);
      }
      try {
        const res = await fetch(url, { ...options, headers });
        const json = (await res.json().catch(() => ({}))) as T & { error?: string };
        if (!res.ok) {
          return {
            ok: false,
            status: res.status,
            data: json,
            error: json.error || `Permintaan gagal (${res.status}).`,
          };
        }
        return { ok: true, status: res.status, data: json };
      } catch {
        return { ok: false, status: 0, error: 'Gagal terhubung ke server EVORA.' };
      }
    },
    [authToken]
  );

  // Fetch public demo account list for fast switching / evaluation
  useEffect(() => {
    fetch('/api/demo-accounts')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.accounts)) {
          setDemoAccounts(d.accounts);
        }
      })
      .catch(() => {});
  }, []);

  const loadRoomState = useCallback(
    async (roomId: string, tokenOverride?: string | null) => {
      setIsLoadingRoom(true);
      const res = await apiFetch<RoomStatePayload>(`/api/rooms/${roomId}/state`, {}, tokenOverride);
      setIsLoadingRoom(false);
      if (res.ok && res.data) {
        setRoomState(res.data);
        setActiveRoomId(roomId);
      } else {
        setRoomState(null);
      }
    },
    [apiFetch]
  );

  const applyAuthSession = useCallback(
    async (payload: {
      token: string;
      account: Omit<AuthAccount, 'passwordSalt' | 'passwordHash'>;
      rooms: RoomSummary[];
    }) => {
      setAuthToken(payload.token);
      setAuthAccount(payload.account);
      setRooms(payload.rooms);
      if (payload.rooms.length > 0) {
        const nextRoomId =
          activeRoomId && payload.rooms.some((r) => r.id === activeRoomId)
            ? activeRoomId
            : payload.rooms[0].id;
        await loadRoomState(nextRoomId, payload.token);
      } else {
        setActiveRoomId(null);
        setRoomState(null);
      }
    },
    [activeRoomId, loadRoomState]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{
        token: string;
        account: Omit<AuthAccount, 'passwordSalt' | 'passwordHash'>;
        rooms: RoomSummary[];
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }, null);

      if (!res.ok || !res.data) {
        return { ok: false, error: res.error || 'Gagal masuk.' };
      }
      await applyAuthSession(res.data);
      showToast({ title: `Selamat datang, ${res.data.account.name}`, type: 'success' });
      return { ok: true };
    },
    [apiFetch, applyAuthSession, showToast]
  );

  const signUp = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      studentId?: string;
    }) => {
      const res = await apiFetch<{
        token: string;
        account: Omit<AuthAccount, 'passwordSalt' | 'passwordHash'>;
        rooms: RoomSummary[];
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }, null);

      if (!res.ok || !res.data) {
        return { ok: false, error: res.error || 'Gagal mendaftar.' };
      }
      await applyAuthSession(res.data);
      showToast({ title: `Akun dibuat untuk ${res.data.account.name}`, type: 'success' });
      return { ok: true };
    },
    [apiFetch, applyAuthSession, showToast]
  );

  const demoSignIn = useCallback(
    async (userId: string) => {
      const res = await apiFetch<{
        token: string;
        account: Omit<AuthAccount, 'passwordSalt' | 'passwordHash'>;
        rooms: RoomSummary[];
      }>('/api/auth/demo-signin', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      }, null);

      if (!res.ok || !res.data) {
        return { ok: false, error: res.error || 'Gagal masuk akun demo.' };
      }
      await applyAuthSession(res.data);
      setActiveTab('dashboard');
      return { ok: true };
    },
    [apiFetch, applyAuthSession]
  );

  const signOut = useCallback(async () => {
    if (authToken) {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    }
    setAuthToken(null);
    setAuthAccount(null);
    setRooms([]);
    setActiveRoomId(null);
    setRoomState(null);
    setActiveTab('dashboard');
  }, [authToken, apiFetch]);

  const switchRoom = useCallback(
    async (roomId: string) => {
      await loadRoomState(roomId);
      setActiveTab('dashboard');
      setSelectedDivisionFilter('all');
    },
    [loadRoomState]
  );

  const createRoom = useCallback(
    async (payload: {
      name: string;
      venue: string;
      eventDate: string | null;
      startTime: string;
      endTime: string;
      city: string;
      tagline?: string;
    }) => {
      const res = await apiFetch<{ room: RoomSummary; rooms: RoomSummary[] }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok || !res.data) {
        showToast({ title: 'Gagal Membuat Event Room', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      setRooms(res.data.rooms);
      await loadRoomState(res.data.room.id);
      setActiveTab('dashboard');
      showToast({
        title: 'Event Room Baru Dibuat',
        description: `${res.data.room.name} siap dikonfigurasi.`,
        type: 'success',
      });
      return { ok: true };
    },
    [apiFetch, loadRoomState, showToast]
  );

  const inspectInviteToken = useCallback(
    async (token: string) => {
      const res = await apiFetch<InvitePreviewPayload>(`/api/invites/${encodeURIComponent(token)}`);
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error || 'Tautan tidak ditemukan.' };
      }
      return { ok: true, data: res.data };
    },
    [apiFetch]
  );

  const submitJoinRequest = useCallback(
    async (
      token: string,
      payload: { preferredDivisionId: string; note: string; phone?: string; studentId?: string }
    ) => {
      const res = await apiFetch(`/api/invites/${encodeURIComponent(token)}/join`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'Gagal mengirim permintaan.' };
      }
      showToast({
        title: 'Permintaan Bergabung Terkirim',
        description: 'Menunggu persetujuan Event Leader atau Admin berizin.',
        type: 'success',
      });
      return { ok: true };
    },
    [apiFetch, showToast]
  );

  const mutateRoom = useCallback(
    async (
      endpoint: string,
      method: 'POST' | 'PATCH' | 'DELETE',
      body?: unknown
    ): Promise<{ ok: boolean; status: number; data?: RoomStatePayload & { conflicts?: ShiftConflictItem[]; code?: string }; error?: string }> => {
      if (!activeRoomId) {
        return { ok: false, status: 400, error: 'Tidak ada Event Room aktif.' };
      }
      const res = await apiFetch<RoomStatePayload & { conflicts?: ShiftConflictItem[]; code?: string }>(
        `/api/rooms/${activeRoomId}${endpoint}`,
        {
          method,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        }
      );
      if (res.ok && res.data && 'eventInfo' in res.data) {
        setRoomState(res.data);
        // Keep room summary list updated
        setRooms((prev) =>
          prev.map((r) =>
            r.id === activeRoomId
              ? {
                  ...r,
                  name: res.data!.eventInfo.name,
                  eventDate: res.data!.eventInfo.eventDate,
                  venue: res.data!.eventInfo.venue,
                  status: res.data!.eventInfo.status,
                  dayModeActive: res.data!.eventInfo.dayModeActive,
                  role: res.data!.currentUser.role,
                  membershipStatus: res.data!.currentUser.membershipStatus,
                }
              : r
          )
        );
      }
      return res;
    },
    [activeRoomId, apiFetch]
  );

  // Permission helpers bound to currentUser
  const currentUser = roomState?.currentUser || null;

  const canPerform = useCallback(
    (action: PermissionAction, targetDivisionId?: string) => {
      if (!currentUser) return false;
      return checkUserPermission(currentUser, action, targetDivisionId);
    },
    [currentUser]
  );

  const canEditTask = useCallback(
    (task: Task) => {
      if (!currentUser) return false;
      return canUserEditTask(currentUser, task);
    },
    [currentUser]
  );

  const hasFinePerm = useCallback(
    (perm: FineGrainedPermission) => {
      if (!currentUser) return false;
      return hasFinePermission(currentUser, perm);
    },
    [currentUser]
  );

  const switchUser = useCallback(
    (userId: string) => {
      demoSignIn(userId).then((r) => {
        if (r.ok) {
          const found = demoAccounts.find((a) => a.id === userId);
          showToast({
            title: `Beralih ke ${found?.name || 'Pengguna'}`,
            description: found?.roleLabel || '',
            type: 'info',
          });
        } else if (r.error) {
          showToast({ title: 'Gagal Beralih Akun', description: r.error, type: 'error' });
        }
      });
    },
    [demoSignIn, demoAccounts, showToast]
  );

  const updateEventInfo = useCallback(
    async (updates: Partial<EventInfo>) => {
      const res = await mutateRoom('/event', 'PATCH', updates);
      if (!res.ok) {
        showToast({ title: 'Gagal Menyimpan Pengaturan', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Pengaturan Event Diperbarui', type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const toggleDayMode = useCallback(
    async (active: boolean) => {
      const res = await mutateRoom('/day-mode', 'POST', { active });
      if (!res.ok) {
        showToast({ title: 'Gagal Mengubah Mode', description: res.error, type: 'error' });
        return;
      }
      showToast({
        title: active ? 'Event Day Mode Aktif' : 'Kembali ke Mode Persiapan',
        type: active ? 'warning' : 'info',
      });
    },
    [mutateRoom, showToast]
  );

  const resetDemoData = useCallback(async () => {
    const res = await mutateRoom('/reset-demo', 'POST');
    if (!res.ok) {
      showToast({ title: 'Reset Gagal', description: res.error, type: 'error' });
      return;
    }
    showToast({ title: 'Data Demo Direset', type: 'info' });
  }, [mutateRoom, showToast]);

  const createInvitationLink = useCallback(
    async (payload: { label: string; defaultRole: UserRole; defaultDivisionId: string }) => {
      if (!activeRoomId) return null;
      const res = await apiFetch<{ state: RoomStatePayload; invite: InvitationLink }>(
        `/api/rooms/${activeRoomId}/invites`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      if (res.ok && res.data) {
        setRoomState(res.data.state);
        showToast({ title: 'Room Link Dibuat', description: payload.label, type: 'success' });
        return res.data.invite;
      }
      showToast({ title: 'Gagal Membuat Link', description: res.error, type: 'error' });
      return null;
    },
    [activeRoomId, apiFetch, showToast]
  );

  const revokeInvitationLink = useCallback(
    async (linkId: string) => {
      const res = await mutateRoom(`/invites/${linkId}/revoke`, 'POST');
      if (res.ok) {
        showToast({ title: 'Room Link Ditutup', type: 'info' });
      } else {
        showToast({ title: 'Gagal Menutup Link', description: res.error, type: 'error' });
      }
    },
    [mutateRoom, showToast]
  );

  const approveJoinRequest = useCallback(
    async (
      requestId: string,
      options: {
        mode: 'accepted_unassigned' | 'active';
        role?: UserRole;
        divisionId?: string;
        roleTitle?: string;
        permissions?: FineGrainedPermission[];
      }
    ) => {
      const res = await mutateRoom(`/join-requests/${requestId}/approve`, 'POST', options);
      if (res.ok) {
        showToast({
          title:
            options.mode === 'accepted_unassigned'
              ? 'Diterima (Accepted-Unassigned)'
              : 'Anggota Disetujui & Ditugaskan',
          type: 'success',
        });
      } else {
        showToast({ title: 'Gagal Menyetujui', description: res.error, type: 'error' });
      }
    },
    [mutateRoom, showToast]
  );

  const rejectJoinRequest = useCallback(
    async (requestId: string, reason?: string) => {
      const res = await mutateRoom(`/join-requests/${requestId}/reject`, 'POST', { reason });
      if (res.ok) {
        showToast({ title: 'Permintaan Ditolak', description: 'Riwayat tetap tersimpan.', type: 'info' });
      } else {
        showToast({ title: 'Gagal Menolak', description: res.error, type: 'error' });
      }
    },
    [mutateRoom, showToast]
  );

  const updateMemberAccess = useCallback(
    async (
      userId: string,
      updates: {
        role: UserRole;
        membershipStatus: MembershipStatus;
        divisionId: string;
        permissions: FineGrainedPermission[];
        roleTitle?: string;
      }
    ) => {
      const res = await mutateRoom(`/members/${userId}/access`, 'PATCH', updates);
      if (!res.ok) {
        showToast({ title: 'Gagal Memperbarui Akses', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Peran & Izin Anggota Diperbarui', type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const createTask = useCallback(
    async (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => {
      const res = await mutateRoom('/tasks', 'POST', task);
      if (!res.ok) {
        showToast({ title: 'Gagal Membuat Tugas', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Tugas Baru Ditambahkan', description: task.title, type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const updateTask = useCallback(
    async (taskId: string, updates: Partial<Task>) => {
      const res = await mutateRoom(`/tasks/${taskId}`, 'PATCH', updates);
      if (!res.ok) {
        showToast({ title: 'Gagal Memperbarui Tugas', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const updateTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus) => {
      const res = await mutateRoom(`/tasks/${taskId}`, 'PATCH', { status });
      if (res.ok) {
        showToast({ title: `Status Tugas -> ${status}`, type: 'success' });
      } else {
        showToast({ title: 'Gagal Mengubah Status', description: res.error, type: 'error' });
      }
    },
    [mutateRoom, showToast]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      const res = await mutateRoom(`/tasks/${taskId}`, 'DELETE');
      if (res.ok) {
        showToast({ title: 'Tugas Dihapus', type: 'info' });
      } else {
        showToast({ title: 'Gagal Menghapus Tugas', description: res.error, type: 'error' });
      }
    },
    [mutateRoom, showToast]
  );

  const addTaskNote = useCallback(
    async (taskId: string, note: string) => {
      const existing = roomState?.tasks.find((t) => t.id === taskId);
      if (!existing) return;
      await mutateRoom(`/tasks/${taskId}`, 'PATCH', {
        notes: [...existing.notes, `${currentUser?.name || 'Anggota'}: ${note}`],
      });
    },
    [roomState?.tasks, currentUser?.name, mutateRoom]
  );

  const createRundownItem = useCallback(
    async (item: Omit<RundownItem, 'id' | 'order' | 'history'>) => {
      const res = await mutateRoom('/rundown', 'POST', item);
      if (!res.ok) {
        showToast({ title: 'Gagal Menambah Sesi', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Sesi Rundown Ditambahkan', description: item.title, type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const updateRundownItem = useCallback(
    async (id: string, updates: Partial<RundownItem>, reason?: string) => {
      const res = await mutateRoom(`/rundown/${id}`, 'PATCH', { ...updates, changeReason: reason });
      if (!res.ok) {
        showToast({ title: 'Gagal Memperbarui Rundown', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Rundown Diperbarui', type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const updateRundownStatus = useCallback(
    async (id: string, status: RundownStatus) => {
      await updateRundownItem(id, { status }, `Status diubah ke ${status}`);
    },
    [updateRundownItem]
  );

  const deleteRundownItem = useCallback(
    async (id: string) => {
      const res = await mutateRoom(`/rundown/${id}`, 'DELETE');
      if (res.ok) {
        showToast({ title: 'Sesi Rundown Dihapus', type: 'info' });
      }
    },
    [mutateRoom, showToast]
  );

  const reorderRundownItem = useCallback(
    async (id: string, direction: 'up' | 'down') => {
      await mutateRoom('/rundown/reorder', 'POST', { itemId: id, direction });
    },
    [mutateRoom]
  );

  const updateImpactAlertStatus = useCallback(
    async (alertId: string, status: ImpactAlert['status'], notes?: string) => {
      await mutateRoom(`/impact-alerts/${alertId}`, 'PATCH', { status, notes });
      showToast({ title: `Dampak Jadwal -> ${status}`, type: 'info' });
    },
    [mutateRoom, showToast]
  );

  const createDivision = useCallback(
    async (div: Omit<Division, 'id'>) => {
      const res = await mutateRoom('/divisions', 'POST', div);
      if (!res.ok) {
        showToast({ title: 'Gagal Menambah Divisi', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Divisi Baru Ditambahkan', description: div.name, type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const updateDivision = useCallback(
    async (divId: string, updates: Partial<Division>) => {
      const res = await mutateRoom(`/divisions/${divId}`, 'PATCH', updates);
      if (res.ok) {
        showToast({ title: 'Divisi Diperbarui', type: 'success' });
      } else {
        showToast({ title: 'Gagal Memperbarui Divisi', description: res.error, type: 'error' });
      }
    },
    [mutateRoom, showToast]
  );

  const createBudgetItem = useCallback(
    async (item: Omit<BudgetItem, 'id'>) => {
      const res = await mutateRoom('/budget', 'POST', item);
      if (!res.ok) {
        showToast({ title: 'Gagal Menambah Anggaran', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({
        title: item.type === 'income' ? 'Pemasukan Dicatat' : 'Pengeluaran Dicatat',
        description: item.name,
        type: 'success',
      });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const updateBudgetItem = useCallback(
    async (id: string, updates: Partial<BudgetItem>) => {
      const res = await mutateRoom(`/budget/${id}`, 'PATCH', updates);
      if (!res.ok) {
        showToast({ title: 'Gagal Mengubah Anggaran', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Anggaran Diperbarui', type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const deleteBudgetItem = useCallback(
    async (id: string) => {
      const res = await mutateRoom(`/budget/${id}`, 'DELETE');
      if (res.ok) {
        showToast({ title: 'Item Anggaran Dihapus', type: 'info' });
      } else {
        showToast({ title: 'Gagal Menghapus Item', description: res.error, type: 'error' });
      }
    },
    [mutateRoom, showToast]
  );

  const createShift = useCallback(
    async (shift: Omit<Shift, 'id'>, confirmOverlap = false) => {
      const res = await mutateRoom('/shifts', 'POST', { ...shift, confirmOverlap });
      if (res.status === 409 && res.data?.code === 'SHIFT_OVERLAP') {
        return { ok: false, conflicts: res.data.conflicts || [], error: res.error };
      }
      if (!res.ok) {
        showToast({ title: 'Gagal Membuat Shift', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Shift Baru Ditambahkan', description: shift.name, type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const updateShift = useCallback(
    async (shiftId: string, updates: Partial<Shift>, confirmOverlap = false) => {
      const res = await mutateRoom(`/shifts/${shiftId}`, 'PATCH', { ...updates, confirmOverlap });
      if (res.status === 409 && res.data?.code === 'SHIFT_OVERLAP') {
        return { ok: false, conflicts: res.data.conflicts || [], error: res.error };
      }
      if (!res.ok) {
        showToast({ title: 'Gagal Memperbarui Shift', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Shift Diperbarui', type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const createHandover = useCallback(
    async (handover: Omit<ShiftHandover, 'id' | 'timestamp' | 'status'>) => {
      const res = await mutateRoom('/handovers', 'POST', handover);
      if (res.ok) {
        showToast({ title: 'Serah Terima Shift Dikirim', type: 'success' });
      }
    },
    [mutateRoom, showToast]
  );

  const acknowledgeHandover = useCallback(
    async (handoverId: string) => {
      const res = await mutateRoom(`/handovers/${handoverId}/acknowledge`, 'POST');
      if (res.ok) {
        showToast({ title: 'Serah Terima Dikonfirmasi', type: 'success' });
      }
    },
    [mutateRoom, showToast]
  );

  const createIncident = useCallback(
    async (inc: Omit<Incident, 'id' | 'code' | 'timestamp' | 'history' | 'status'>) => {
      const res = await mutateRoom('/incidents', 'POST', inc);
      if (!res.ok) {
        showToast({ title: 'Gagal Mengirim Laporan', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({
        title: 'Laporan Situasi Mendesak Terkirim',
        description: `${inc.title} berstatus NEW`,
        type: 'warning',
      });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const updateIncidentStatus = useCallback(
    async (incId: string, status: IncidentStatus, notes?: string, responderId?: string) => {
      const res = await mutateRoom(`/incidents/${incId}`, 'PATCH', {
        status,
        resolutionNotes: notes,
        responderId,
      });
      if (!res.ok) {
        showToast({ title: 'Gagal Memperbarui Laporan', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: `Status Laporan -> ${status}`, type: status === 'RESOLVED' ? 'success' : 'info' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const createAnnouncement = useCallback(
    async (ann: Omit<Announcement, 'id' | 'timestamp' | 'readByIds' | 'isArchived'>) => {
      const res = await mutateRoom('/announcements', 'POST', ann);
      if (!res.ok) {
        showToast({ title: 'Gagal Menerbitkan Pengumuman', description: res.error, type: 'error' });
        return { ok: false, error: res.error };
      }
      showToast({ title: 'Pengumuman Diterbitkan', description: ann.title, type: 'success' });
      return { ok: true };
    },
    [mutateRoom, showToast]
  );

  const archiveAnnouncement = useCallback(
    async (annId: string, isArchived: boolean) => {
      const res = await mutateRoom(`/announcements/${annId}/archive`, 'PATCH', { isArchived });
      if (res.ok) {
        showToast({
          title: isArchived ? 'Pengumuman Diarsipkan' : 'Pengumuman Dipulihkan',
          type: 'info',
        });
      } else {
        showToast({ title: 'Gagal Mengubah Arsip', description: res.error, type: 'error' });
      }
    },
    [mutateRoom, showToast]
  );

  const markAnnouncementRead = useCallback(
    async (annId: string) => {
      await mutateRoom(`/announcements/${annId}/read`, 'POST');
    },
    [mutateRoom]
  );

  const createChecklist = useCallback(
    async (item: Omit<OperationalChecklist, 'id' | 'status'>) => {
      const res = await mutateRoom('/checklists', 'POST', item);
      if (res.ok) {
        showToast({ title: 'Checklist Ditambahkan', type: 'success' });
      }
    },
    [mutateRoom, showToast]
  );

  const toggleChecklist = useCallback(
    async (chkId: string) => {
      await mutateRoom(`/checklists/${chkId}/toggle`, 'POST');
    },
    [mutateRoom]
  );

  const markAllNotificationsRead = useCallback(async () => {
    await mutateRoom('/notifications/read-all', 'POST');
  }, [mutateRoom]);

  return (
    <EventContext.Provider
      value={{
        authAccount,
        demoAccounts,
        rooms,
        activeRoomId,
        isLoadingRoom,
        limitedAccess: Boolean(roomState?.limitedAccess),
        signIn,
        signUp,
        demoSignIn,
        signOut,
        switchRoom,
        createRoom,
        inspectInviteToken,
        submitJoinRequest,

        eventInfo: roomState?.eventInfo || null,
        users: roomState?.users || [],
        currentUser,
        divisions: roomState?.divisions || [],
        tasks: roomState?.tasks || [],
        rundown: roomState?.rundown || [],
        impactAlerts: roomState?.impactAlerts || [],
        operationalUpdates: roomState?.operationalUpdates || [],
        budget: roomState?.budget || [],
        shifts: roomState?.shifts || [],
        handovers: roomState?.handovers || [],
        incidents: roomState?.incidents || [],
        announcements: roomState?.announcements || [],
        checklists: roomState?.checklists || [],
        activityLogs: roomState?.activityLogs || [],
        notifications: roomState?.notifications || [],
        invitationLinks: roomState?.invitationLinks || [],
        joinRequests: roomState?.joinRequests || [],

        isDayMode: Boolean(roomState?.eventInfo?.dayModeActive),
        activeTab,
        setActiveTab,
        selectedDivisionFilter,
        setSelectedDivisionFilter,
        toasts,
        showToast,
        dismissToast,

        canPerform,
        canEditTask,
        hasFinePerm,

        switchUser,
        updateEventInfo,
        toggleDayMode,
        resetDemoData,
        createInvitationLink,
        revokeInvitationLink,
        approveJoinRequest,
        rejectJoinRequest,
        updateMemberAccess,
        createTask,
        updateTask,
        updateTaskStatus,
        deleteTask,
        addTaskNote,
        createRundownItem,
        updateRundownItem,
        updateRundownStatus,
        deleteRundownItem,
        reorderRundownItem,
        updateImpactAlertStatus,
        createDivision,
        updateDivision,
        createBudgetItem,
        updateBudgetItem,
        deleteBudgetItem,
        createShift,
        updateShift,
        createHandover,
        acknowledgeHandover,
        createIncident,
        updateIncidentStatus,
        createAnnouncement,
        archiveAnnouncement,
        markAnnouncementRead,
        createChecklist,
        toggleChecklist,
        markAllNotificationsRead,
      }}
    >
      {children}
    </EventContext.Provider>
  );
};

export const useEvent = (): EventContextType => {
  const ctx = useContext(EventContext);
  if (!ctx) throw new Error('useEvent must be used within an EventProvider');
  return ctx;
};
