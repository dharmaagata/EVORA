export type UserRole =
  | 'event_leader'
  | 'admin'
  | 'division_coordinator'
  | 'treasurer'
  | 'member';

export type MembershipStatus = 'accepted_unassigned' | 'active';

export type FineGrainedPermission =
  | 'manage_tasks'
  | 'manage_rundown'
  | 'manage_budget'
  | 'view_budget'
  | 'manage_shifts'
  | 'review_urgent'
  | 'publish_announcements'
  | 'manage_divisions'
  | 'manage_members'
  | 'toggle_day_mode';

export interface AuthAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  studentId: string;
  passwordSalt?: string;
  passwordHash?: string;
  isDemoAccount?: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: UserRole;
  membershipStatus: MembershipStatus;
  permissions: FineGrainedPermission[];
  roleTitle: string;
  divisionId: string;
  phone: string;
  studentId: string;
  joinedAt?: string;
  isDemoAccount?: boolean;
}

export interface InvitationLink {
  id: string;
  token: string;
  label: string;
  defaultRole: UserRole;
  defaultDivisionId: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  revokedAt?: string;
}

export type JoinRequestStatus = 'Menunggu Persetujuan' | 'Disetujui' | 'Ditolak';

export interface JoinRequest {
  id: string;
  invitationId: string;
  roomId?: string;
  applicantUserId: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  studentId: string;
  preferredDivisionId: string;
  note: string;
  status: JoinRequestStatus;
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  assignedRole?: UserRole;
  assignedDivisionId?: string;
  assignedMembershipStatus?: MembershipStatus;
  rejectionReason?: string;
}

export interface Division {
  id: string;
  name: string;
  description: string;
  coordinatorId: string;
  color: string;
  iconName: string;
}

export type TaskPriority = 'Rendah' | 'Sedang' | 'Tinggi' | 'Mendesak';
export type TaskStatus = 'To Do' | 'In Progress' | 'Done' | 'Blocked';

export interface TaskChecklistItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  divisionId: string;
  picId: string;
  supportingMemberIds: string[];
  priority: TaskPriority;
  startDate: string;
  deadline: string; // YYYY-MM-DD
  status: TaskStatus;
  relatedRundownId?: string;
  dependencies: string[];
  checklist: TaskChecklistItem[];
  notes: string[];
  createdAt: string;
  updatedAt: string;
}

export type RundownStatus = 'Akan Datang' | 'Sedang Berlangsung' | 'Selesai' | 'Terlambat' | 'Ditunda';

export interface RundownChecklistItem {
  id: string;
  title: string;
  completed: boolean;
  picId?: string;
}

export interface RundownHistoryEntry {
  id: string;
  timestamp: string;
  userName: string;
  changeDescription: string;
  oldTime?: string;
  newTime?: string;
}

export interface RundownItem {
  id: string;
  order: number;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  title: string;
  description: string;
  operationalNotes: string;
  location: string;
  picId: string;
  divisionId: string;
  techRequirements: string;
  prepChecklist: RundownChecklistItem[];
  linkedTaskIds: string[];
  status: RundownStatus;
  history: RundownHistoryEntry[];
}

export type AlertSeverity = 'Rendah' | 'Sedang' | 'Tinggi' | 'Kritis';
export type AlertStatus = 'Baru' | 'Ditinjau' | 'Ditindaklanjuti' | 'Selesai';

export interface ImpactAlert {
  id: string;
  rundownId: string;
  rundownTitle: string;
  taskId: string;
  taskTitle: string;
  divisionId: string;
  picId: string;
  reason: string;
  oldTime: string;
  newTime: string;
  severity: AlertSeverity;
  status: AlertStatus;
  createdAt: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  followUpTaskId?: string;
  notes?: string;
}

export type OperationalUpdateCategory = 'Task' | 'Rundown' | 'Shift';

export interface OperationalUpdate {
  id: string;
  category: OperationalUpdateCategory;
  entityId: string;
  title: string;
  summary: string;
  actorId: string;
  actorName: string;
  timestamp: string;
}

export type BudgetType = 'income' | 'expense';

export type BudgetCategory =
  | 'Pemasukan / Sponsor'
  | 'Dana Kemahasiswaan / Kas'
  | 'Penjualan Tiket / Tenant'
  | 'Venue & Panggung'
  | 'Perlengkapan & Sound'
  | 'Konsumsi'
  | 'Pubdok & Media'
  | 'Hadiah & Plakat'
  | 'Logistik & Operasional'
  | 'Lainnya';

