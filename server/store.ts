import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ActivityLog,
  Announcement,
  AppNotification,
  AuthAccount,
  BudgetItem,
  Division,
  EventInfo,
  EventRoomData,
  ImpactAlert,
  Incident,
  InvitationLink,
  JoinRequest,
  OperationalChecklist,
  OperationalUpdate,
  RundownItem,
  Shift,
  ShiftHandover,
  Task,
  UserProfile,
} from '../src/types/index.ts';
import { initialAuthAccounts, initialRooms } from '../src/data/initialData.ts';

interface PersistedStore {
  version: number;
  accounts: AuthAccount[];
  rooms: EventRoomData[];
}

interface SessionRecord {
  tokenHash: string;
  accountId: string;
  expiresAt: number;
}

interface AccountRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  student_id: string;
  password_salt: string | null;
  password_hash: string | null;
  is_demo_account: boolean;
  created_at: string;
}

interface SessionRow {
  token_hash: string;
  account_id: string;
  created_at: string;
  expires_at: string;
}

interface RoomRow {
  id: string;
  name: string;
  event_date: string | null;
  venue: string;
  status: EventInfo['status'];
  day_mode_active: boolean;
  invite_tokens: string[];
  member_ids: string[];
  event_info: EventInfo;
  users: UserProfile[];
  divisions: Division[];
  tasks: Task[];
  rundown: RundownItem[];
  impact_alerts: ImpactAlert[];
  operational_updates: OperationalUpdate[];
  budget: BudgetItem[];
  shifts: Shift[];
  handovers: ShiftHandover[];
  incidents: Incident[];
  announcements: Announcement[];
  checklists: OperationalChecklist[];
  activity_logs: ActivityLog[];
  notifications: AppNotification[];
  invitation_links: InvitationLink[];
  join_requests: JoinRequest[];
  updated_at: string;
}

const STORE_PATH = path.resolve(process.cwd(), '.evora-store.json');
const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

let cachedSupabase: SupabaseClient | null = null;
let seedPromise: Promise<void> | null = null;
let seededDone = false;

let localStoreCache: PersistedStore | null = null;
const localSessions = new Map<string, SessionRecord>();

export function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured || FALLBACK_SESSION_SECRET;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

export function classifySupabaseError(err: unknown): { code: string; message: string; detail: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown Supabase error');
  const lower = raw.toLowerCase();

  if (lower.includes('supabase.com/dashboard') || lower.includes('invalid supabase_url')) {
    return {
      code: 'INVALID_SUPABASE_URL',
      message:
        'SUPABASE_URL di Vercel keliru (harus Project URL seperti https://xxxx.supabase.co dari Settings -> Data API, bukan link dashboard).',
      detail: raw,
    };
  }
  if (lower.includes('invalid api key') || lower.includes('jwt') || lower.includes('401')) {
    return {
      code: 'INVALID_SUPABASE_KEY',
      message:
        'SUPABASE_SERVICE_ROLE_KEY di Vercel tidak valid (pastikan menggunakan Secret key sb_secret_..., bukan Publishable key).',
      detail: raw,
    };
  }
  if (
    lower.includes('could not find the table') ||
    lower.includes('does not exist') ||
    lower.includes('42p01') ||
    lower.includes('pgrst205')
  ) {
    return {
      code: 'TABLES_NOT_FOUND',
      message:
        'Tabel EVORA belum dibuat atau belum terbaca di Supabase. Jalankan ulang file supabase/schema.sql di Supabase SQL Editor.',
      detail: raw,
    };
  }
  if (lower.includes('permission denied') || lower.includes('42501') || lower.includes('row-level security')) {
    return {
      code: 'PERMISSION_DENIED',
      message:
        'Izin akses tabel Supabase untuk service_role belum aktif. Jalankan ulang supabase/schema.sql terbaru di Supabase SQL Editor.',
      detail: raw,
    };
  }
  if (lower.includes('fetch failed') || lower.includes('enotfound') || lower.includes('econnrefused')) {
    return {
      code: 'NETWORK_OR_URL_ERROR',
      message:
        'Server Vercel gagal menghubungi alamat SUPABASE_URL. Periksa kembali penulisan SUPABASE_URL di Vercel (harus https://xxxx.supabase.co).',
      detail: raw,
    };
  }
  return {
    code: 'SUPABASE_ERROR',
    message: `Koneksi database Supabase bermasalah: ${raw}`,
    detail: raw,
  };
}

