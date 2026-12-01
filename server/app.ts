import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import type {
  ActivityLog,
  Announcement,
  AppNotification,
  AuthAccount,
  BudgetItem,
  Division,
  EventInfo,
  EventRoomData,
  FineGrainedPermission,
  ImpactAlert,
  Incident,
  IncidentCategory,
  IncidentSeverity,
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
  TaskPriority,
  TaskStatus,
  UserProfile,
  UserRole,
} from '../src/types/index.ts';
import { initialRooms } from '../src/data/initialData.ts';
import {
  canUserEditTask,
  checkUserPermission,
  getDefaultPermissionsForRole,
  ROLE_DISPLAY_LABELS,
  sanitizePermissionsForRole,
} from '../src/utils/permissions.ts';
import { doTimeRangesOverlap, timeToMinutes } from '../src/utils/dateUtils.ts';
import {
  classifySupabaseError,
  createAccount,
  createSession,
  deepClone,
  deleteSession,
  ensureSeeded,
  findAccountByEmail,
  findAccountById,
  findRoomByInviteToken,
  getPrimaryRoom,
  getRoomById,
  getSession,
  getSessionSecret,
  getUserRooms,
  insertRoom,
  isSupabaseConfigured,
  listDemoAccounts,
  replaceRoom,
  saveRoom,
} from './store.ts';

interface AuthenticatedRequest extends Request {
  authAccount?: AuthAccount;
  authToken?: string;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const VALID_ROLES: UserRole[] = [
  'event_leader',
  'admin',
  'division_coordinator',
  'treasurer',
  'member',
];

const VALID_TASK_STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'Done', 'Blocked'];
const VALID_INCIDENT_STATUSES: IncidentStatus[] = ['NEW', 'IN PROGRESS', 'RESOLVED'];
const VALID_INCIDENT_SEVERITIES: IncidentSeverity[] = ['Low', 'Medium', 'High', 'Critical'];

function asyncRoute(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

async function createSessionToken(accountId: string): Promise<string> {
  const nonce = crypto.randomBytes(24).toString('hex');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${accountId}:${nonce}`)
    .digest('hex')
    .slice(0, 24);
  const token = `evr_${nonce}.${sig}`;
  await createSession(token, accountId, SESSION_TTL_MS);
  return token;
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string, salt?: string, expectedHash?: string): boolean {
  if (!salt || !expectedHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function sanitizePublicAccount(account: AuthAccount) {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    phone: account.phone,
    studentId: account.studentId,
    isDemoAccount: Boolean(account.isDemoAccount),
    createdAt: account.createdAt,
  };
}

async function getBearerAccount(req: Request): Promise<{ account: AuthAccount; token: string } | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const session = await getSession(token);
  if (!session) return null;
  const account = await findAccountById(session.accountId);
  if (!account) return null;
  return { account, token };
}

const requireAuth = asyncRoute(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const found = await getBearerAccount(req);
  if (!found) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk terlebih dahulu.' });
    return;
  }
  req.authAccount = found.account;
  req.authToken = found.token;
  next();
});

async function getRoomAndMember(
  roomId: string,
  accountId: string
): Promise<{ room: EventRoomData; member: UserProfile } | null> {
  const room = await getRoomById(roomId);
  if (!room) return null;
  const member = room.users.find((u) => u.id === accountId);
  if (!member) return null;
  return { room, member };
}

async function getUserRoomSummaries(accountId: string): Promise<RoomSummary[]> {
  const rooms = await getUserRooms(accountId);
  const list: RoomSummary[] = [];
  for (const room of rooms) {
    const member = room.users.find((u) => u.id === accountId);
    if (member) {
      list.push({
        id: room.id,
        name: room.eventInfo.name,
        eventDate: room.eventInfo.eventDate,
        venue: room.eventInfo.venue,
        status: room.eventInfo.status,
        dayModeActive: room.eventInfo.dayModeActive,
        role: member.role,
        membershipStatus: member.membershipStatus,
        memberCount: room.users.filter((u) => u.membershipStatus === 'active').length,
      });
    }
  }
  return list;
}

function addActivityLog(
  room: EventRoomData,
  actor: Pick<UserProfile, 'id' | 'name'>,
  category: ActivityLog['category'],
  action: string,
  details: string
): void {
  room.activityLogs.unshift({
    id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    category,
    action,
    details,
  });
}

function addOperationalUpdate(
  room: EventRoomData,
  actor: Pick<UserProfile, 'id' | 'name'>,
  category: OperationalUpdate['category'],
  entityId: string,
  title: string,
  summary: string
): void {
  room.operationalUpdates.unshift({
    id: `op-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    category,
    entityId,
    title,
    summary,
    actorId: actor.id,
    actorName: actor.name,
    timestamp: new Date().toISOString(),
  });
}

function addNotification(
  room: EventRoomData,
  title: string,
  message: string,
  type: AppNotification['type'],
  linkTab?: string,
  linkId?: string
): void {
  room.notifications.unshift({
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title,
    message,
    timestamp: new Date().toISOString(),
    type,
    linkTab,
    linkId,
    isRead: false,
  });
}

function buildFilteredRoomState(room: EventRoomData, member: UserProfile) {
  if (member.membershipStatus === 'accepted_unassigned') {
    return {
      limitedAccess: true,
      currentUser: member,
      eventInfo: {
        id: room.eventInfo.id,
        name: room.eventInfo.name,
        tagline: room.eventInfo.tagline,
        eventDate: room.eventInfo.eventDate,
        startTime: room.eventInfo.startTime,
        endTime: room.eventInfo.endTime,
        venue: room.eventInfo.venue,
        city: room.eventInfo.city,
        timezone: room.eventInfo.timezone,
        status: room.eventInfo.status,
        dayModeActive: room.eventInfo.dayModeActive,
        modules: room.eventInfo.modules,
        createdAt: room.eventInfo.createdAt,
        updatedAt: room.eventInfo.updatedAt,
      },
      divisions: room.divisions.map((d) => ({
        id: d.id,
        name: d.name,
        description: d.description,
        coordinatorId: '',
        color: d.color,
        iconName: d.iconName,
      })),
      users: [member],
      tasks: [],
      rundown: [],
      impactAlerts: [],
      operationalUpdates: [],
      budget: [],
      shifts: [],
      handovers: [],
      incidents: [],
      announcements: [],
      checklists: [],
      activityLogs: [],
      notifications: [],
      invitationLinks: [],
      joinRequests: [],
    };
  }

  const canViewBudget = checkUserPermission(member, 'view_budget');
  const canViewShifts = checkUserPermission(member, 'view_shifts');
  const canManageMembership = checkUserPermission(member, 'manage_membership');
  const canViewActivity = checkUserPermission(member, 'view_activity_log') || member.role === 'event_leader';

  return {
    limitedAccess: false,
    currentUser: member,
    eventInfo: room.eventInfo,
    users: room.users,
    divisions: room.divisions,
    tasks: room.tasks,
    rundown: [...room.rundown].sort((a, b) => a.order - b.order),
    impactAlerts: room.impactAlerts,
    operationalUpdates: room.operationalUpdates,
    budget: canViewBudget ? room.budget : [],
    shifts: canViewShifts ? room.shifts : [],
    handovers: canViewShifts ? room.handovers : [],
    incidents: room.incidents,
    announcements: room.announcements,
    checklists: room.checklists,
    activityLogs: canViewActivity ? room.activityLogs : room.activityLogs.slice(0, 15),
    notifications: room.notifications,
    invitationLinks: canManageMembership ? room.invitationLinks : [],
    joinRequests: canManageMembership ? room.joinRequests : [],
  };
}

