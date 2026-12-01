import React, { useEffect, useState } from 'react';
import { InvitePreviewPayload, useEvent } from '../../context/EventContext';
import { formatOfficialEventDate } from '../../utils/dateUtils';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  KeyRound,
  Link2,
  LogOut,
  MapPin,
  Plus,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { UserAvatar } from '../common/UserAvatar';
import { EvoraLogo } from '../common/EvoraLogo';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { RoomLinkCard } from '../common/RoomLinkCard';
import { MemberJourneyStage, MemberStatusStepper } from '../common/MemberStatusStepper';

interface AuthViewProps {
  inviteToken?: string | null;
  onClearInviteToken?: () => void;
  onOpenInviteToken?: (token: string) => void;
  wizardHold?: boolean;
  onSetWizardHold?: (hold: boolean) => void;
}

const WIZARD_STEPS = [
  { num: 1, label: 'Mulai' },
  { num: 2, label: 'Daftar / Masuk' },
  { num: 3, label: 'Buat Event Room' },
  { num: 4, label: 'Room Link' },
] as const;

const WizardStepper: React.FC<{ currentStep: 1 | 2 | 3 | 4 }> = ({ currentStep }) => {
  return (
    <nav aria-label="Tahapan Membuat Event Room" className="w-full max-w-2xl mx-auto">
      <ol className="grid grid-cols-4 gap-2 sm:gap-3">
        {WIZARD_STEPS.map((step) => {
          const isDone = step.num < currentStep;
          const isCurrent = step.num === currentStep;
          return (
            <li key={step.num} className="flex flex-col items-center text-center gap-1.5">
              <div className="w-full flex items-center">
                <div
                  className={`h-1 flex-1 rounded-full ${
                    step.num === 1
                      ? 'bg-transparent'
                      : step.num <= currentStep
                      ? 'bg-[#21C7A8]'
                      : 'bg-slate-200'
                  }`}
                />
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-semibold shrink-0 evora-transition ${
                    isDone
                      ? 'bg-[#21C7A8] text-white shadow-[0_2px_8px_rgba(33,199,168,0.28)]'
                      : isCurrent
                      ? 'bg-[#6D5DFB] text-white shadow-[0_2px_10px_rgba(109,93,251,0.34)]'
                      : 'bg-white text-[#6B7280] border border-slate-200'
                  }`}
                >
                  {isDone ? <Check className="w-4 h-4" /> : step.num}
                </span>
                <div
                  className={`h-1 flex-1 rounded-full ${
                    step.num === 4
                      ? 'bg-transparent'
                      : step.num < currentStep
                      ? 'bg-[#21C7A8]'
                      : 'bg-slate-200'
                  }`}
                />
              </div>
              <span
                className={`text-[11px] sm:text-[12px] leading-tight ${
                  isCurrent
                    ? 'font-semibold text-[#111827]'
                    : isDone
                    ? 'font-semibold text-[#0B7F6B]'
                    : 'font-medium text-[#6B7280]'
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export const AuthView: React.FC<AuthViewProps> = ({
  inviteToken,
  onClearInviteToken,
  onOpenInviteToken,
  wizardHold = false,
  onSetWizardHold,
}) => {
  const {
    authAccount,
    demoAccounts,
    rooms,
    eventInfo,
    divisions,
    invitationLinks,
    currentUser,
    limitedAccess,
    signIn,
    signUp,
    demoSignIn,
    signOut,
    createRoom,
    switchRoom,
    inspectInviteToken,
    submitJoinRequest,
    showToast,
  } = useEvent();

  // 4-step wizard state
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [wizardIntent, setWizardIntent] = useState<'create' | 'signin'>('create');
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [showDemoPicker, setShowDemoPicker] = useState(false);

  // Auth form state
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [studentId, setStudentId] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Invite preview & join request state
  const [inviteData, setInviteData] = useState<InvitePreviewPayload | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [preferredDivisionId, setPreferredDivisionId] = useState('');
  const [joinNote, setJoinNote] = useState('');
  const [joinPhone, setJoinPhone] = useState('');
  const [joinStudentId, setJoinStudentId] = useState('');
  const [joinSubmitted, setJoinSubmitted] = useState(false);
  const [manualInviteToken, setManualInviteToken] = useState('');
  const [manualTokenError, setManualTokenError] = useState<string | null>(null);

  // Step 3 Create Event Room form state
  const [roomName, setRoomName] = useState('');
  const [roomDate, setRoomDate] = useState('2026-11-20');
  const [roomVenue, setRoomVenue] = useState('');
  const [roomCity, setRoomCity] = useState('Jakarta');
  const [roomTagline, setRoomTagline] = useState('');
  const [roomErrors, setRoomErrors] = useState<{ name?: string; venue?: string; form?: string }>({});

  const loadInvite = async (token: string) => {
    setInviteLoading(true);
    setInviteError(null);
    const res = await inspectInviteToken(token);
    setInviteLoading(false);
    if (!res.ok || !res.data) {
      setInviteError(res.error || 'Tautan undangan tidak ditemukan.');
      setInviteData(null);
      return;
    }
    setInviteData(res.data);
    setPreferredDivisionId(res.data.invite.defaultDivisionId || res.data.divisions[0]?.id || '');
  };

  useEffect(() => {
    if (inviteToken) {
      loadInvite(inviteToken);
    } else {
      setInviteData(null);
    }
  }, [inviteToken, authAccount?.id]);

  // Keep wizard step synchronized after login
  useEffect(() => {
    if (authAccount && !inviteToken && !limitedAccess) {
      if (wizardStep === 4 && invitationLinks.length > 0) return;
      if (rooms.length === 0 || wizardHold) {
        if (wizardStep < 3) {
          setWizardStep(3);
        }
      }
    } else if (!authAccount && wizardStep > 2) {
      setWizardStep(1);
    }
  }, [authAccount, inviteToken, limitedAccess, rooms.length, wizardHold, wizardStep, invitationLinks.length]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setAuthError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!email.includes('@')) {
      setAuthError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setAuthError('Kata sandi minimal 6 karakter.');
      return;
    }

    const shouldHoldCreate = !inviteToken && wizardIntent === 'create';
    if (shouldHoldCreate) {
      onSetWizardHold?.(true);
    }

    setIsSubmitting(true);
    const res =
      mode === 'login'
        ? await signIn(email, password)
        : await signUp({ name, email, password, phone, studentId });
    setIsSubmitting(false);

    if (!res.ok) {
      if (shouldHoldCreate) onSetWizardHold?.(false);
      setAuthError(res.error || 'Autentikasi gagal.');
      return;
    }

    if (shouldHoldCreate) {
      setWizardStep(3);
    }
  };

  const handleDemoSignIn = async (userId: string) => {
    setAuthError(null);
    const shouldHoldCreate = !inviteToken && wizardIntent === 'create' && wizardStep === 2;
    if (shouldHoldCreate) {
      onSetWizardHold?.(true);
    }
    setIsSubmitting(true);
    const res = await demoSignIn(userId);
    setIsSubmitting(false);
    if (!res.ok) {
      if (shouldHoldCreate) onSetWizardHold?.(false);
      setAuthError(res.error || 'Gagal masuk ke akun demo.');
      return;
    }
    if (shouldHoldCreate) {
      setWizardStep(3);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteToken) return;
    setInviteError(null);
    if (!joinNote.trim()) {
      setInviteError('Tuliskan pengalaman atau alasan bergabung Anda.');
      return;
    }
    setIsSubmitting(true);
    const res = await submitJoinRequest(inviteToken, {
      preferredDivisionId,
      note: joinNote,
      phone: joinPhone || authAccount?.phone,
      studentId: joinStudentId || authAccount?.studentId,
    });
    setIsSubmitting(false);
    if (!res.ok) {
      setInviteError(res.error || 'Gagal mengajukan permintaan bergabung.');
      return;
    }
    setJoinSubmitted(true);
    await loadInvite(inviteToken);
  };

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { name?: string; venue?: string; form?: string } = {};
    if (!roomName.trim()) {
      errs.name = 'Nama acara wajib diisi.';
    }
    if (!roomVenue.trim()) {
      errs.venue = 'Venue / lokasi acara wajib diisi.';
    }
    if (Object.keys(errs).length > 0) {
      setRoomErrors(errs);
      return;
    }
    setRoomErrors({});
    onSetWizardHold?.(true);
    setIsSubmitting(true);
    const res = await createRoom({
      name: roomName.trim(),
      venue: roomVenue.trim(),
      eventDate: roomDate || null,
      startTime: '08:00',
      endTime: '17:00',
      city: roomCity.trim() || 'Jakarta',
      tagline: roomTagline.trim() || undefined,
    });
    setIsSubmitting(false);
    if (!res.ok) {
      setRoomErrors({ form: res.error || 'Gagal membuat Event Room.' });
      return;
    }
    setWizardStep(4);
  };

  const extractTokenFromInput = (rawInput: string) => {
    const raw = rawInput.trim();
    if (!raw) return '';
    if (raw.includes('invite=')) {
      try {
        return new URL(raw).searchParams.get('invite') || raw;
      } catch {
        const match = raw.match(/invite=([^&\s]+)/);
        return match ? decodeURIComponent(match[1]) : raw;
      }
    }
    return raw;
  };

  const handleManualTokenGo = (e: React.FormEvent) => {
    e.preventDefault();
    const token = extractTokenFromInput(manualInviteToken);
    if (!token) {
      setManualTokenError('Masukkan token atau tempel Room Link terlebih dahulu.');
      return;
    }
    setManualTokenError(null);
    if (onOpenInviteToken) {
      onOpenInviteToken(token);
    } else {
      const url = new URL(window.location.href);
      url.searchParams.set('invite', token);
      window.history.replaceState({}, '', url.toString());
      loadInvite(token);
    }
  };

  const featuredDemoOrder = [
    'usr-1',
    'usr-2',
    'usr-3',
    'usr-15',
    'usr-9',
    'usr-16',
    'usr-17',
  ];
  const featuredDemos = featuredDemoOrder
    .map((id) => demoAccounts.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  // =========================================================================
  // CASE A: Accepted-Unassigned Limited Gate
  // =========================================================================
  if (authAccount && limitedAccess && currentUser && !inviteToken && !wizardHold) {
    return (
      <div className="min-h-screen bg-[#F7F8FC] text-[#111827] flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3">
          <EvoraLogo variant="light" size="sm" />
          <div className="flex items-center gap-3">
            {rooms.length > 1 && (
              <select
                value={eventInfo?.id || ''}
                onChange={(e) => switchRoom(e.target.value)}
                aria-label="Pilih Event Room"
                className="text-[13px] px-3 py-1.5 evora-input font-medium"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            )}
            <Button variant="outline" size="sm" onClick={signOut} leftIcon={<LogOut className="w-4 h-4" />}>
              Keluar
            </Button>
          </div>
        </header>

        <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 space-y-6">
          <Card className="space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-full bg-[#FEF3C7] border border-[#B45309]/25 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-[#B45309]" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B45309] bg-[#FEF3C7] border border-[#B45309]/25 px-3 py-1 rounded-full">
                  Accepted-Unassigned · Akses Terbatas
                </span>
                <h1 className="text-[22px] sm:text-[28px] leading-[32px] sm:leading-[36px] font-semibold text-[#111827] mt-2">
                  Halo, {currentUser.name}
                </h1>
                <p className="text-[14px] text-[#374151] mt-1 leading-[22px]">
                  Permintaan bergabung Anda ke Event Room <strong>{eventInfo?.name}</strong> telah disetujui.
                  Saat ini Anda berstatus <strong>Accepted-Unassigned</strong> sehingga modul tugas, rundown, anggaran, shift, dan pelaporan belum terbuka sampai Event Leader menetapkan peran dan divisi Anda.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider mb-2">
                Alur Status Keanggotaan
              </p>
              <MemberStatusStepper currentStage="accepted_unassigned" />
            </div>

            {eventInfo && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-[13px]">
                <div className="p-3.5 rounded-[12px] bg-[#F7F8FC]">
                  <p className="text-[12px] text-[#6B7280]">Event Room</p>
                  <p className="font-semibold text-[#111827] mt-0.5">{eventInfo.name}</p>
                </div>
                <div className="p-3.5 rounded-[12px] bg-[#F7F8FC]">
                  <p className="text-[12px] text-[#6B7280]">Tanggal Resmi</p>
                  <p className="font-semibold text-[#111827] mt-0.5">
                    {formatOfficialEventDate(eventInfo.eventDate, false)}
                  </p>
                </div>
                <div className="p-3.5 rounded-[12px] bg-[#F7F8FC]">
                  <p className="text-[12px] text-[#6B7280]">Lokasi</p>
                  <p className="font-semibold text-[#111827] mt-0.5">{eventInfo.venue}</p>
                </div>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-[18px] font-semibold text-[#111827]">Struktur Divisi Event Ini</h2>
            <p className="text-[12px] text-[#6B7280] mt-0.5 mb-4">
              Ringkasan publik divisi yang beroperasi di Event Room.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {divisions.map((div) => (
                <div key={div.id} className="p-4 rounded-[12px] bg-[#F7F8FC] border border-slate-100">
                  <p className="text-[14px] font-semibold text-[#111827]">{div.name}</p>
                  <p className="text-[12px] text-[#6B7280] mt-1 leading-relaxed">{div.description}</p>
                </div>
              ))}
            </div>
          </Card>
        </main>
      </div>
    );
  }

  // =========================================================================
  // CASE B: Invite Link Page (Safe Preview -> Login -> Join Request)
  // =========================================================================
  if (inviteToken) {
    const caller = inviteData?.callerStatus;
    const isPending = Boolean(caller?.hasPendingRequest || joinSubmitted);
    const hasRejectedHistory = Boolean(
      caller && caller.requests.length > 0 && caller.requests[0].status === 'Ditolak'
    );
    const journeyStage: MemberJourneyStage = caller?.isMember
      ? caller.membershipStatus === 'accepted_unassigned'
        ? 'accepted_unassigned'
        : 'active'
      : isPending
      ? 'pending'
      : hasRejectedHistory
      ? 'decision_rejected'
      : 'prospective';

    return (
      <div className="min-h-screen bg-[#F7F8FC] text-[#111827] flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3">
          <EvoraLogo variant="light" size="sm" />
          <div className="flex items-center gap-2.5 sm:gap-3">
            {authAccount && (
              <div className="flex items-center gap-2 text-[13px] min-w-0">
                <UserAvatar name={authAccount.name} size="sm" />
                <span
                  title={authAccount.name}
                  className="font-semibold text-[#111827] truncate max-w-[120px] sm:max-w-[180px]"
                >
                  {authAccount.name}
                </span>
              </div>
            )}
            {onClearInviteToken && (
              <Button
                variant="secondary"
                size="sm"
                onClick={onClearInviteToken}
                leftIcon={<ArrowLeft className="w-4 h-4" />}
              >
                {authAccount && rooms.length > 0 ? 'Kembali ke Workspace' : 'Kembali'}
              </Button>
            )}
            {authAccount && (
              <Button variant="outline" size="sm" onClick={signOut} leftIcon={<LogOut className="w-4 h-4" />}>
                Keluar
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-6">
          <Card className="space-y-5">
            {inviteLoading ? (
              <p className="text-[14px] text-[#6B7280]">Memeriksa tautan Event Room...</p>
            ) : inviteError && !inviteData ? (
              <div className="space-y-4">
                <div className="p-4 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[13px] text-[#DC2626]">
                  {inviteError}
                </div>
                {onClearInviteToken && (
                  <Button variant="primary" size="md" onClick={onClearInviteToken}>
                    Kembali ke Halaman Awal
                  </Button>
                )}
              </div>
            ) : inviteData ? (
              <>
                <div className="border-b border-slate-100 pb-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0B7F6B] bg-[#E6F8F4] border border-[#21C7A8]/35 px-3 py-1 rounded-full">
                      Undangan Event Room Aman
                    </span>
                    <span className="text-[12px] text-[#6B7280]">{inviteData.invite.label}</span>
                  </div>
                  <h1 className="text-[24px] sm:text-[28px] leading-[32px] sm:leading-[36px] font-semibold text-[#111827]">
                    {inviteData.room.name}
                  </h1>
                  <div className="flex flex-wrap gap-4 text-[13px] text-[#374151]">
                    <span className="flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-[#5B4AE8]" />
                      Penyelenggara:{' '}
                      <strong className="text-[#111827]">
                        {inviteData.room.organizerName || 'Event Leader'}
                      </strong>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="w-4 h-4 text-[#5B4AE8]" />
                      {formatOfficialEventDate(inviteData.room.eventDate, false)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#0B7F6B]" />
                      {inviteData.room.venue}
                    </span>
                  </div>
                </div>

                {/* Slide 5 Member Journey Stepper */}
                <div>
                  <p className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider mb-2">
                    Tahapan Bergabung Panitia
                  </p>
                  <MemberStatusStepper currentStage={journeyStage} />
                </div>

                {!inviteData.invite.isActive ? (
                  <div className="p-4 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[13px] text-[#DC2626]">
                    Room Link ini sudah ditutup atau dicabut oleh Event Leader.
                  </div>
                ) : !authAccount ? (
                  <div className="pt-2 border-t border-slate-100 space-y-4">
                    <div className="p-4 rounded-[12px] bg-[#6D5DFB]/[0.06] border border-[#6D5DFB]/20 text-[13px] text-[#111827]">
                      <strong>Masuk atau daftar terlebih dahulu</strong> untuk mengirim permintaan bergabung ke{' '}
                      <strong>{inviteData.room.name}</strong>.
                    </div>

                    <div className="flex gap-1 bg-[#F7F8FC] p-1 rounded-[12px] text-[13px] max-w-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('register');
                          setAuthError(null);
                        }}
                        className={`flex-1 py-2 rounded-[10px] font-semibold cursor-pointer evora-transition ${
                          mode === 'register'
                            ? 'bg-white text-[#6D5DFB] shadow-xs'
                            : 'text-[#6B7280] hover:text-[#111827]'
                        }`}
                      >
                        Daftar Akun
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setAuthError(null);
                        }}
                        className={`flex-1 py-2 rounded-[10px] font-semibold cursor-pointer evora-transition ${
                          mode === 'login'
                            ? 'bg-white text-[#6D5DFB] shadow-xs'
                            : 'text-[#6B7280] hover:text-[#111827]'
                        }`}
                      >
                        Masuk
                      </button>
                    </div>

                    {authError && (
                      <div className="p-3 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[13px] text-[#DC2626]">
                        {authError}
                      </div>
                    )}

                    <form onSubmit={handleAuthSubmit} className="space-y-3.5 text-[13px]">
                      {mode === 'register' && (
                        <div>
                          <label htmlFor="inv-auth-name" className="font-semibold text-[#111827] block mb-1.5">
                            Nama Lengkap *
                          </label>
                          <input
                            id="inv-auth-name"
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Contoh: Bagas Prakoso"
                            className="w-full px-3.5 py-2.5 evora-input"
                          />
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="inv-auth-email" className="font-semibold text-[#111827] block mb-1.5">
                            Email *
                          </label>
                          <input
                            id="inv-auth-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="nama@kampus.ac.id"
                            className="w-full px-3.5 py-2.5 evora-input"
                          />
                        </div>
                        <div>
                          <label htmlFor="inv-auth-pass" className="font-semibold text-[#111827] block mb-1.5">
                            Kata Sandi *
                          </label>
                          <input
                            id="inv-auth-pass"
                            type="password"
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimal 6 karakter"
                            className="w-full px-3.5 py-2.5 evora-input"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        {demoAccounts.find((a) => a.id === 'usr-17') && (
                          <button
                            type="button"
                            onClick={() => handleDemoSignIn('usr-17')}
                            className="text-[12px] font-semibold text-[#6D5DFB] hover:underline cursor-pointer"
                          >
                            Uji cepat sebagai Bagas Prakoso (Prospective Member) →
                          </button>
                        )}
                        <Button type="submit" variant="primary" size="md" loading={isSubmitting}>
                          {mode === 'login' ? 'Masuk & Lanjut' : 'Daftar & Lanjut'}
                        </Button>
                      </div>
                    </form>
                  </div>
                ) : caller?.isMember ? (
                  <div className="p-4 rounded-[12px] bg-[#E6F8F4] border border-[#21C7A8]/35 text-[13px] text-[#111827] space-y-2.5">
                    <p className="font-semibold text-[#0B7F6B]">Anda sudah tergabung di Event Room ini.</p>
                    <p>
                      Status keanggotaan:{' '}
                      <strong>
                        {caller.membershipStatus === 'accepted_unassigned'
                          ? 'Accepted-Unassigned (Menunggu penugasan peran)'
                          : 'Active'}
                      </strong>
                    </p>
                    {onClearInviteToken && (
                      <Button variant="primary" size="sm" onClick={onClearInviteToken}>
                        Masuk ke Event Room
                      </Button>
                    )}
                  </div>
                ) : isPending ? (
                  <div className="p-4 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/25 text-[13px] text-[#111827] space-y-1.5">
                    <p className="font-semibold text-[#B45309] flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      Menunggu persetujuan
                    </p>
                    <p className="text-[#374151]">
                      Permintaan bergabung Anda telah dikirim. Setiap akun dibatasi maksimal 1 permintaan
                      pending dalam satu waktu hingga Event Leader mengambil keputusan.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleJoinSubmit} className="space-y-4 text-[13px] pt-2 border-t border-[#E5E7EB]">
                    {caller && caller.requests.some((r) => r.status === 'Ditolak') && (
                      <div className="p-4 rounded-[12px] bg-[#F7F8FC] border border-[#E5E7EB] space-y-1">
                        <p className="font-semibold text-[#111827] flex items-center gap-1.5">
                          <XCircle className="w-4 h-4 text-[#DC2626]" />
                          Riwayat Permintaan Sebelumnya (Ditolak)
                        </p>
                        {caller.requests
                          .filter((r) => r.status === 'Ditolak')
                          .map((r) => (
                            <p key={r.id} className="text-[#374151]">
                              {r.rejectionReason || 'Permintaan ditolak sebelumnya.'}
                            </p>
                          ))}
                        <p className="text-[#0B7F6B] font-semibold pt-1">
                          Anda diperbolehkan mengajukan permintaan ulang melalui formulir di bawah ini.
                        </p>
                      </div>
                    )}

                    {inviteError && (
                      <div className="p-3 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[#DC2626]">
                        {inviteError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="join-div" className="font-semibold text-[#111827] block mb-1.5">
                          Divisi yang Diminati
                        </label>
                        <select
                          id="join-div"
                          value={preferredDivisionId}
                          onChange={(e) => setPreferredDivisionId(e.target.value)}
                          className="w-full px-3 py-2.5 evora-input"
                        >
                          {inviteData.divisions.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="join-phone" className="font-semibold text-[#111827] block mb-1.5">
                          No. WhatsApp
                        </label>
                        <input
                          id="join-phone"
                          type="text"
                          value={joinPhone}
                          onChange={(e) => setJoinPhone(e.target.value)}
                          placeholder={authAccount.phone || '0812...'}
                          className="w-full px-3 py-2.5 evora-input"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="join-nim" className="font-semibold text-[#111827] block mb-1.5">
                        NIM / Identitas Kampus
                      </label>
                      <input
                        id="join-nim"
                        type="text"
                        value={joinStudentId}
                        onChange={(e) => setJoinStudentId(e.target.value)}
                        placeholder={authAccount.studentId || 'Opsional'}
                        className="w-full px-3 py-2.5 evora-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="join-note" className="font-semibold text-[#111827] block mb-1.5">
                        Pengalaman & Alasan Bergabung *
                      </label>
                      <textarea
                        id="join-note"
                        rows={3}
                        required
                        value={joinNote}
                        onChange={(e) => setJoinNote(e.target.value)}
                        placeholder="Tuliskan pengalaman kepanitiaan atau kontribusi yang ingin Anda berikan..."
                        className="w-full px-3 py-2.5 evora-input"
                      />
                    </div>

                    <div className="pt-2 flex justify-end">
                      <Button type="submit" variant="primary" size="md" loading={isSubmitting}>
                        Kirim Permintaan Bergabung
                      </Button>
                    </div>
                  </form>
                )}

                {caller && caller.requests.length > 0 && (
                  <div className="pt-4 border-t border-slate-100 space-y-2">
                    <p className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                      Riwayat Pengajuan Anda di Room Ini
                    </p>
                    <div className="space-y-2">
                      {caller.requests.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between text-[13px] p-3 rounded-[12px] bg-[#F7F8FC]"
                        >
                          <div>
                            <span className="font-semibold text-[#111827]">{r.status}</span>
                            {r.rejectionReason && (
                              <p className="text-[12px] text-[#6B7280] mt-0.5">{r.rejectionReason}</p>
                            )}
                          </div>
                          <span className="text-[12px] text-[#6B7280] tabular-nums">
                            {new Date(r.requestedAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </Card>
        </main>
      </div>
    );
  }

  // =========================================================================
  // CASE C: 4-STEP ENTRY WIZARD (Mulai -> Daftar/Masuk -> Buat Event Room -> Room Link)
  // =========================================================================

  // Determine active visual wizard step
  const activeStep: 1 | 2 | 3 | 4 = authAccount
    ? wizardStep === 4 && invitationLinks.length > 0
      ? 4
      : 3
    : wizardStep === 2
    ? 2
    : 1;

  const latestRoomLink = invitationLinks.find((l) => l.isActive) || invitationLinks[0] || null;

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-[#111827] flex flex-col">
      {/* Top Bar */}
      <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3">
        <EvoraLogo variant="light" size="sm" />
        <div className="flex items-center gap-2.5">
          {authAccount ? (
            <>
              <div className="flex items-center gap-2 text-[13px] min-w-0">
                <UserAvatar name={authAccount.name} size="sm" />
                <span
                  title={authAccount.name}
                  className="font-semibold text-[#111827] truncate max-w-[120px] sm:max-w-[180px]"
                >
                  {authAccount.name}
                </span>
              </div>
              {rooms.length > 0 && activeStep !== 4 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onSetWizardHold?.(false)}
                >
                  Ke Dashboard
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={signOut} leftIcon={<LogOut className="w-4 h-4" />}>
                Keluar
              </Button>
            </>
          ) : (
            activeStep === 1 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setWizardIntent('signin');
                  setMode('login');
                  setAuthError(null);
                  setWizardStep(2);
                }}
              >
                Sudah Punya Akun? Masuk
              </Button>
            )
          )}
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-10 space-y-6 flex flex-col justify-center">
        {/* 4-Step Wizard Stepper */}
        <WizardStepper currentStep={activeStep} />

        {/* STEP 1: LANDING */}
        {activeStep === 1 && (
          <Card className="p-6 sm:p-8 space-y-7">
            <div className="flex flex-col items-center text-center space-y-4">
              <EvoraLogo variant="light" size="lg" />
              <div className="space-y-2 max-w-xl">
                <h1 className="text-[28px] sm:text-[32px] leading-[36px] sm:leading-[40px] font-semibold text-[#111827]">
                  One Platform. One Team. One Organized Event.
                </h1>
                <p className="text-[14px] leading-[22px] text-[#6B7280]">
                  Kelola tugas kepanitiaan, rundown acara, anggaran, shift jaga, dan eksekusi Hari-H dalam satu Event Room terpusat yang aman.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  setWizardIntent('create');
                  setMode('register');
                  setAuthError(null);
                  setWizardStep(2);
                }}
                className="group p-5 rounded-[16px] bg-[#6D5DFB] text-white text-left space-y-3 shadow-[0_8px_22px_-4px_rgba(109,93,251,0.45)] hover:bg-[#5B4AE8] evora-transition cursor-pointer min-h-[140px] flex flex-col justify-between"
              >
                <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[18px] font-semibold flex items-center justify-between gap-2">
                    <span>Buat Event Room</span>
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-0.5 evora-transition" />
                  </p>
                  <p className="text-[12px] text-white/90 mt-1">
                    Mulai ruang kerja baru dan bagikan Room Link ke tim panitia.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowJoinInput((prev) => !prev);
                  setManualTokenError(null);
                }}
                className="group p-5 rounded-[16px] bg-white border-2 border-[#E5E7EB] hover:border-[#6D5DFB] text-left space-y-3 evora-transition cursor-pointer min-h-[140px] flex flex-col justify-between"
              >
                <div className="w-10 h-10 rounded-full bg-[#E6F8F4] text-[#0B7F6B] flex items-center justify-center">
                  <Link2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[18px] font-semibold text-[#111827] flex items-center justify-between gap-2">
                    <span>Gabung dengan Room Link</span>
                    <ArrowRight className="w-5 h-5 text-[#5B4AE8] group-hover:translate-x-0.5 evora-transition" />
                  </p>
                  <p className="text-[12px] text-[#6B7280] mt-1">
                    Buka tautan atau masukkan token undangan dari Event Leader.
                  </p>
                </div>
              </button>
            </div>

            {showJoinInput && (
              <form
                onSubmit={handleManualTokenGo}
                className="p-4 sm:p-5 rounded-[16px] bg-[#F7F8FC] border border-slate-200/90 space-y-3"
              >
                <div>
                  <label htmlFor="landing-join-token" className="text-[13px] font-semibold text-[#111827] block mb-1">
                    Tempel Room Link atau Token Undangan
                  </label>
                  <p className="text-[12px] text-[#6B7280]">
                    {featuredDemos.length > 0 ? (
                      <>
                        Contoh token demo: <code className="font-mono text-[#6D5DFB]">evr-ccf-9a4f8c2e1b7d</code>
                      </>
                    ) : (
                      'Tempel tautan undangan atau token (contoh: evr-xxxxxxxxxxxx) yang dibagikan Event Leader.'
                    )}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="landing-join-token"
                    type="text"
                    value={manualInviteToken}
                    onChange={(e) => {
                      setManualInviteToken(e.target.value);
                      if (manualTokenError) setManualTokenError(null);
                    }}
                    placeholder={
                      featuredDemos.length > 0
                        ? 'https://.../invite=... atau evr-ccf-9a4f8c2e1b7d'
                        : 'https://.../invite=... atau evr-xxxxxxxxxxxx'
                    }
                    className="flex-1 px-3.5 py-2.5 text-[13px] evora-input"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="md"
                      onClick={() => setShowJoinInput(false)}
                    >
                      Batal
                    </Button>
                    <Button type="submit" variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                      Lanjut
                    </Button>
                  </div>
                </div>
                {manualTokenError && (
                  <p className="text-[12px] text-[#DC2626] font-medium">{manualTokenError}</p>
                )}
              </form>
            )}

            {featuredDemos.length > 0 && (
              <div className="pt-4 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowDemoPicker((prev) => !prev)}
                  className="w-full flex items-center justify-between text-[13px] font-semibold text-[#374151] hover:text-[#5B4AE8] evora-transition cursor-pointer py-1"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#21C7A8]" />
                    Masuk Cepat Demo Peran (Campus Cultural Fest 2026)
                  </span>
                  {showDemoPicker ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {showDemoPicker && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
                    {featuredDemos.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => {
                          setWizardIntent('signin');
                          handleDemoSignIn(acc.id);
                        }}
                        className="flex items-center justify-between p-3 rounded-[12px] border border-slate-200/80 bg-[#F7F8FC]/70 hover:bg-[#6D5DFB]/[0.05] hover:border-[#6D5DFB]/40 evora-transition text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar name={acc.name} size="sm" />
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-[#111827] truncate">{acc.name}</p>
                            <p className="text-[11px] text-[#6B7280] truncate">{acc.roleLabel}</p>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#6B7280] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

        {/* STEP 2: DAFTAR / MASUK */}
        {activeStep === 2 && (
          <div className={featuredDemos.length > 0 ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : 'max-w-lg mx-auto w-full'}>
            <Card className={featuredDemos.length > 0 ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
              <div className="flex items-start justify-between border-b border-slate-100 pb-3.5 gap-3">
                <div>
                  <h1 className="text-[20px] font-semibold text-[#111827]">
                    {mode === 'register' ? 'Daftar Akun Penyelenggara' : 'Masuk ke Akun EVORA'}
                  </h1>
                  <p className="text-[12px] text-[#6B7280] mt-0.5">
                    {wizardIntent === 'create'
                      ? 'Login diperlukan sebelum membuat Event Room. Pembuat room otomatis menjadi Event Leader.'
                      : 'Masuk dengan akun Anda untuk membuka Event Room yang sudah terdaftar.'}
                  </p>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#6D5DFB]/[0.08] text-[#6D5DFB] flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
              </div>

              <div className="flex gap-1 bg-[#F7F8FC] p-1 rounded-[12px] text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setAuthError(null);
                  }}
                  className={`flex-1 py-2 rounded-[10px] font-semibold cursor-pointer evora-transition ${
                    mode === 'register'
                      ? 'bg-white text-[#6D5DFB] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  Daftar Akun
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setAuthError(null);
                  }}
                  className={`flex-1 py-2 rounded-[10px] font-semibold cursor-pointer evora-transition ${
                    mode === 'login'
                      ? 'bg-white text-[#6D5DFB] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  Masuk
                </button>
              </div>

              {authError && (
                <div className="p-3 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[13px] text-[#DC2626]">
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-3.5 text-[13px]">
                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-name" className="font-semibold text-[#111827] block mb-1.5">
                      Nama Lengkap *
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Nadya Kusuma"
                      className="w-full px-3.5 py-2.5 evora-input"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="font-semibold text-[#111827] block mb-1.5">
                    Email *
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@kampus.ac.id"
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="font-semibold text-[#111827] block mb-1.5">
                    Kata Sandi *
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                  <p className="text-[11px] text-[#6B7280] mt-1">Minimal 6 karakter.</p>
                </div>

                {mode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="auth-phone" className="font-semibold text-[#111827] block mb-1.5">
                        No. WhatsApp
                      </label>
                      <input
                        id="auth-phone"
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0812-..."
                        className="w-full px-3.5 py-2.5 evora-input"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-nim" className="font-semibold text-[#111827] block mb-1.5">
                        NIM / Identitas
                      </label>
                      <input
                        id="auth-nim"
                        type="text"
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                        placeholder="Opsional"
                        className="w-full px-3.5 py-2.5 evora-input"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-between gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => setWizardStep(1)}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Kembali
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={isSubmitting}
                    leftIcon={
                      mode === 'login' ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />
                    }
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    {wizardIntent === 'create' ? 'Lanjut' : 'Masuk'}
                  </Button>
                </div>
              </form>
            </Card>

            {featuredDemos.length > 0 && (
              <Card className="lg:col-span-5 space-y-3.5">
                <div className="pb-3 border-b border-slate-100">
                  <h2 className="text-[16px] font-semibold text-[#111827]">Masuk Cepat Demo</h2>
                  <p className="text-[12px] text-[#6B7280] mt-0.5">
                    Pilih akun uji coba langsung tanpa registrasi.
                  </p>
                </div>
                <div className="space-y-2">
                  {featuredDemos.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleDemoSignIn(acc.id)}
                      className="w-full flex items-center justify-between p-2.5 rounded-[12px] border border-slate-200/80 bg-[#F7F8FC]/60 hover:bg-[#6D5DFB]/[0.05] hover:border-[#6D5DFB]/40 evora-transition text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar name={acc.name} size="xs" />
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold text-[#111827] truncate">{acc.name}</p>
                          <p className="text-[11px] text-[#6B7280] truncate">{acc.roleLabel}</p>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                    </button>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}

        {/* STEP 3: BUAT EVENT ROOM */}
        {activeStep === 3 && (
          <Card className="space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5B4AE8] bg-[#EFEDFF] px-2.5 py-1 rounded-full">
                  <Crown className="w-3.5 h-3.5" />
                  Otomatis menjadi Event Leader
                </span>
                <h1 className="text-[22px] font-semibold text-[#111827] mt-2">
                  Buat Event Room Baru
                </h1>
                <p className="text-[13px] text-[#6B7280] mt-0.5">
                  Isi identitas utama acara untuk membuat ruang kerja terisolasi dan menghasilkan Room Link.
                </p>
              </div>
            </div>

            {roomErrors.form && (
              <div className="p-3 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[13px] text-[#DC2626]">
                {roomErrors.form}
              </div>
            )}

            <form onSubmit={handleCreateRoomSubmit} noValidate className="space-y-4 text-[13px]">
              <div>
                <label htmlFor="wizard-room-name" className="font-semibold text-[#111827] block mb-1.5">
                  Nama Acara *
                </label>
                <input
                  id="wizard-room-name"
                  type="text"
                  value={roomName}
                  onChange={(e) => {
                    setRoomName(e.target.value);
                    if (roomErrors.name) setRoomErrors((p) => ({ ...p, name: undefined }));
                  }}
                  placeholder="Contoh: Dies Natalis Fakultas Teknik 2026"
                  className={`w-full px-3.5 py-2.5 evora-input ${
                    roomErrors.name ? 'border-[#DC2626] focus:border-[#DC2626]' : ''
                  }`}
                />
                {roomErrors.name ? (
                  <p className="text-[12px] text-[#DC2626] mt-1">{roomErrors.name}</p>
                ) : (
                  <p className="text-[11px] text-[#6B7280] mt-1">
                    Nama ini tampil di header Event Room dan halaman undangan anggota.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="wizard-room-date" className="font-semibold text-[#111827] block mb-1.5">
                    Tanggal Acara
                  </label>
                  <input
                    id="wizard-room-date"
                    type="date"
                    value={roomDate}
                    onChange={(e) => setRoomDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                  <p className="text-[11px] text-[#6B7280] mt-1">Opsional jika belum final.</p>
                </div>

                <div>
                  <label htmlFor="wizard-room-venue" className="font-semibold text-[#111827] block mb-1.5">
                    Venue / Lokasi *
                  </label>
                  <input
                    id="wizard-room-venue"
                    type="text"
                    value={roomVenue}
                    onChange={(e) => {
                      setRoomVenue(e.target.value);
                      if (roomErrors.venue) setRoomErrors((p) => ({ ...p, venue: undefined }));
                    }}
                    placeholder="Contoh: Graha Sabha Pramana"
                    className={`w-full px-3.5 py-2.5 evora-input ${
                      roomErrors.venue ? 'border-[#DC2626] focus:border-[#DC2626]' : ''
                    }`}
                  />
                  {roomErrors.venue && (
                    <p className="text-[12px] text-[#DC2626] mt-1">{roomErrors.venue}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="wizard-room-city" className="font-semibold text-[#111827] block mb-1.5">
                    Kota
                  </label>
                  <input
                    id="wizard-room-city"
                    type="text"
                    value={roomCity}
                    onChange={(e) => setRoomCity(e.target.value)}
                    placeholder="Jakarta"
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="wizard-room-tagline" className="font-semibold text-[#111827] block mb-1.5">
                  Deskripsi Singkat
                </label>
                <textarea
                  id="wizard-room-tagline"
                  rows={2}
                  value={roomTagline}
                  onChange={(e) => setRoomTagline(e.target.value)}
                  placeholder="Contoh: Koordinasi panitia puncak festival budaya dan pameran karya mahasiswa."
                  className="w-full px-3.5 py-2.5 evora-input"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                {rooms.length > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => onSetWizardHold?.(false)}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Kembali
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={signOut}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Kembali
                  </Button>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={isSubmitting}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Buat Event Room
                </Button>
              </div>
            </form>

            {/* Alternative for signed-in users with 0 rooms: open an invite link */}
            {rooms.length === 0 && (
              <div className="pt-4 border-t border-slate-100">
                <form onSubmit={handleManualTokenGo} className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="text-[12px] font-medium text-[#6B7280] shrink-0">
                    Atau gabung ke room lain:
                  </span>
                  <input
                    type="text"
                    aria-label="Token Room Link"
                    value={manualInviteToken}
                    onChange={(e) => setManualInviteToken(e.target.value)}
                    placeholder="Tempel Room Link / token..."
                    className="flex-1 px-3 py-2 text-[12px] evora-input"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    Buka Link
                  </Button>
                </form>
              </div>
            )}
          </Card>
        )}

        {/* STEP 4: ROOM BERHASIL DIBUAT + ROOM LINK + QR */}
        {activeStep === 4 && eventInfo && latestRoomLink && (
          <Card className="space-y-6">
            <div className="flex flex-col items-center text-center space-y-3 pt-2">
              <div className="w-14 h-14 rounded-full bg-[#E6F8F4] text-[#0B7F6B] flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-[#21C7A8]" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0B7F6B] bg-[#E6F8F4] border border-[#21C7A8]/35 px-3 py-1 rounded-full">
                  Event Room Berhasil Dibuat
                </span>
                <h1 className="text-[24px] sm:text-[28px] leading-[32px] sm:leading-[36px] font-semibold text-[#111827] mt-2">
                  {eventInfo.name}
                </h1>
                <p className="text-[14px] text-[#6B7280] mt-1">
                  Anda resmi menjadi <strong className="text-[#111827]">Event Leader</strong>. Bagikan Room Link atau kode QR berikut kepada calon panitia.
                </p>
              </div>
            </div>

            <RoomLinkCard
              token={latestRoomLink.token}
              eventName={eventInfo.name}
              label={latestRoomLink.label}
              onNotifyCopy={(msg) => showToast({ title: 'Berhasil', description: msg, type: 'success' })}
            />

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[12px] text-[#6B7280]">
                <Users className="w-4 h-4 text-[#6D5DFB]" />
                <span>Pengelolaan lengkap Room Link juga tersedia di Pengaturan &gt; Room Link.</span>
              </div>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => onSetWizardHold?.(false)}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Masuk ke Dashboard
              </Button>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
};