export type PaymentStatus = 'Rencana' | 'Menunggu Pembayaran' | 'Lunas';

export interface BudgetItem {
  id: string;
  type: BudgetType;
  category: BudgetCategory;
  name: string;
  description: string;
  amount: number;
  plannedAmount: number;
  actualAmount: number;
  date: string;
  divisionId: string;
  recordedBy: string;
  paymentStatus: PaymentStatus;
  notes: string;
}

export interface Shift {
  id: string;
  shiftNumber: string;
  name: string;
  divisionId: string;
  assignedMemberIds: string[];
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  coordinatorId: string;
  responsibilities: string[];
  status: 'Akan Datang' | 'Berjalan' | 'Selesai';
  replacementShiftId?: string;
}

export type HandoverStatus = 'Belum Dibuat' | 'Menunggu Penerimaan' | 'Diterima' | 'Perlu Tindak Lanjut';

export interface ShiftHandover {
  id: string;
  shiftId: string;
  divisionId: string;
  outgoingPicId: string;
  incomingPicId: string;
  timestamp: string;
  currentSituation: string;
  tasksCompleted: string[];
  tasksInProgress: string[];
  unresolvedIssues: string[];
  equipmentStatus: string;
  notesForNextShift: string;
  status: HandoverStatus;
  acknowledgedAt?: string;
}

export type IncidentCategory =
  | 'Keselamatan / Darurat'
  | 'Teknis'
  | 'Perlengkapan'
  | 'Acara'
  | 'Registrasi'
  | 'Konsumsi'
  | 'Peserta'
  | 'Keamanan'
  | 'Lainnya';

export type IncidentSeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type IncidentStatus = 'NEW' | 'IN PROGRESS' | 'RESOLVED';

export interface IncidentHistoryItem {
  timestamp: string;
  action: string;
  actor: string;
  status?: IncidentStatus;
}

export interface Incident {
  id: string;
  code: string;
  title: string;
  description: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  location: string; // Free text, no GPS
  reporterId: string;
  responderId?: string;
  timestamp: string;
  relatedRundownId?: string;
  relatedTaskId?: string;
  status: IncidentStatus;
  resolutionNotes?: string;
  history: IncidentHistoryItem[];
}

export type AnnouncementAudience = 'all' | 'leaders' | 'division';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  targetAudience: AnnouncementAudience;
  targetDivisionId: string | 'all';
  authorId: string;
  timestamp: string;
  priority: 'Normal' | 'Penting' | 'Mendesak';
  readByIds: string[];
  isArchived: boolean;
  archivedAt?: string;
  archivedBy?: string;
}

export interface OperationalChecklist {
  id: string;
  title: string;
  category: string;
  divisionId: string;
  picId: string;
  location: string;
  status: 'Belum Selesai' | 'Selesai';
  isCritical: boolean;
  notes?: string;
  completedAt?: string;
  completedBy?: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  category:
    | 'Rundown'
    | 'Task'
    | 'Incident'
    | 'Shift'
    | 'Handover'
    | 'Checklist'
    | 'Announcement'
    | 'Budget'
    | 'Membership'
    | 'System';
  action: string;
  details: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'alert' | 'task' | 'rundown' | 'incident' | 'announcement' | 'shift' | 'membership';
  linkTab?: string;
  linkId?: string;
  isRead: boolean;
}

export interface EventModulesConfig {
  shifts: boolean;
  budget: boolean;
  checklists: boolean;
  impactAlerts: boolean;
}

export interface EventInfo {
  id: string;
  name: string;
  tagline: string;
  eventDate: string | null; // Explicit YYYY-MM-DD
  startTime: string;
  endTime: string;
  venue: string;
  city: string;
  timezone: string;
  status: 'Persiapan' | 'Berlangsung' | 'Selesai';
  dayModeActive: boolean;
  opsPicId?: string;
  createdAt: string;
  updatedAt: string;
  modules: EventModulesConfig;
}

export interface EventRoomData {
  id: string;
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

export interface RoomSummary {
  id: string;
  name: string;
  eventDate: string | null;
  venue: string;
  status: EventInfo['status'];
  dayModeActive: boolean;
  role: UserRole;
  membershipStatus: MembershipStatus;
  memberCount: number;
}