function findShiftConflicts(
  room: EventRoomData,
  startTime: string,
  endTime: string,
  memberIds: string[],
  excludeShiftId?: string
) {
  const conflicts: {
    memberId: string;
    memberName: string;
    conflictingShiftId: string;
    conflictingShiftName: string;
    timeRange: string;
  }[] = [];

  for (const existing of room.shifts) {
    if (excludeShiftId && existing.id === excludeShiftId) continue;
    if (!doTimeRangesOverlap(startTime, endTime, existing.startTime, existing.endTime)) continue;
    for (const mId of memberIds) {
      if (existing.assignedMemberIds.includes(mId)) {
        const u = room.users.find((usr) => usr.id === mId);
        conflicts.push({
          memberId: mId,
          memberName: u ? u.name : mId,
          conflictingShiftId: existing.id,
          conflictingShiftName: existing.name,
          timeRange: `${existing.startTime}–${existing.endTime}`,
        });
      }
    }
  }
  return conflicts;
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get(
    '/api/health',
    asyncRoute(async (_req, res) => {
      if (!isSupabaseConfigured()) {
        res.json({ ok: true, storage: 'local', dbReady: true });
        return;
      }
      try {
        await ensureSeeded();
        res.json({ ok: true, storage: 'supabase', dbReady: true });
      } catch (err) {
        const diagnosed = classifySupabaseError(err);
        res.status(500).json({
          ok: false,
          storage: 'supabase',
          dbReady: false,
          code: diagnosed.code,
          error: diagnosed.message,
        });
      }
    })
  );

  // =========================================================================
  // PUBLIC DEMO ACCOUNTS & INVITE PREVIEW
  // =========================================================================
  app.get(
    '/api/demo-accounts',
    asyncRoute(async (_req, res) => {
      const [demoAccounts, primaryRoom] = await Promise.all([listDemoAccounts(), getPrimaryRoom()]);
      const list = demoAccounts.map((acc) => {
        const member = primaryRoom?.users.find((u) => u.id === acc.id);
        const division = primaryRoom?.divisions.find((d) => d.id === member?.divisionId);
        return {
          id: acc.id,
          name: acc.name,
          email: acc.email,
          role: member ? member.role : null,
          roleLabel: member ? ROLE_DISPLAY_LABELS[member.role] : 'Prospective Member',
          membershipStatus: member ? member.membershipStatus : 'prospective',
          roleTitle: member ? member.roleTitle : 'Calon Anggota (Sudah Terdaftar)',
          divisionName: division
            ? division.name
            : member?.membershipStatus === 'accepted_unassigned'
            ? 'Belum Ditetapkan'
            : '-',
        };
      });
      res.json({ accounts: list });
    })
  );

  // =========================================================================
  // F-01: AUTHENTICATION (Email/Password + Scrypt + Demo Sign-In)
  // =========================================================================
  app.post(
    '/api/auth/register',
    asyncRoute(async (req, res) => {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '-';
      const studentId = typeof req.body?.studentId === 'string' ? req.body.studentId.trim() : '-';

      if (name.length < 2 || !email.includes('@') || password.length < 6) {
        res.status(400).json({ error: 'Nama minimal 2 karakter, email valid, dan kata sandi minimal 6 karakter.' });
        return;
      }

      const existing = await findAccountByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk menggunakan akun Anda.' });
        return;
      }

      const { salt, hash } = hashPassword(password);
      const newAccount: AuthAccount = {
        id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name,
        email,
        phone: phone || '-',
        studentId: studentId || '-',
        passwordSalt: salt,
        passwordHash: hash,
        isDemoAccount: false,
        createdAt: new Date().toISOString(),
      };

      try {
        await createAccount(newAccount);
      } catch (err) {
        if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
          res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk menggunakan akun Anda.' });
          return;
        }
        throw err;
      }

      const token = await createSessionToken(newAccount.id);
      const rooms = await getUserRoomSummaries(newAccount.id);
      res.status(201).json({
        token,
        account: sanitizePublicAccount(newAccount),
        rooms,
      });
    })
  );

  app.post(
    '/api/auth/login',
    asyncRoute(async (req, res) => {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
        return;
      }

      const account = await findAccountByEmail(email);
      if (!account) {
        res.status(401).json({ error: 'Email atau kata sandi tidak cocok.' });
        return;
      }

      if (account.isDemoAccount && !account.passwordHash) {
        res.status(401).json({
          error: 'Akun demo ini menggunakan tombol Masuk Cepat Demo di bawah atau buat akun baru.',
        });
        return;
      }

      if (!verifyPassword(password, account.passwordSalt, account.passwordHash)) {
        res.status(401).json({ error: 'Email atau kata sandi tidak cocok.' });
        return;
      }

      const token = await createSessionToken(account.id);
      const rooms = await getUserRoomSummaries(account.id);
      res.json({
        token,
        account: sanitizePublicAccount(account),
        rooms,
      });
    })
  );

  app.post(
    '/api/auth/demo-signin',
    asyncRoute(async (req, res) => {
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      const account = userId ? await findAccountById(userId) : null;
      if (!account || account.isDemoAccount !== true) {
        res.status(404).json({ error: 'Akun demo tidak ditemukan.' });
        return;
      }
      const token = await createSessionToken(account.id);
      const rooms = await getUserRoomSummaries(account.id);
      res.json({
        token,
        account: sanitizePublicAccount(account),
        rooms,
      });
    })
  );

  app.post(
    '/api/auth/logout',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      if (req.authToken) {
        await deleteSession(req.authToken);
      }
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const account = req.authAccount!;
      const rooms = await getUserRoomSummaries(account.id);
      res.json({
        account: sanitizePublicAccount(account),
        rooms,
      });
    })
  );

  // =========================================================================
  // F-02: ISOLATED EVENT ROOMS (List + Create)
  // =========================================================================
  app.get(
    '/api/rooms',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const rooms = await getUserRoomSummaries(req.authAccount!.id);
      res.json({ rooms });
    })
  );

  app.post(
    '/api/rooms',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const account = req.authAccount!;
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const venue = typeof req.body?.venue === 'string' ? req.body.venue.trim() : '';
      const eventDate =
        typeof req.body?.eventDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.eventDate)
          ? req.body.eventDate
          : null;
      const startTime = typeof req.body?.startTime === 'string' ? req.body.startTime : '08:00';
      const endTime = typeof req.body?.endTime === 'string' ? req.body.endTime : '17:00';
      const city = typeof req.body?.city === 'string' ? req.body.city.trim() : 'Jakarta';
      const tagline =
        typeof req.body?.tagline === 'string' ? req.body.tagline.trim() : 'Workspace operasional panitia event.';

      if (!name || !venue) {
        res.status(400).json({ error: 'Nama event dan venue wajib diisi.' });
        return;
      }

      const roomId = `evora-room-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const defaultDivId = `div-acara-${Date.now()}`;

      const creatorProfile: UserProfile = {
        id: account.id,
        name: account.name,
        email: account.email,
        avatar: '',
        role: 'event_leader',
        membershipStatus: 'active',
        permissions: getDefaultPermissionsForRole('event_leader'),
        roleTitle: 'Event Leader',
        divisionId: defaultDivId,
        phone: account.phone,
        studentId: account.studentId,
        joinedAt: nowIso,
        isDemoAccount: account.isDemoAccount,
      };

      const defaultDivision: Division = {
        id: defaultDivId,
        name: 'Acara & Inti',
        description: 'Koordinasi utama rundown, operasional, dan kepanitiaan.',
        coordinatorId: account.id,
        color: '#0284C7',
        iconName: 'CalendarDays',
      };

      const defaultInvite: InvitationLink = {
        id: `inv-${Date.now()}`,
        token: `evr-${crypto.randomBytes(6).toString('hex')}`,
        label: `Room Link Panitia ${name}`,
        defaultRole: 'member',
        defaultDivisionId: defaultDivId,
        isActive: true,
        createdBy: account.id,
        createdAt: nowIso,
      };

      const newRoom: EventRoomData = {
        id: roomId,
        eventInfo: {
          id: roomId,
          name,
          tagline,
          eventDate,
          startTime,
          endTime,
          venue,
          city,
          timezone: 'Asia/Jakarta',
          status: 'Persiapan',
          dayModeActive: false,
          opsPicId: account.id,
          createdAt: nowIso,
          updatedAt: nowIso,
          modules: {
            shifts: true,
            budget: true,
            checklists: true,
            impactAlerts: true,
          },
        },
        users: [creatorProfile],
        divisions: [defaultDivision],
        tasks: [],
        rundown: [],
        impactAlerts: [],
        operationalUpdates: [],
        budget: [],
        shifts: [],
        handovers: [],
        incidents: [],
        announcements: [],
        checklists: [],
        activityLogs: [
          {
            id: `act-${Date.now()}`,
            timestamp: nowIso,
            actorId: account.id,
            actorName: account.name,
            category: 'System',
            action: 'Membuat Event Room Baru',
            details: `Event Room "${name}" dibuat dengan ${account.name} sebagai Event Leader.`,
          },
        ],
        notifications: [],
        invitationLinks: [defaultInvite],
        joinRequests: [],
      };

      await insertRoom(newRoom);
      const rooms = await getUserRoomSummaries(account.id);

      res.status(201).json({
        room: rooms.find((r) => r.id === roomId),
        rooms,
      });
    })
  );

  // =========================================================================
  // F-03: ROOM LINK PREVIEW & EXPLICIT JOIN REQUEST (Auth Required to Apply)
  // =========================================================================
  app.get(
    '/api/invites/:token',
    asyncRoute(async (req, res) => {
      const token = req.params.token;
      const foundRoom = await findRoomByInviteToken(token);
      const foundLink = foundRoom?.invitationLinks.find((l) => l.token === token);

      if (!foundRoom || !foundLink) {
        res.status(404).json({ error: 'Tautan Event Room tidak valid atau tidak ditemukan.' });
        return;
      }

      const auth = await getBearerAccount(req);
      const existingMember = auth ? foundRoom.users.find((u) => u.id === auth.account.id) : undefined;
      const myRequests = auth
        ? foundRoom.joinRequests
            .filter((jr) => jr.applicantUserId === auth.account.id)
            .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime())
        : [];

      const defaultDiv = foundRoom.divisions.find((d) => d.id === foundLink.defaultDivisionId);
      const organizer = foundRoom.users.find((u) => u.role === 'event_leader') || foundRoom.users[0];

      res.json({
        invite: {
          id: foundLink.id,
          token: foundLink.token,
          label: foundLink.label,
          isActive: foundLink.isActive,
          defaultRole: foundLink.defaultRole,
          defaultDivisionId: foundLink.defaultDivisionId,
          defaultDivisionName: defaultDiv?.name || 'Umum',
        },
        room: {
          id: foundRoom.id,
          name: foundRoom.eventInfo.name,
          tagline: foundRoom.eventInfo.tagline,
          eventDate: foundRoom.eventInfo.eventDate,
          venue: foundRoom.eventInfo.venue,
          status: foundRoom.eventInfo.status,
          organizerName: organizer?.name || 'Event Leader',
        },
        divisions: foundRoom.divisions.map((d) => ({ id: d.id, name: d.name, description: d.description })),
        callerStatus: auth
          ? {
              isMember: Boolean(existingMember),
              membershipStatus: existingMember?.membershipStatus || null,
              role: existingMember?.role || null,
              hasPendingRequest: myRequests.some((r) => r.status === 'Menunggu Persetujuan'),
              requests: myRequests,
            }
          : null,
      });
    })
  );

  app.post(
    '/api/invites/:token/join',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const account = req.authAccount!;
      const token = req.params.token;

      const foundRoom = await findRoomByInviteToken(token);
      const foundLink = foundRoom?.invitationLinks.find((l) => l.token === token);

      if (!foundRoom || !foundLink) {
        res.status(404).json({ error: 'Tautan Event Room tidak valid.' });
        return;
      }

      if (!foundLink.isActive) {
        res.status(410).json({ error: 'Room Link ini telah ditutup atau dicabut oleh Event Leader.' });
        return;
      }

      const existingMember = foundRoom.users.find((u) => u.id === account.id);
      if (existingMember) {
        res.status(409).json({
          error:
            existingMember.membershipStatus === 'accepted_unassigned'
              ? 'Anda sudah diterima di Event Room ini dan sedang menunggu penugasan peran oleh Event Leader.'
              : 'Anda sudah terdaftar sebagai anggota aktif di Event Room ini.',
        });
        return;
      }

      const alreadyPending = foundRoom.joinRequests.some(
        (jr) => jr.applicantUserId === account.id && jr.status === 'Menunggu Persetujuan'
      );
      if (alreadyPending) {
        res.status(409).json({
          error: 'Anda sudah memiliki 1 permintaan bergabung yang sedang menunggu persetujuan di room ini.',
        });
        return;
      }

      const preferredDivisionId =
        typeof req.body?.preferredDivisionId === 'string' &&
        foundRoom.divisions.some((d) => d.id === req.body.preferredDivisionId)
          ? req.body.preferredDivisionId
          : foundLink.defaultDivisionId;
      const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
      const phone = typeof req.body?.phone === 'string' && req.body.phone.trim() ? req.body.phone.trim() : account.phone;
      const studentId =
        typeof req.body?.studentId === 'string' && req.body.studentId.trim()
          ? req.body.studentId.trim()
          : account.studentId;

      const newReq: JoinRequest = {
        id: `req-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        invitationId: foundLink.id,
        roomId: foundRoom.id,
        applicantUserId: account.id,
        applicantName: account.name,
        applicantEmail: account.email,
        applicantPhone: phone,
        studentId,
        preferredDivisionId,
        note,
        status: 'Menunggu Persetujuan',
        requestedAt: new Date().toISOString(),
      };

      foundRoom.joinRequests.unshift(newReq);
      addActivityLog(
        foundRoom,
        { id: account.id, name: account.name },
        'Membership',
        'Mengajukan Permintaan Bergabung',
        `${account.name} (${account.email}) mengajukan permintaan bergabung melalui ${foundLink.label}.`
      );
      addNotification(
        foundRoom,
        'Permintaan Anggota Baru',
        `${account.name} mengajukan bergabung melalui Room Link.`,
        'membership',
        'divisions',
        newReq.id
      );
      await saveRoom(foundRoom);

      res.status(201).json({ request: newReq });
    })
  );

  // =========================================================================
  // ROOM STATE (Isolated + Permission-Filtered)
  // =========================================================================
  app.get(
    '/api/rooms/:roomId/state',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Anda tidak memiliki akses ke Event Room ini.' });
        return;
      }
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // =========================================================================
  // EVENT SETTINGS, DAY MODE, RESET DEMO
  // =========================================================================
  app.patch(
    '/api/rooms/:roomId/event',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_event')) {
        res.status(403).json({ error: 'Hanya Event Leader atau Admin berizin yang dapat mengubah pengaturan event.' });
        return;
      }

      const updates = req.body as Partial<EventInfo>;
      if (updates.startTime && updates.endTime && timeToMinutes(updates.endTime) <= timeToMinutes(updates.startTime)) {
        res.status(400).json({ error: 'Jam selesai event harus lebih akhir dari jam mulai.' });
        return;
      }

      ctx.room.eventInfo = {
        ...ctx.room.eventInfo,
        name: typeof updates.name === 'string' && updates.name.trim() ? updates.name.trim() : ctx.room.eventInfo.name,
        tagline: typeof updates.tagline === 'string' ? updates.tagline : ctx.room.eventInfo.tagline,
        eventDate: updates.eventDate !== undefined ? updates.eventDate : ctx.room.eventInfo.eventDate,
        startTime: updates.startTime || ctx.room.eventInfo.startTime,
        endTime: updates.endTime || ctx.room.eventInfo.endTime,
        venue: typeof updates.venue === 'string' && updates.venue.trim() ? updates.venue.trim() : ctx.room.eventInfo.venue,
        city: typeof updates.city === 'string' ? updates.city.trim() : ctx.room.eventInfo.city,
        timezone: updates.timezone || ctx.room.eventInfo.timezone,
        status: updates.status || ctx.room.eventInfo.status,
        opsPicId: updates.opsPicId !== undefined ? updates.opsPicId : ctx.room.eventInfo.opsPicId,
        modules: updates.modules ? { ...ctx.room.eventInfo.modules, ...updates.modules } : ctx.room.eventInfo.modules,
        updatedAt: new Date().toISOString(),
      };

      addActivityLog(
        ctx.room,
        ctx.member,
        'System',
        'Memperbarui Pengaturan Event',
        `${ctx.member.name} memperbarui konfigurasi Event Room.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/day-mode',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'toggle_day_mode')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin untuk mengubah status Event Day Mode.' });
        return;
      }

      const active = Boolean(req.body?.active);
      ctx.room.eventInfo.dayModeActive = active;
      ctx.room.eventInfo.status = active ? 'Berlangsung' : 'Persiapan';
      ctx.room.eventInfo.updatedAt = new Date().toISOString();

      addActivityLog(
        ctx.room,
        ctx.member,
        'System',
        active ? 'Mengaktifkan Event Day Mode' : 'Menonaktifkan Event Day Mode',
        `${ctx.member.name} mengubah mode operasional menjadi ${active ? 'Hari-H Aktif' : 'Persiapan'}.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/reset-demo',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (ctx.member.role !== 'event_leader') {
        res.status(403).json({ error: 'Hanya Event Leader yang dapat me-reset data demo.' });
        return;
      }

      const templateRoom = initialRooms.find((r) => r.id === ctx.room.id);
      if (!templateRoom) {
        res.status(400).json({ error: 'Room ini bukan Event Room demo bawaan.' });
        return;
      }

      const resetRoom = deepClone(templateRoom);
      await replaceRoom(resetRoom);
      const updatedMember = resetRoom.users.find((u) => u.id === ctx.member.id) || ctx.member;
      res.json(buildFilteredRoomState(resetRoom, updatedMember));
    })
  );

  // =========================================================================
  // F-03 & F-04: ROOM LINKS, JOIN APPROVAL, ROLE & 10 PERMISSIONS
  // =========================================================================
  app.post(
    '/api/rooms/:roomId/invites',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_membership')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengelola Room Link.' });
        return;
      }

      const label =
        typeof req.body?.label === 'string' && req.body.label.trim()
          ? req.body.label.trim()
          : 'Room Link Panitia';
      const defaultRole: UserRole = VALID_ROLES.includes(req.body?.defaultRole) ? req.body.defaultRole : 'member';
      const defaultDivisionId =
        typeof req.body?.defaultDivisionId === 'string' &&
        ctx.room.divisions.some((d) => d.id === req.body.defaultDivisionId)
          ? req.body.defaultDivisionId
          : ctx.room.divisions[0]?.id || '';

      const link: InvitationLink = {
        id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        token: `evr-${crypto.randomBytes(6).toString('hex')}`,
        label,
        defaultRole,
        defaultDivisionId,
        isActive: true,
        createdBy: ctx.member.id,
        createdAt: new Date().toISOString(),
      };

      ctx.room.invitationLinks.unshift(link);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Membership',
        'Membuat Room Link Baru',
        `${ctx.member.name} membuat tautan "${link.label}".`
      );
      await saveRoom(ctx.room);
      res.status(201).json({ state: buildFilteredRoomState(ctx.room, ctx.member), invite: link });
    })
  );

  app.post(
    '/api/rooms/:roomId/invites/:linkId/revoke',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_membership')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mencabut Room Link.' });
        return;
      }

      const link = ctx.room.invitationLinks.find((l) => l.id === req.params.linkId);
      if (!link) {
        res.status(404).json({ error: 'Room Link tidak ditemukan.' });
        return;
      }
      link.isActive = false;
      link.revokedAt = new Date().toISOString();

      addActivityLog(
        ctx.room,
        ctx.member,
        'Membership',
        'Menutup / Mencabut Room Link',
        `Tautan "${link.label}" ditutup oleh ${ctx.member.name}.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/join-requests/:reqId/approve',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_membership')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menyetujui permintaan bergabung.' });
        return;
      }

      const jr = ctx.room.joinRequests.find((r) => r.id === req.params.reqId);
      if (!jr) {
        res.status(404).json({ error: 'Permintaan bergabung tidak ditemukan.' });
        return;
      }
      if (jr.status !== 'Menunggu Persetujuan') {
        res.status(400).json({ error: 'Permintaan ini sudah diproses sebelumnya.' });
        return;
      }

      const mode = req.body?.mode === 'accepted_unassigned' ? 'accepted_unassigned' : 'active';
      const assignedRole: UserRole = VALID_ROLES.includes(req.body?.role) ? req.body.role : 'member';
      const assignedDivisionId =
        mode === 'accepted_unassigned'
          ? ''
          : typeof req.body?.divisionId === 'string' && ctx.room.divisions.some((d) => d.id === req.body.divisionId)
          ? req.body.divisionId
          : jr.preferredDivisionId || ctx.room.divisions[0]?.id || '';
      const customTitle = typeof req.body?.roleTitle === 'string' ? req.body.roleTitle.trim() : '';

      const permissions =
        mode === 'accepted_unassigned'
          ? []
          : sanitizePermissionsForRole(
              assignedRole,
              Array.isArray(req.body?.permissions)
                ? (req.body.permissions as FineGrainedPermission[])
                : getDefaultPermissionsForRole(assignedRole)
            );

      const nowIso = new Date().toISOString();
      jr.status = 'Disetujui';
      jr.reviewedAt = nowIso;
      jr.reviewedBy = ctx.member.id;
      jr.assignedMembershipStatus = mode;
      jr.assignedRole = assignedRole;
      jr.assignedDivisionId = assignedDivisionId;

      const existingMember = ctx.room.users.find((u) => u.id === jr.applicantUserId);
      if (!existingMember) {
        const account = await findAccountById(jr.applicantUserId);
        const divName = ctx.room.divisions.find((d) => d.id === assignedDivisionId)?.name || '';
        const newUser: UserProfile = {
          id: jr.applicantUserId,
          name: jr.applicantName,
          email: jr.applicantEmail,
          avatar: '',
          role: assignedRole,
          membershipStatus: mode,
          permissions,
          roleTitle:
            mode === 'accepted_unassigned'
              ? 'Anggota Baru (Menunggu Penugasan Peran)'
              : customTitle || `${ROLE_DISPLAY_LABELS[assignedRole]}${divName ? ` ${divName}` : ''}`,
          divisionId: assignedDivisionId,
          phone: jr.applicantPhone,
          studentId: jr.studentId,
          joinedAt: nowIso,
          isDemoAccount: account?.isDemoAccount,
        };
        ctx.room.users.push(newUser);
      }

      addActivityLog(
        ctx.room,
        ctx.member,
        'Membership',
        mode === 'accepted_unassigned' ? 'Menerima ke Accepted-Unassigned' : 'Menyetujui & Menugaskan Anggota',
        `${jr.applicantName} diterima oleh ${ctx.member.name} (${mode === 'accepted_unassigned' ? 'Menunggu penugasan peran' : `${ROLE_DISPLAY_LABELS[assignedRole]}`}).`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/join-requests/:reqId/reject',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_membership')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menolak permintaan bergabung.' });
        return;
      }

      const jr = ctx.room.joinRequests.find((r) => r.id === req.params.reqId);
      if (!jr) {
        res.status(404).json({ error: 'Permintaan bergabung tidak ditemukan.' });
        return;
      }
      if (jr.status !== 'Menunggu Persetujuan') {
        res.status(400).json({ error: 'Permintaan ini sudah diproses sebelumnya.' });
        return;
      }

      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
      jr.status = 'Ditolak';
      jr.reviewedAt = new Date().toISOString();
      jr.reviewedBy = ctx.member.id;
      jr.rejectionReason =
        reason || 'Belum sesuai kebutuhan divisi saat ini. Dapat mengajukan ulang apabila diperlukan.';

      addActivityLog(
        ctx.room,
        ctx.member,
        'Membership',
        'Menolak Permintaan Bergabung',
        `Permintaan ${jr.applicantName} ditolak oleh ${ctx.member.name}. Riwayat tetap tersimpan.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.patch(
    '/api/rooms/:roomId/members/:userId/access',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_membership')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengatur peran dan izin anggota.' });
        return;
      }

      const target = ctx.room.users.find((u) => u.id === req.params.userId);
      if (!target) {
        res.status(404).json({ error: 'Anggota tidak ditemukan.' });
        return;
      }

      if (target.role === 'event_leader' && ctx.member.role !== 'event_leader') {
        res.status(403).json({ error: 'Hanya Event Leader yang dapat mengubah akses Event Leader.' });
        return;
      }

      const nextRole: UserRole = VALID_ROLES.includes(req.body?.role) ? req.body.role : target.role;
      if (nextRole === 'event_leader' && ctx.member.role !== 'event_leader') {
        res.status(403).json({ error: 'Hanya Event Leader yang dapat menetapkan peran Event Leader.' });
        return;
      }

      const nextStatus: MembershipStatus =
        req.body?.membershipStatus === 'accepted_unassigned' ? 'accepted_unassigned' : 'active';
      const nextDivisionId =
        nextStatus === 'accepted_unassigned'
          ? ''
          : typeof req.body?.divisionId === 'string' && ctx.room.divisions.some((d) => d.id === req.body.divisionId)
          ? req.body.divisionId
          : target.divisionId || ctx.room.divisions[0]?.id || '';

      const requestedPerms: FineGrainedPermission[] = Array.isArray(req.body?.permissions)
        ? req.body.permissions
        : getDefaultPermissionsForRole(nextRole);

      const sanitizedPerms =
        nextStatus === 'accepted_unassigned' ? [] : sanitizePermissionsForRole(nextRole, requestedPerms);

      const nextRoleTitle =
        typeof req.body?.roleTitle === 'string' && req.body.roleTitle.trim()
          ? req.body.roleTitle.trim()
          : nextStatus === 'accepted_unassigned'
          ? 'Anggota Baru (Menunggu Penugasan Peran)'
          : target.roleTitle && target.role === nextRole
          ? target.roleTitle
          : ROLE_DISPLAY_LABELS[nextRole];

      target.role = nextRole;
      target.membershipStatus = nextStatus;
      target.divisionId = nextDivisionId;
      target.permissions = sanitizedPerms;
      target.roleTitle = nextRoleTitle;

      addActivityLog(
        ctx.room,
        ctx.member,
        'Membership',
        'Mengubah Peran & Izin Anggota',
        `${ctx.member.name} memperbarui akses ${target.name} -> ${ROLE_DISPLAY_LABELS[nextRole]} (${nextStatus}, ${sanitizedPerms.length} izin aktif).`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // =========================================================================
  // F-05: DIVISIONS
  // =========================================================================
  app.post(
    '/api/rooms/:roomId/divisions',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_divisions')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menambah divisi.' });
        return;
      }

      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
      const coordinatorId = typeof req.body?.coordinatorId === 'string' ? req.body.coordinatorId : '';
      const color = typeof req.body?.color === 'string' ? req.body.color : '#0D9488';

      if (!name) {
        res.status(400).json({ error: 'Nama divisi wajib diisi.' });
        return;
      }

      const newDiv: Division = {
        id: `div-${Date.now()}`,
        name,
        description,
        coordinatorId,
        color,
        iconName: 'Users',
      };

      ctx.room.divisions.push(newDiv);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Membership',
        'Menambah Divisi Baru',
        `Divisi "${name}" ditambahkan oleh ${ctx.member.name}.`
      );
      await saveRoom(ctx.room);
      res.status(201).json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.patch(
    '/api/rooms/:roomId/divisions/:divId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_divisions')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin memperbarui divisi.' });
        return;
      }

      const div = ctx.room.divisions.find((d) => d.id === req.params.divId);
      if (!div) {
        res.status(404).json({ error: 'Divisi tidak ditemukan.' });
        return;
      }

      if (typeof req.body?.name === 'string' && req.body.name.trim()) div.name = req.body.name.trim();
      if (typeof req.body?.description === 'string') div.description = req.body.description.trim();
      if (typeof req.body?.coordinatorId === 'string') div.coordinatorId = req.body.coordinatorId;
      if (typeof req.body?.color === 'string') div.color = req.body.color;

      addActivityLog(
        ctx.room,
        ctx.member,
        'Membership',
        'Memperbarui Divisi',
        `Divisi "${div.name}" diperbarui oleh ${ctx.member.name}.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // =========================================================================
  // F-07: TASK MANAGEMENT (PIC Required + Strict Member Own-Task Enforcement)
  // =========================================================================
  app.post(
    '/api/rooms/:roomId/tasks',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const divisionId = typeof req.body?.divisionId === 'string' ? req.body.divisionId : '';
      const picId = typeof req.body?.picId === 'string' ? req.body.picId.trim() : '';
      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';

      if (!checkUserPermission(ctx.member, 'create_task', divisionId)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin membuat tugas untuk divisi ini.' });
        return;
      }

      if (!title) {
        res.status(400).json({ error: 'Judul tugas wajib diisi.' });
        return;
      }

      if (!picId || !ctx.room.users.some((u) => u.id === picId && u.membershipStatus === 'active')) {
        res.status(400).json({ error: 'Setiap tugas wajib memiliki PIC anggota aktif.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const status: TaskStatus = VALID_TASK_STATUSES.includes(req.body?.status) ? req.body.status : 'To Do';
      const newTask: Task = {
        id: `task-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title,
        description: typeof req.body?.description === 'string' ? req.body.description.trim() : '',
        divisionId: divisionId || ctx.room.divisions[0]?.id || '',
        picId,
        supportingMemberIds: Array.isArray(req.body?.supportingMemberIds) ? req.body.supportingMemberIds : [],
        priority: (req.body?.priority as TaskPriority) || 'Sedang',
        startDate: typeof req.body?.startDate === 'string' ? req.body.startDate : nowIso.slice(0, 10),
        deadline: typeof req.body?.deadline === 'string' ? req.body.deadline : nowIso.slice(0, 10),
        status,
        relatedRundownId: typeof req.body?.relatedRundownId === 'string' ? req.body.relatedRundownId : undefined,
        dependencies: Array.isArray(req.body?.dependencies) ? req.body.dependencies : [],
        checklist: Array.isArray(req.body?.checklist) ? req.body.checklist : [],
        notes: Array.isArray(req.body?.notes) ? req.body.notes : [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      ctx.room.tasks.unshift(newTask);
      const picUser = ctx.room.users.find((u) => u.id === picId);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Task',
        'Membuat Tugas Baru',
        `Tugas "${newTask.title}" ditugaskan ke ${picUser?.name || picId}.`
      );
      addOperationalUpdate(
        ctx.room,
        ctx.member,
        'Task',
        newTask.id,
        newTask.title,
        `Tugas baru dibuat (${newTask.status}) dengan PIC ${picUser?.name || '-'}.`
      );
      await saveRoom(ctx.room);
      res.status(201).json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.patch(
    '/api/rooms/:roomId/tasks/:taskId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const task = ctx.room.tasks.find((t) => t.id === req.params.taskId);
      if (!task) {
        res.status(404).json({ error: 'Tugas tidak ditemukan.' });
        return;
      }

      if (!canUserEditTask(ctx.member, task)) {
        res.status(403).json({ error: 'Anda hanya dapat memperbarui tugas yang ditugaskan kepada Anda.' });
        return;
      }

      const updates = req.body as Partial<Task>;
      if (
        updates.picId !== undefined &&
        (!updates.picId || !ctx.room.users.some((u) => u.id === updates.picId && u.membershipStatus === 'active'))
      ) {
        res.status(400).json({ error: 'Setiap tugas wajib memiliki PIC anggota aktif.' });
        return;
      }

      if (ctx.member.role === 'member' && !ctx.member.permissions.includes('manage_tasks')) {
        if (
          (updates.picId && updates.picId !== task.picId) ||
          (updates.divisionId && updates.divisionId !== task.divisionId)
        ) {
          res.status(403).json({ error: 'Anggota tidak dapat memindahkan divisi atau PIC tugas.' });
          return;
        }
      }

      const prevStatus = task.status;
      Object.assign(task, {
        ...updates,
        id: task.id,
        status: updates.status && VALID_TASK_STATUSES.includes(updates.status) ? updates.status : task.status,
        updatedAt: new Date().toISOString(),
      });

      if (prevStatus !== task.status) {
        addActivityLog(
          ctx.room,
          ctx.member,
          'Task',
          'Memperbarui Status Tugas',
          `Status "${task.title}" diubah dari ${prevStatus} ke ${task.status} oleh ${ctx.member.name}.`
        );
        addOperationalUpdate(
          ctx.room,
          ctx.member,
          'Task',
          task.id,
          task.title,
          `Status berubah: ${prevStatus} -> ${task.status}.`
        );
      } else {
        addOperationalUpdate(
          ctx.room,
          ctx.member,
          'Task',
          task.id,
          task.title,
          `Detail atau checklist tugas diperbarui oleh ${ctx.member.name}.`
        );
      }

      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.delete(
    '/api/rooms/:roomId/tasks/:taskId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const idx = ctx.room.tasks.findIndex((t) => t.id === req.params.taskId);
      if (idx === -1) {
        res.status(404).json({ error: 'Tugas tidak ditemukan.' });
        return;
      }
      const task = ctx.room.tasks[idx];
      if (!checkUserPermission(ctx.member, 'create_task', task.divisionId)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menghapus tugas ini.' });
        return;
      }

      ctx.room.tasks.splice(idx, 1);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Task',
        'Menghapus Tugas',
        `Tugas "${task.title}" dihapus oleh ${ctx.member.name}.`
      );
      addOperationalUpdate(ctx.room, ctx.member, 'Task', task.id, task.title, `Tugas dihapus dari daftar kerja.`);
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // =========================================================================
  // F-08: RUNDOWN MANAGEMENT (Strict endTime > startTime + Impact + Op Update)
  // =========================================================================
  app.post(
    '/api/rooms/:roomId/rundown',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_rundown')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menambah sesi rundown.' });
        return;
      }

      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const startTime = typeof req.body?.startTime === 'string' ? req.body.startTime : '';
      const endTime = typeof req.body?.endTime === 'string' ? req.body.endTime : '';
      const startMins = timeToMinutes(startTime);
      const endMins = timeToMinutes(endTime);

      if (!title || startMins < 0 || endMins < 0) {
        res.status(400).json({ error: 'Judul sesi, waktu mulai, dan waktu selesai wajib valid (HH:mm).' });
        return;
      }
      if (endMins <= startMins) {
        res.status(400).json({ error: 'Waktu selesai (endTime) harus lebih akhir dari waktu mulai (startTime).' });
        return;
      }

      const newItem: RundownItem = {
        id: `run-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        order: ctx.room.rundown.length + 1,
        startTime,
        endTime,
        title,
        description: typeof req.body?.description === 'string' ? req.body.description.trim() : '',
        operationalNotes: typeof req.body?.operationalNotes === 'string' ? req.body.operationalNotes.trim() : '',
        location: typeof req.body?.location === 'string' ? req.body.location.trim() : '',
        picId: typeof req.body?.picId === 'string' ? req.body.picId : ctx.member.id,
        divisionId: typeof req.body?.divisionId === 'string' ? req.body.divisionId : ctx.room.divisions[0]?.id || '',
        techRequirements: typeof req.body?.techRequirements === 'string' ? req.body.techRequirements.trim() : '',
        prepChecklist: Array.isArray(req.body?.prepChecklist) ? req.body.prepChecklist : [],
        linkedTaskIds: Array.isArray(req.body?.linkedTaskIds) ? req.body.linkedTaskIds : [],
        status: (req.body?.status as RundownStatus) || 'Akan Datang',
        history: [
          {
            id: `rh-${Date.now()}`,
            timestamp: new Date().toISOString(),
            userName: ctx.member.name,
            changeDescription: 'Menambahkan sesi baru ke rundown',
            newTime: `${startTime} - ${endTime}`,
          },
        ],
      };

      ctx.room.rundown.push(newItem);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Rundown',
        'Menambahkan Sesi Rundown',
        `"${newItem.title}" (${startTime}-${endTime}) ditambahkan.`
      );
      addOperationalUpdate(
        ctx.room,
        ctx.member,
        'Rundown',
        newItem.id,
        newItem.title,
        `Sesi baru ditambahkan (${startTime}–${endTime} di ${newItem.location || 'venue'}).`
      );
      await saveRoom(ctx.room);
      res.status(201).json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.patch(
    '/api/rooms/:roomId/rundown/:runId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_rundown')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengubah rundown.' });
        return;
      }

      const item = ctx.room.rundown.find((r) => r.id === req.params.runId);
      if (!item) {
        res.status(404).json({ error: 'Item rundown tidak ditemukan.' });
        return;
      }

      const updates = req.body as Partial<RundownItem> & { changeReason?: string };
      const nextStart = updates.startTime ?? item.startTime;
      const nextEnd = updates.endTime ?? item.endTime;
      if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
        res.status(400).json({ error: 'Waktu selesai (endTime) harus lebih akhir dari waktu mulai (startTime).' });
        return;
      }

      const timeChanged =
        (updates.startTime && updates.startTime !== item.startTime) ||
        (updates.endTime && updates.endTime !== item.endTime);
      const statusChanged = updates.status && updates.status !== item.status;

      const oldTimeStr = `${item.startTime} - ${item.endTime}`;
      const newTimeStr = `${nextStart} - ${nextEnd}`;

      if (timeChanged) {
        item.history.unshift({
          id: `rh-${Date.now()}`,
          timestamp: new Date().toISOString(),
          userName: ctx.member.name,
          changeDescription: updates.changeReason || 'Perubahan jadwal sesi',
          oldTime: oldTimeStr,
          newTime: newTimeStr,
        });

        const affectedTasks = ctx.room.tasks.filter(
          (t) => t.relatedRundownId === item.id && t.status !== 'Done'
        );
        if (affectedTasks.length > 0) {
          const newAlerts: ImpactAlert[] = affectedTasks.map((t, idx) => ({
            id: `imp-${Date.now()}-${idx}`,
            rundownId: item.id,
            rundownTitle: updates.title || item.title,
            taskId: t.id,
            taskTitle: t.title,
            divisionId: t.divisionId,
            picId: t.picId,
            reason: updates.changeReason || `Jadwal sesi ${item.title} berubah dari ${oldTimeStr} ke ${newTimeStr}`,
            oldTime: oldTimeStr,
            newTime: newTimeStr,
            severity: t.priority === 'Mendesak' ? 'Kritis' : t.priority === 'Tinggi' ? 'Tinggi' : 'Sedang',
            status: 'Baru',
            createdAt: new Date().toISOString(),
          }));
          ctx.room.impactAlerts.unshift(...newAlerts);
          addNotification(
            ctx.room,
            `Peringatan Dampak Jadwal: ${item.title}`,
            `${newAlerts.length} tugas terkait terdampak perubahan waktu (${oldTimeStr} -> ${newTimeStr}).`,
            'alert',
            'announcements',
            newAlerts[0].id
          );
        }
      }

      const { changeReason: _ignore, ...cleanUpdates } = updates;
      Object.assign(item, cleanUpdates, { id: item.id });

      const summary = timeChanged
        ? `Waktu sesi bergeser: ${oldTimeStr} -> ${newTimeStr}`
        : statusChanged
        ? `Status sesi menjadi ${item.status}`
        : `Detail sesi diperbarui oleh ${ctx.member.name}`;

      addActivityLog(ctx.room, ctx.member, 'Rundown', 'Memperbarui Rundown', `${item.title}: ${summary}`);
      addOperationalUpdate(ctx.room, ctx.member, 'Rundown', item.id, item.title, summary);
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.delete(
    '/api/rooms/:roomId/rundown/:runId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_rundown')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menghapus sesi rundown.' });
        return;
      }

      const idx = ctx.room.rundown.findIndex((r) => r.id === req.params.runId);
      if (idx === -1) {
        res.status(404).json({ error: 'Sesi rundown tidak ditemukan.' });
        return;
      }
      const removed = ctx.room.rundown[idx];
      ctx.room.rundown.splice(idx, 1);
      ctx.room.rundown.forEach((r, i) => {
        r.order = i + 1;
      });

      addActivityLog(ctx.room, ctx.member, 'Rundown', 'Menghapus Sesi Rundown', `Sesi "${removed.title}" dihapus.`);
      addOperationalUpdate(ctx.room, ctx.member, 'Rundown', removed.id, removed.title, 'Sesi dihapus dari rundown.');
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/rundown/reorder',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_rundown')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengurutkan rundown.' });
        return;
      }

      const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : '';
      const direction = req.body?.direction === 'up' ? 'up' : 'down';
      const sorted = [...ctx.room.rundown].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((r) => r.id === itemId);
      if (idx === -1) {
        res.status(404).json({ error: 'Sesi rundown tidak ditemukan.' });
        return;
      }
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx >= 0 && targetIdx < sorted.length) {
        const temp = sorted[idx];
        sorted[idx] = sorted[targetIdx];
        sorted[targetIdx] = temp;
        ctx.room.rundown = sorted.map((r, i) => ({ ...r, order: i + 1 }));
        addOperationalUpdate(
          ctx.room,
          ctx.member,
          'Rundown',
          itemId,
          temp.title,
          `Urutan sesi diperbarui (${direction}).`
        );
        await saveRoom(ctx.room);
      }
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // =========================================================================
  // F-09: BUDGET MANAGEMENT (Income, Expenses, Balance — Strict Finance Access)
  // =========================================================================
  app.post(
    '/api/rooms/:roomId/budget',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_budget')) {
        res.status(403).json({
          error: 'Hanya Event Leader, Treasurer, atau Admin berizin yang dapat mengelola anggaran.',
        });
        return;
      }

      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const type = req.body?.type === 'income' ? 'income' : 'expense';
      const amount = Number(req.body?.amount ?? req.body?.actualAmount ?? req.body?.plannedAmount ?? 0);
      if (!name || Number.isNaN(amount) || amount < 0) {
        res.status(400).json({ error: 'Nama item dan nominal angka valid (>= 0) wajib diisi.' });
        return;
      }

      const newItem: BudgetItem = {
        id: `bgt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        type,
        category: req.body?.category || (type === 'income' ? 'Pemasukan / Sponsor' : 'Logistik & Operasional'),
        name,
        description: typeof req.body?.description === 'string' ? req.body.description.trim() : '',
        amount,
        plannedAmount: Number(req.body?.plannedAmount ?? amount),
        actualAmount: amount,
        date: typeof req.body?.date === 'string' ? req.body.date : new Date().toISOString().slice(0, 10),
        divisionId: typeof req.body?.divisionId === 'string' ? req.body.divisionId : ctx.room.divisions[0]?.id || '',
        recordedBy: ctx.member.name,
        paymentStatus: req.body?.paymentStatus || 'Rencana',
        notes: typeof req.body?.notes === 'string' ? req.body.notes.trim() : '',
      };

      ctx.room.budget.unshift(newItem);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Budget',
        type === 'income' ? 'Mencatat Pemasukan' : 'Mencatat Pengeluaran',
        `${newItem.name} (${type === 'income' ? '+' : '-'}Rp ${amount.toLocaleString('id-ID')}) oleh ${ctx.member.name}.`
      );
      await saveRoom(ctx.room);
      res.status(201).json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.patch(
    '/api/rooms/:roomId/budget/:itemId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_budget')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengelola anggaran.' });
        return;
      }

      const item = ctx.room.budget.find((b) => b.id === req.params.itemId);
      if (!item) {
        res.status(404).json({ error: 'Item anggaran tidak ditemukan.' });
        return;
      }

      const updates = req.body as Partial<BudgetItem>;
      const amount =
        updates.amount !== undefined
          ? Number(updates.amount)
          : updates.actualAmount !== undefined
          ? Number(updates.actualAmount)
          : item.amount;
      if (Number.isNaN(amount) || amount < 0) {
        res.status(400).json({ error: 'Nominal anggaran tidak valid.' });
        return;
      }

      Object.assign(item, updates, {
        id: item.id,
        amount,
        actualAmount: amount,
        plannedAmount: updates.plannedAmount !== undefined ? Number(updates.plannedAmount) : item.plannedAmount,
      });

      addActivityLog(
        ctx.room,
        ctx.member,
        'Budget',
        'Memperbarui Item Anggaran',
        `Item "${item.name}" diperbarui oleh ${ctx.member.name}.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.delete(
    '/api/rooms/:roomId/budget/:itemId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_budget')) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menghapus item anggaran.' });
        return;
      }

      const idx = ctx.room.budget.findIndex((b) => b.id === req.params.itemId);
      if (idx === -1) {
        res.status(404).json({ error: 'Item anggaran tidak ditemukan.' });
        return;
      }
      const removed = ctx.room.budget[idx];
      ctx.room.budget.splice(idx, 1);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Budget',
        'Menghapus Item Anggaran',
        `"${removed.name}" dihapus oleh ${ctx.member.name}.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // =========================================================================
  // F-10: SHIFT MANAGEMENT & HANDOVERS (Pre-save Conflict Detection + Override)
  // =========================================================================
  app.post(
    '/api/rooms/:roomId/shifts',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const divisionId = typeof req.body?.divisionId === 'string' ? req.body.divisionId : ctx.member.divisionId;
      if (!checkUserPermission(ctx.member, 'manage_shifts', divisionId)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin membuat atau mengubah shift untuk divisi ini.' });
        return;
      }

      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const startTime = typeof req.body?.startTime === 'string' ? req.body.startTime : '';
      const endTime = typeof req.body?.endTime === 'string' ? req.body.endTime : '';
      const assignedMemberIds: string[] = Array.isArray(req.body?.assignedMemberIds)
        ? req.body.assignedMemberIds
        : [];
      const confirmOverlap = Boolean(req.body?.confirmOverlap);

      if (!name || timeToMinutes(startTime) < 0 || timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        res.status(400).json({ error: 'Nama shift valid dan jam selesai harus lebih akhir dari jam mulai.' });
        return;
      }

      const conflicts = findShiftConflicts(ctx.room, startTime, endTime, assignedMemberIds);
      if (conflicts.length > 0 && !confirmOverlap) {
        res.status(409).json({
          code: 'SHIFT_OVERLAP',
          error:
            'Terdeteksi bentrok jadwal shift pada anggota yang dipilih. Konfirmasi override diperlukan sebelum menyimpan.',
          conflicts,
        });
        return;
      }

      const newShift: Shift = {
        id: `shf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        shiftNumber:
          typeof req.body?.shiftNumber === 'string' && req.body.shiftNumber.trim()
            ? req.body.shiftNumber.trim()
            : `Shift ${ctx.room.shifts.length + 1}`,
        name,
        divisionId,
        assignedMemberIds,
        startTime,
        endTime,
        location: typeof req.body?.location === 'string' ? req.body.location.trim() : '',
        coordinatorId: typeof req.body?.coordinatorId === 'string' ? req.body.coordinatorId : ctx.member.id,
        responsibilities: Array.isArray(req.body?.responsibilities) ? req.body.responsibilities : [],
        status: req.body?.status || 'Akan Datang',
      };

      ctx.room.shifts.push(newShift);
      const conflictNote = conflicts.length > 0 ? ' (disimpan dengan override bentrok)' : '';
      addActivityLog(
        ctx.room,
        ctx.member,
        'Shift',
        'Menambah Jadwal Shift',
        `Shift "${newShift.name}" (${startTime}-${endTime})${conflictNote}.`
      );
      addOperationalUpdate(
        ctx.room,
        ctx.member,
        'Shift',
        newShift.id,
        newShift.name,
        `Shift ${startTime}–${endTime} di ${newShift.location || 'venue'} dibuat${conflictNote}.`
      );
      await saveRoom(ctx.room);
      res.status(201).json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.patch(
    '/api/rooms/:roomId/shifts/:shiftId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const shift = ctx.room.shifts.find((s) => s.id === req.params.shiftId);
      if (!shift) {
        res.status(404).json({ error: 'Shift tidak ditemukan.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'manage_shifts', shift.divisionId)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengubah shift ini.' });
        return;
      }

      const updates = req.body as Partial<Shift> & { confirmOverlap?: boolean };
      const nextStart = updates.startTime ?? shift.startTime;
      const nextEnd = updates.endTime ?? shift.endTime;
      const nextMembers = updates.assignedMemberIds ?? shift.assignedMemberIds;

      if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
        res.status(400).json({ error: 'Jam selesai shift harus lebih akhir dari jam mulai.' });
        return;
      }

      if (updates.startTime || updates.endTime || updates.assignedMemberIds) {
        const conflicts = findShiftConflicts(ctx.room, nextStart, nextEnd, nextMembers, shift.id);
        if (conflicts.length > 0 && !updates.confirmOverlap) {
          res.status(409).json({
            code: 'SHIFT_OVERLAP',
            error: 'Terdeteksi bentrok jadwal shift pada anggota yang dipilih.',
            conflicts,
          });
          return;
        }
      }

      const { confirmOverlap: _ignore, ...cleanUpdates } = updates;
      Object.assign(shift, cleanUpdates, { id: shift.id });
      addActivityLog(
        ctx.room,
        ctx.member,
        'Shift',
        'Memperbarui Shift',
        `Shift "${shift.name}" diperbarui oleh ${ctx.member.name}.`
      );
      addOperationalUpdate(
        ctx.room,
        ctx.member,
        'Shift',
        shift.id,
        shift.name,
        `Jadwal atau status shift menjadi ${shift.status}.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/handovers',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'view_shifts')) {
        res.status(403).json({ error: 'Akses shift dibatasi untuk peran Anda.' });
        return;
      }

      const newHandover: ShiftHandover = {
        id: `hnd-${Date.now()}`,
        shiftId: req.body?.shiftId || '',
        divisionId: req.body?.divisionId || ctx.member.divisionId,
        outgoingPicId: req.body?.outgoingPicId || ctx.member.id,
        incomingPicId: req.body?.incomingPicId || '',
        timestamp: new Date().toISOString(),
        currentSituation: typeof req.body?.currentSituation === 'string' ? req.body.currentSituation : '',
        tasksCompleted: Array.isArray(req.body?.tasksCompleted) ? req.body.tasksCompleted : [],
        tasksInProgress: Array.isArray(req.body?.tasksInProgress) ? req.body.tasksInProgress : [],
        unresolvedIssues: Array.isArray(req.body?.unresolvedIssues) ? req.body.unresolvedIssues : [],
        equipmentStatus: typeof req.body?.equipmentStatus === 'string' ? req.body.equipmentStatus : '',
        notesForNextShift: typeof req.body?.notesForNextShift === 'string' ? req.body.notesForNextShift : '',
        status: 'Menunggu Penerimaan',
      };

      ctx.room.handovers.unshift(newHandover);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Handover',
        'Membuat Catatan Serah Terima',
        `${ctx.member.name} mengirim handover shift.`
      );
      addNotification(
        ctx.room,
        'Serah Terima Shift',
        `${ctx.member.name} membuat catatan serah terima shift.`,
        'shift',
        'daymode',
        newHandover.id
      );
      await saveRoom(ctx.room);
      res.status(201).json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/handovers/:handoverId/acknowledge',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'view_shifts')) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const h = ctx.room.handovers.find((item) => item.id === req.params.handoverId);
      if (!h) {
        res.status(404).json({ error: 'Serah terima shift tidak ditemukan.' });
        return;
      }

      h.status = 'Diterima';
      h.acknowledgedAt = new Date().toISOString();
      addActivityLog(
        ctx.room,
        ctx.member,
        'Handover',
        'Menerima Serah Terima Shift',
        `${ctx.member.name} mengonfirmasi serah terima shift.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // =========================================================================
  // F-14: URGENT SITUATION REPORTING (NEW -> IN PROGRESS -> RESOLVED)
  // =========================================================================
  app.post(
    '/api/rooms/:roomId/incidents',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'report_urgent')) {
        res.status(403).json({ error: 'Hanya anggota aktif yang dapat mengirim laporan situasi mendesak.' });
        return;
      }

      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const location = typeof req.body?.location === 'string' ? req.body.location.trim() : '';
      if (!title || !location) {
        res.status(400).json({ error: 'Judul laporan dan lokasi teks wajib diisi.' });
        return;
      }

      const severity: IncidentSeverity = VALID_INCIDENT_SEVERITIES.includes(req.body?.severity)
        ? req.body.severity
        : 'High';
      const category: IncidentCategory = req.body?.category || 'Teknis';
      const nowIso = new Date().toISOString();
      const code = `URG-${String(ctx.room.incidents.length + 1).padStart(3, '0')}`;

      const newIncident: Incident = {
        id: `inc-${Date.now()}`,
        code,
        title,
        description: typeof req.body?.description === 'string' ? req.body.description.trim() : '',
        category,
        severity,
        location,
        reporterId: ctx.member.id,
        responderId: typeof req.body?.responderId === 'string' ? req.body.responderId : undefined,
        timestamp: nowIso,
        relatedRundownId: typeof req.body?.relatedRundownId === 'string' ? req.body.relatedRundownId : undefined,
        relatedTaskId: typeof req.body?.relatedTaskId === 'string' ? req.body.relatedTaskId : undefined,
        status: 'NEW',
        resolutionNotes: '',
        history: [
          {
            timestamp: nowIso,
            action: `Laporan dibuat (${severity} - ${category})`,
            actor: ctx.member.name,
            status: 'NEW',
          },
        ],
      };

      ctx.room.incidents.unshift(newIncident);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Incident',
        `Melaporkan Situasi Mendesak (${code})`,
        `${title} di ${location} [Urgensi: ${severity}].`
      );
      addNotification(
        ctx.room,
        `Urgent Report ${code}: ${title}`,
        `Dilaporkan oleh ${ctx.member.name} di ${location}.`,
        'incident',
        'announcements',
        newIncident.id
      );
      await saveRoom(ctx.room);
      res.status(201).json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.patch(
    '/api/rooms/:roomId/incidents/:incId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (!checkUserPermission(ctx.member, 'review_urgent')) {
        res.status(403).json({
          error: 'Anda tidak memiliki izin meninjau atau mengubah status laporan mendesak.',
        });
        return;
      }

      const inc = ctx.room.incidents.find((i) => i.id === req.params.incId);
      if (!inc) {
        res.status(404).json({ error: 'Laporan situasi mendesak tidak ditemukan.' });
        return;
      }

      const nextStatus: IncidentStatus = VALID_INCIDENT_STATUSES.includes(req.body?.status)
        ? req.body.status
        : inc.status;
      const prevStatus = inc.status;
      const responderId = typeof req.body?.responderId === 'string' ? req.body.responderId : inc.responderId;
      const resolutionNotes =
        typeof req.body?.resolutionNotes === 'string' ? req.body.resolutionNotes : inc.resolutionNotes;

      inc.status = nextStatus;
      inc.responderId = responderId;
      inc.resolutionNotes = resolutionNotes;

      const responderName = responderId ? ctx.room.users.find((u) => u.id === responderId)?.name : undefined;
      const actionText =
        prevStatus !== nextStatus
          ? `Status diubah dari ${prevStatus} ke ${nextStatus}${responderName ? ` (Responder: ${responderName})` : ''}`
          : `Catatan penanganan diperbarui${responderName ? ` (Responder: ${responderName})` : ''}`;

      inc.history.push({
        timestamp: new Date().toISOString(),
        action: actionText,
        actor: ctx.member.name,
        status: nextStatus,
      });

      addActivityLog(
        ctx.room,
        ctx.member,
        'Incident',
        `Update ${inc.code} (${nextStatus})`,
        `${inc.title} — ${actionText}`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // =========================================================================
  // F-13: IMPORTANT ANNOUNCEMENTS (Publish + Archive)
  // =========================================================================
  app.post(
    '/api/rooms/:roomId/announcements',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const targetDivisionId = typeof req.body?.targetDivisionId === 'string' ? req.body.targetDivisionId : 'all';
      if (!checkUserPermission(ctx.member, 'publish_announcement', targetDivisionId)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menerbitkan pengumuman pada cakupan ini.' });
        return;
      }

      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
      if (!title || !content) {
        res.status(400).json({ error: 'Judul dan isi pengumuman wajib diisi.' });
        return;
      }

      const newAnn: Announcement = {
        id: `ann-${Date.now()}`,
        title,
        content,
        targetAudience: req.body?.targetAudience || 'all',
        targetDivisionId,
        authorId: ctx.member.id,
        timestamp: new Date().toISOString(),
        priority: req.body?.priority || 'Normal',
        readByIds: [ctx.member.id],
        isArchived: false,
      };

      ctx.room.announcements.unshift(newAnn);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Announcement',
        'Menerbitkan Pengumuman',
        `"${newAnn.title}" (${newAnn.priority}) oleh ${ctx.member.name}.`
      );
      addNotification(
        ctx.room,
        `Pengumuman ${newAnn.priority}: ${newAnn.title}`,
        content.slice(0, 100),
        'announcement',
        'announcements',
        newAnn.id
      );
      await saveRoom(ctx.room);
      res.status(201).json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.patch(
    '/api/rooms/:roomId/announcements/:annId/archive',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const ann = ctx.room.announcements.find((a) => a.id === req.params.annId);
      if (!ann) {
        res.status(404).json({ error: 'Pengumuman tidak ditemukan.' });
        return;
      }

      if (!checkUserPermission(ctx.member, 'publish_announcement', ann.targetDivisionId)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengarsipkan pengumuman ini.' });
        return;
      }

      const isArchived = Boolean(req.body?.isArchived);
      ann.isArchived = isArchived;
      ann.archivedAt = isArchived ? new Date().toISOString() : undefined;
      ann.archivedBy = isArchived ? ctx.member.id : undefined;

      addActivityLog(
        ctx.room,
        ctx.member,
        'Announcement',
        isArchived ? 'Mengarsipkan Pengumuman' : 'Memulihkan Pengumuman',
        `"${ann.title}" ${isArchived ? 'diarsipkan' : 'dipulihkan ke papan aktif'} oleh ${ctx.member.name}.`
      );
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/announcements/:annId/read',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (ctx.member.membershipStatus !== 'active') {
        res.status(403).json({ error: 'Akses terbatas.' });
        return;
      }

      const ann = ctx.room.announcements.find((a) => a.id === req.params.annId);
      if (ann && !ann.readByIds.includes(ctx.member.id)) {
        ann.readByIds.push(ctx.member.id);
        await saveRoom(ctx.room);
      }
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // =========================================================================
  // CHECKLISTS, IMPACT ALERTS, NOTIFICATIONS
  // =========================================================================
  app.post(
    '/api/rooms/:roomId/checklists',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (ctx.member.membershipStatus !== 'active' || ctx.member.role === 'treasurer') {
        res.status(403).json({ error: 'Anda tidak memiliki izin menambah checklist operasional.' });
        return;
      }

      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      if (!title) {
        res.status(400).json({ error: 'Judul checklist wajib diisi.' });
        return;
      }

      const item: OperationalChecklist = {
        id: `chk-${Date.now()}`,
        title,
        category: typeof req.body?.category === 'string' ? req.body.category : 'Operasional',
        divisionId: typeof req.body?.divisionId === 'string' ? req.body.divisionId : ctx.member.divisionId,
        picId: typeof req.body?.picId === 'string' ? req.body.picId : ctx.member.id,
        location: typeof req.body?.location === 'string' ? req.body.location : 'Venue',
        status: 'Belum Selesai',
        isCritical: Boolean(req.body?.isCritical),
        notes: typeof req.body?.notes === 'string' ? req.body.notes : '',
      };

      ctx.room.checklists.unshift(item);
      addActivityLog(
        ctx.room,
        ctx.member,
        'Checklist',
        'Menambah Checklist Baru',
        `"${title}" ditambahkan oleh ${ctx.member.name}.`
      );
      await saveRoom(ctx.room);
      res.status(201).json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/checklists/:chkId/toggle',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (ctx.member.membershipStatus !== 'active') {
        res.status(403).json({ error: 'Akses terbatas.' });
        return;
      }

      const chk = ctx.room.checklists.find((c) => c.id === req.params.chkId);
      if (!chk) {
        res.status(404).json({ error: 'Checklist tidak ditemukan.' });
        return;
      }

      const next = chk.status === 'Selesai' ? 'Belum Selesai' : 'Selesai';
      chk.status = next;
      chk.completedAt = next === 'Selesai' ? new Date().toISOString() : undefined;
      chk.completedBy = next === 'Selesai' ? ctx.member.name : undefined;
      addActivityLog(ctx.room, ctx.member, 'Checklist', 'Memperbarui Checklist', `"${chk.title}" -> ${next}.`);
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.patch(
    '/api/rooms/:roomId/impact-alerts/:alertId',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      if (ctx.member.membershipStatus !== 'active') {
        res.status(403).json({ error: 'Akses terbatas.' });
        return;
      }

      const alert = ctx.room.impactAlerts.find((a) => a.id === req.params.alertId);
      if (!alert) {
        res.status(404).json({ error: 'Impact Alert tidak ditemukan.' });
        return;
      }
      if (req.body?.status) {
        alert.status = req.body.status;
        alert.acknowledgedAt = new Date().toISOString();
        alert.acknowledgedBy = ctx.member.name;
      }
      if (typeof req.body?.notes === 'string') {
        alert.notes = req.body.notes;
      }
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  app.post(
    '/api/rooms/:roomId/notifications/read-all',
    requireAuth,
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const ctx = await getRoomAndMember(req.params.roomId, req.authAccount!.id);
      if (!ctx) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      ctx.room.notifications.forEach((n) => {
        n.isRead = true;
      });
      await saveRoom(ctx.room);
      res.json(buildFilteredRoomState(ctx.room, ctx.member));
    })
  );

  // API JSON Error Handler
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('EVORA API error:', err);
    if (isSupabaseConfigured()) {
      const diagnosed = classifySupabaseError(err);
      res.status(500).json({ error: diagnosed.message, code: diagnosed.code });
      return;
    }
    res.status(500).json({ error: 'Terjadi kesalahan pada server EVORA.' });
  });

  return app;
}