function getSupabase(): SupabaseClient {
  if (cachedSupabase) return cachedSupabase;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.');
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('INVALID SUPABASE_URL: format URL tidak valid.');
  }
  if (parsed.hostname === 'supabase.com' || parsed.pathname.includes('/dashboard')) {
    throw new Error('INVALID SUPABASE_URL: memakai link supabase.com/dashboard, seharusnya https://<project-ref>.supabase.co.');
  }
  cachedSupabase = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return cachedSupabase;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function accountToRow(account: AuthAccount): AccountRow {
  return {
    id: account.id,
    name: account.name,
    email: account.email.toLowerCase(),
    phone: account.phone || '-',
    student_id: account.studentId || '-',
    password_salt: account.passwordSalt ?? null,
    password_hash: account.passwordHash ?? null,
    is_demo_account: Boolean(account.isDemoAccount),
    created_at: account.createdAt || new Date().toISOString(),
  };
}

function rowToAccount(row: AccountRow): AuthAccount {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    studentId: row.student_id,
    passwordSalt: row.password_salt ?? undefined,
    passwordHash: row.password_hash ?? undefined,
    isDemoAccount: Boolean(row.is_demo_account),
    createdAt: row.created_at,
  };
}

function roomToRow(room: EventRoomData): RoomRow {
  return {
    id: room.id,
    name: room.eventInfo.name,
    event_date: room.eventInfo.eventDate,
    venue: room.eventInfo.venue,
    status: room.eventInfo.status,
    day_mode_active: Boolean(room.eventInfo.dayModeActive),
    invite_tokens: room.invitationLinks.map((l) => l.token),
    member_ids: room.users.map((u) => u.id),
    event_info: room.eventInfo,
    users: room.users,
    divisions: room.divisions,
    tasks: room.tasks,
    rundown: room.rundown,
    impact_alerts: room.impactAlerts,
    operational_updates: room.operationalUpdates,
    budget: room.budget,
    shifts: room.shifts,
    handovers: room.handovers,
    incidents: room.incidents,
    announcements: room.announcements,
    checklists: room.checklists,
    activity_logs: room.activityLogs,
    notifications: room.notifications,
    invitation_links: room.invitationLinks,
    join_requests: room.joinRequests,
    updated_at: new Date().toISOString(),
  };
}

function rowToRoom(row: RoomRow): EventRoomData {
  return {
    id: row.id,
    eventInfo: row.event_info,
    users: row.users || [],
    divisions: row.divisions || [],
    tasks: row.tasks || [],
    rundown: row.rundown || [],
    impactAlerts: row.impact_alerts || [],
    operationalUpdates: row.operational_updates || [],
    budget: row.budget || [],
    shifts: row.shifts || [],
    handovers: row.handovers || [],
    incidents: row.incidents || [],
    announcements: row.announcements || [],
    checklists: row.checklists || [],
    activityLogs: row.activity_logs || [],
    notifications: row.notifications || [],
    invitationLinks: row.invitation_links || [],
    joinRequests: row.join_requests || [],
  };
}

function loadLocalStore(): PersistedStore {
  if (localStoreCache) return localStoreCache;
  if (process.env.VERCEL === '1') {
    throw new Error(
      'Konfigurasi Supabase (SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY) belum diatur di Environment Variables Vercel.'
    );
  }
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedStore;
      if (parsed && parsed.version === 2 && Array.isArray(parsed.rooms) && Array.isArray(parsed.accounts)) {
        localStoreCache = parsed;
        return localStoreCache;
      }
    } catch (err) {
      console.error('Failed to read local store, resetting to default seed:', err);
    }
  }
  const initial: PersistedStore = {
    version: 2,
    accounts: deepClone(initialAuthAccounts),
    rooms: deepClone(initialRooms),
  };
  saveLocalStore(initial);
  localStoreCache = initial;
  return localStoreCache;
}

