-- ============================================================================
-- EVORA Platform — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Jalankan seluruh script ini satu kali di Supabase -> SQL Editor -> Run
-- ============================================================================

-- 1. Tabel Akun Pengguna
CREATE TABLE IF NOT EXISTS public.evora_accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '-',
  student_id TEXT NOT NULL DEFAULT '-',
  password_salt TEXT,
  password_hash TEXT,
  is_demo_account BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_evora_accounts_email_lower
  ON public.evora_accounts (LOWER(email));

-- 2. Tabel Session Login (Bearer Token Terenkripsi Hash)
CREATE TABLE IF NOT EXISTS public.evora_sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES public.evora_accounts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_evora_sessions_account_id
  ON public.evora_sessions (account_id);

CREATE INDEX IF NOT EXISTS idx_evora_sessions_expires_at
  ON public.evora_sessions (expires_at);

-- 3. Tabel Event Rooms (Terisolasi per Room)
CREATE TABLE IF NOT EXISTS public.evora_rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  event_date TEXT,
  venue TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Persiapan',
  day_mode_active BOOLEAN NOT NULL DEFAULT FALSE,
  invite_tokens TEXT[] NOT NULL DEFAULT '{}',
  member_ids TEXT[] NOT NULL DEFAULT '{}',
  event_info JSONB NOT NULL,
  users JSONB NOT NULL DEFAULT '[]'::jsonb,
  divisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  rundown JSONB NOT NULL DEFAULT '[]'::jsonb,
  impact_alerts JSONB NOT NULL DEFAULT '[]'::jsonb,
  operational_updates JSONB NOT NULL DEFAULT '[]'::jsonb,
  budget JSONB NOT NULL DEFAULT '[]'::jsonb,
  shifts JSONB NOT NULL DEFAULT '[]'::jsonb,
  handovers JSONB NOT NULL DEFAULT '[]'::jsonb,
  incidents JSONB NOT NULL DEFAULT '[]'::jsonb,
  announcements JSONB NOT NULL DEFAULT '[]'::jsonb,
  checklists JSONB NOT NULL DEFAULT '[]'::jsonb,
  activity_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  notifications JSONB NOT NULL DEFAULT '[]'::jsonb,
  invitation_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  join_requests JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_evora_rooms_invite_tokens
  ON public.evora_rooms USING GIN (invite_tokens);

CREATE INDEX IF NOT EXISTS idx_evora_rooms_member_ids
  ON public.evora_rooms USING GIN (member_ids);

-- ============================================================================
-- Keamanan: Aktifkan Row Level Security (RLS) pada semua tabel.
-- Tanpa policy publik, akses langsung dari browser/anon key ditolak otomatis.
-- Hanya backend server EVORA (memakai SUPABASE_SERVICE_ROLE_KEY) yang bisa
-- membaca & menulis data setelah memverifikasi sesi dan RBAC panitia.
-- ============================================================================
ALTER TABLE public.evora_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evora_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evora_rooms ENABLE ROW LEVEL SECURITY;

-- Pastikan hanya service_role (backend server EVORA) yang punya izin akses tabel,
-- terutama jika opsi "Grant API access to new tables automatically" tidak dicentang saat buat project.
REVOKE ALL ON TABLE public.evora_accounts, public.evora_sessions, public.evora_rooms FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON TABLE public.evora_accounts, public.evora_sessions, public.evora_rooms TO service_role;

-- Segarkan cache Data API Supabase agar tabel langsung terbaca
NOTIFY pgrst, 'reload schema';