function saveLocalStore(data: PersistedStore): void {
  localStoreCache = data;
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export async function ensureSeeded(): Promise<void> {
  if (!isSupabaseConfigured()) {
    loadLocalStore();
    return;
  }
  if (seededDone) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const sb = getSupabase();

    const { data: existingAccounts, error: accCheckErr } = await sb
      .from('evora_accounts')
      .select('id')
      .limit(1);

    if (accCheckErr) {
      throw new Error(`Supabase evora_accounts error: ${accCheckErr.message}`);
    }

    if (!existingAccounts || existingAccounts.length === 0) {
      const accountRows = initialAuthAccounts.map(accountToRow);
      const { error: seedAccErr } = await sb
        .from('evora_accounts')
        .upsert(accountRows, { onConflict: 'id', ignoreDuplicates: true });
      if (seedAccErr) {
        throw new Error(`Gagal seed evora_accounts: ${seedAccErr.message}`);
      }
    }

    const { data: existingRooms, error: roomCheckErr } = await sb
      .from('evora_rooms')
      .select('id')
      .limit(1);

    if (roomCheckErr) {
      throw new Error(`Supabase evora_rooms error: ${roomCheckErr.message}`);
    }

    if (!existingRooms || existingRooms.length === 0) {
      const roomRows = initialRooms.map((r) => roomToRow(deepClone(r)));
      const { error: seedRoomErr } = await sb
        .from('evora_rooms')
        .upsert(roomRows, { onConflict: 'id', ignoreDuplicates: true });
      if (seedRoomErr) {
        throw new Error(`Gagal seed evora_rooms: ${seedRoomErr.message}`);
      }
    }

    seededDone = true;
  })().catch((err) => {
    seedPromise = null;
    throw err;
  });

  return seedPromise;
}

export async function listDemoAccounts(): Promise<AuthAccount[]> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    return loadLocalStore().accounts.filter((a) => a.isDemoAccount);
  }
  const sb = getSupabase();
  const { data, error } = await sb
    .from('evora_accounts')
    .select('*')
    .eq('is_demo_account', true)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as AccountRow[]).map(rowToAccount);
}

export async function findAccountById(id: string): Promise<AuthAccount | null> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    return loadLocalStore().accounts.find((a) => a.id === id) || null;
  }
  const sb = getSupabase();
  const { data, error } = await sb.from('evora_accounts').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToAccount(data as AccountRow) : null;
}

export async function findAccountByEmail(email: string): Promise<AuthAccount | null> {
  await ensureSeeded();
  const normalized = email.trim().toLowerCase();
  if (!isSupabaseConfigured()) {
    return loadLocalStore().accounts.find((a) => a.email.toLowerCase() === normalized) || null;
  }
  const sb = getSupabase();
  const { data, error } = await sb.from('evora_accounts').select('*').eq('email', normalized).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToAccount(data as AccountRow) : null;
}

export async function createAccount(account: AuthAccount): Promise<AuthAccount> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    const store = loadLocalStore();
    if (store.accounts.some((a) => a.email.toLowerCase() === account.email.toLowerCase())) {
      throw new Error('EMAIL_EXISTS');
    }
    store.accounts.push(account);
    saveLocalStore(store);
    return account;
  }
  const sb = getSupabase();
  const { data, error } = await sb
    .from('evora_accounts')
    .insert(accountToRow(account))
    .select('*')
    .single();
  if (error) {
    if (error.code === '23505') {
      throw new Error('EMAIL_EXISTS');
    }
    throw new Error(error.message);
  }
  return rowToAccount(data as AccountRow);
}

export async function createSession(token: string, accountId: string, ttlMs: number): Promise<void> {
  const tokenHash = hashSessionToken(token);
  const expiresAt = Date.now() + ttlMs;
  if (!isSupabaseConfigured()) {
    localSessions.set(tokenHash, { tokenHash, accountId, expiresAt });
    return;
  }
  await ensureSeeded();
  const sb = getSupabase();
  const { error } = await sb.from('evora_sessions').insert({
    token_hash: tokenHash,
    account_id: accountId,
    created_at: new Date().toISOString(),
    expires_at: new Date(expiresAt).toISOString(),
  });
  if (error) throw new Error(error.message);
}

export async function getSession(token: string): Promise<{ accountId: string; expiresAt: number } | null> {
  const tokenHash = hashSessionToken(token);
  if (!isSupabaseConfigured()) {
    const sess = localSessions.get(tokenHash);
    if (!sess) return null;
    if (Date.now() > sess.expiresAt) {
      localSessions.delete(tokenHash);
      return null;
    }
    return { accountId: sess.accountId, expiresAt: sess.expiresAt };
  }
  await ensureSeeded();
  const sb = getSupabase();
  const { data, error } = await sb
    .from('evora_sessions')
    .select('*')
    .eq('token_hash', tokenHash)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as SessionRow;
  const expiresAt = new Date(row.expires_at).getTime();
  if (Date.now() > expiresAt) {
    await sb.from('evora_sessions').delete().eq('token_hash', tokenHash);
    return null;
  }
  return { accountId: row.account_id, expiresAt };
}

export async function deleteSession(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  if (!isSupabaseConfigured()) {
    localSessions.delete(tokenHash);
    return;
  }
  const sb = getSupabase();
  await sb.from('evora_sessions').delete().eq('token_hash', tokenHash);
}

export async function getPrimaryRoom(): Promise<EventRoomData | null> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    return loadLocalStore().rooms[0] || null;
  }
  const sb = getSupabase();
  const { data: primary, error: err1 } = await sb
    .from('evora_rooms')
    .select('*')
    .eq('id', 'evora-room-1')
    .maybeSingle();
  if (err1) throw new Error(err1.message);
  if (primary) return rowToRoom(primary as RoomRow);

  const { data: fallback, error: err2 } = await sb.from('evora_rooms').select('*').limit(1).maybeSingle();
  if (err2) throw new Error(err2.message);
  return fallback ? rowToRoom(fallback as RoomRow) : null;
}

export async function getUserRooms(accountId: string): Promise<EventRoomData[]> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    return loadLocalStore().rooms.filter((r) => r.users.some((u) => u.id === accountId));
  }
  const sb = getSupabase();
  const { data, error } = await sb
    .from('evora_rooms')
    .select('*')
    .contains('member_ids', [accountId]);
  if (error) throw new Error(error.message);
  return (data as RoomRow[]).map(rowToRoom);
}

export async function getRoomById(roomId: string): Promise<EventRoomData | null> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    return loadLocalStore().rooms.find((r) => r.id === roomId) || null;
  }
  const sb = getSupabase();
  const { data, error } = await sb.from('evora_rooms').select('*').eq('id', roomId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToRoom(data as RoomRow) : null;
}

export async function findRoomByInviteToken(token: string): Promise<EventRoomData | null> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    return loadLocalStore().rooms.find((r) => r.invitationLinks.some((l) => l.token === token)) || null;
  }
  const sb = getSupabase();
  const { data, error } = await sb
    .from('evora_rooms')
    .select('*')
    .contains('invite_tokens', [token])
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToRoom(data as RoomRow) : null;
}

export async function insertRoom(room: EventRoomData): Promise<void> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    const store = loadLocalStore();
    store.rooms.push(room);
    saveLocalStore(store);
    return;
  }
  const sb = getSupabase();
  const { error } = await sb.from('evora_rooms').insert(roomToRow(room));
  if (error) throw new Error(error.message);
}

export async function saveRoom(room: EventRoomData): Promise<void> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    const store = loadLocalStore();
    const idx = store.rooms.findIndex((r) => r.id === room.id);
    if (idx !== -1) {
      store.rooms[idx] = room;
    } else {
      store.rooms.push(room);
    }
    saveLocalStore(store);
    return;
  }
  const sb = getSupabase();
  const row = roomToRow(room);
  const { error } = await sb.from('evora_rooms').update(row).eq('id', room.id);
  if (error) throw new Error(error.message);
}

export async function replaceRoom(room: EventRoomData): Promise<void> {
  await ensureSeeded();
  if (!isSupabaseConfigured()) {
    const store = loadLocalStore();
    const idx = store.rooms.findIndex((r) => r.id === room.id);
    if (idx !== -1) {
      store.rooms[idx] = room;
    } else {
      store.rooms.push(room);
    }
    saveLocalStore(store);
    return;
  }
  const sb = getSupabase();
  const { error } = await sb.from('evora_rooms').upsert(roomToRow(room), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}
