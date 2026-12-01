import React, { useEffect, useMemo, useState } from 'react';
import { useEvent } from '../../context/EventContext';
import {
  Announcement,
  AnnouncementAudience,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
} from '../../types';
import { ImpactAlertsView } from '../impact/ImpactAlertsView';
import { formatEventTimestamp } from '../../utils/dateUtils';
import { Card, CardHeader } from '../common/Card';
import { Button } from '../common/Button';
import { IncidentSeverityBadge, IncidentStatusBadge } from '../common/StatusBadge';
import { EmptyState } from '../common/EmptyState';
import { UserAvatar } from '../common/UserAvatar';
import { INCIDENT_STATUS_META } from '../../styles/tokens';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Check,
  MapPin,
  Megaphone,
  Plus,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';

interface AnnouncementsViewProps {
  onNavigateTab: (tabId: string) => void;
}

const INCIDENT_STATUSES: IncidentStatus[] = ['NEW', 'IN PROGRESS', 'RESOLVED'];

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({ onNavigateTab }) => {
  const {
    eventInfo,
    currentUser,
    divisions,
    users,
    announcements,
    operationalUpdates,
    impactAlerts,
    incidents,
    activeTab,
    canPerform,
    createAnnouncement,
    archiveAnnouncement,
    markAnnouncementRead,
    createIncident,
    updateIncidentStatus,
  } = useEvent();

  const newImpactAlertsCount = impactAlerts.filter((a) => a.status === 'Baru').length;
  const openUrgentCount = incidents.filter((i) => i.status !== 'RESOLVED').length;

  const subTabFromActiveTab = (tab: string): 'announcements' | 'updates' | 'urgent' => {
    if (tab === 'comm-updates') return 'updates';
    if (tab === 'comm-urgent') return 'urgent';
    if (tab === 'comm-announcements') return 'announcements';
    return openUrgentCount > 0 ? 'urgent' : 'announcements';
  };

  const [subTab, setSubTab] = useState<'announcements' | 'updates' | 'urgent'>(() =>
    subTabFromActiveTab(activeTab)
  );

  useEffect(() => {
    if (
      activeTab === 'comm-updates' ||
      activeTab === 'comm-announcements' ||
      activeTab === 'comm-urgent'
    ) {
      setSubTab(subTabFromActiveTab(activeTab));
    }
  }, [activeTab]);

  const handleSelectChannel = (channel: 'updates' | 'announcements' | 'urgent') => {
    setSubTab(channel);
    const route =
      channel === 'updates'
        ? 'comm-updates'
        : channel === 'urgent'
        ? 'comm-urgent'
        : 'comm-announcements';
    onNavigateTab(route);
  };
  const [archiveView, setArchiveView] = useState<'active' | 'archived'>('active');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');

  // Urgent filters
  const [urgentStatusFilter, setUrgentStatusFilter] = useState<'all' | IncidentStatus>('all');
  const [urgentSeverityFilter, setUrgentSeverityFilter] = useState<'all' | IncidentSeverity>('all');

  // Create Announcement Modal
  const [isCreateAnnOpen, setIsCreateAnnOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annAudience, setAnnAudience] = useState<AnnouncementAudience>('all');
  const [annTargetDivId, setAnnTargetDivId] = useState('');
  const [annPriority, setAnnPriority] = useState<'Normal' | 'Penting' | 'Mendesak'>('Penting');

  // Create Urgent Report Modal
  const [isUrgentModalOpen, setIsUrgentModalOpen] = useState(false);
  const [urgTitle, setUrgTitle] = useState('');
  const [urgDesc, setUrgDesc] = useState('');
  const [urgCategory, setUrgCategory] = useState<IncidentCategory>('Keselamatan / Darurat');
  const [urgSeverity, setUrgSeverity] = useState<IncidentSeverity>('High');
  const [urgLocation, setUrgLocation] = useState('');
  const [urgNoteDraft, setUrgNoteDraft] = useState<Record<string, string>>({});

  const visibleAnnouncements = useMemo(() => {
    if (!currentUser) return [];
    const isLeaderTier = ['event_leader', 'admin', 'division_coordinator', 'treasurer'].includes(
      currentUser.role
    );
    return announcements.filter((a) => {
      if (archiveView === 'active' && a.isArchived) return false;
      if (archiveView === 'archived' && !a.isArchived) return false;
      if (priorityFilter !== 'all' && a.priority !== priorityFilter) return false;
      if (a.authorId === currentUser.id) return true;
      if (a.targetAudience === 'all') return true;
      if (a.targetAudience === 'leaders') return isLeaderTier;
      if (a.targetAudience === 'division') {
        return (
          a.targetDivisionId === currentUser.divisionId ||
          currentUser.role === 'event_leader' ||
          currentUser.role === 'admin'
        );
      }
      return false;
    });
  }, [announcements, currentUser, archiveView, priorityFilter]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (urgentStatusFilter !== 'all' && inc.status !== urgentStatusFilter) return false;
      if (urgentSeverityFilter !== 'all' && inc.severity !== urgentSeverityFilter) return false;
      return true;
    });
  }, [incidents, urgentStatusFilter, urgentSeverityFilter]);

  if (!currentUser || !eventInfo) return null;

  const canPublish = canPerform('publish_announcement');
  const canReviewUrgent = canPerform('review_urgent');
  const canReportUrgent = canPerform('report_urgent');
  const isCoordOnly = currentUser.role === 'division_coordinator';
  const activeUsers = users.filter((u) => u.membershipStatus === 'active');

  const handleOpenCreateAnn = () => {
    setAnnAudience(isCoordOnly ? 'division' : 'all');
    setAnnTargetDivId(isCoordOnly ? currentUser.divisionId : divisions[0]?.id || 'all');
    setIsCreateAnnOpen(true);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;

    const res = await createAnnouncement({
      title: annTitle.trim(),
      content: annContent.trim(),
      targetAudience: isCoordOnly ? 'division' : annAudience,
      targetDivisionId: isCoordOnly
        ? currentUser.divisionId
        : annAudience === 'division'
        ? annTargetDivId
        : 'all',
      authorId: currentUser.id,
      priority: annPriority,
    });

    if (res.ok) {
      setIsCreateAnnOpen(false);
      setAnnTitle('');
      setAnnContent('');
    }
  };

  const handleCreateUrgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urgTitle.trim() || !urgLocation.trim()) return;
    const res = await createIncident({
      title: urgTitle.trim(),
      description: urgDesc.trim() || 'Situasi mendesak dilaporkan dari lapangan.',
      category: urgCategory,
      severity: urgSeverity,
      location: urgLocation.trim(),
      reporterId: currentUser.id,
    });
    if (res.ok) {
      setIsUrgentModalOpen(false);
      setUrgTitle('');
      setUrgDesc('');
      setUrgLocation('');
    }
  };

  const getAudienceLabel = (ann: Announcement) => {
    if (ann.targetAudience === 'leaders') return 'Khusus Pimpinan & Koordinator';
    if (ann.targetAudience === 'division') {
      return `Divisi ${divisions.find((d) => d.id === ann.targetDivisionId)?.name || 'Terkait'}`;
    }
    return 'Seluruh Panitia';
  };

  return (
    <div className="space-y-6">
      {/* 3 Clear Communication Channel Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => handleSelectChannel('updates')}
          className={`text-left p-4 rounded-[16px] border evora-transition cursor-pointer flex items-start gap-3.5 min-h-[44px] ${
            subTab === 'updates'
              ? 'bg-white border-[#21C7A8] ring-2 ring-[#21C7A8]/25 shadow-sm'
              : 'bg-white border-[#E5E7EB] hover:border-[#21C7A8]/60'
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-[#E6F8F4] text-[#0B7F6B] flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#111827]">Update Operasional</p>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#E6F8F4] text-[#0B7F6B] tabular-nums">
                {newImpactAlertsCount > 0 ? `${newImpactAlertsCount} dampak` : operationalUpdates.length}
              </span>
            </div>
            <p className="text-xs text-[#6B7280] mt-0.5">Apa yang berubah</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectChannel('announcements')}
          className={`text-left p-4 rounded-[16px] border evora-transition cursor-pointer flex items-start gap-3.5 min-h-[44px] ${
            subTab === 'announcements'
              ? 'bg-white border-[#6D5DFB] ring-2 ring-[#6D5DFB]/20 shadow-sm'
              : 'bg-white border-[#E5E7EB] hover:border-[#6D5DFB]/40'
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#111827]">Papan Pengumuman</p>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#EFEDFF] text-[#5B4AE8] tabular-nums">
                {announcements.filter((a) => !a.isArchived).length}
              </span>
            </div>
            <p className="text-xs text-[#6B7280] mt-0.5">Yang wajib diketahui semua</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectChannel('urgent')}
          className={`text-left p-4 rounded-[16px] border evora-transition cursor-pointer flex items-start gap-3.5 min-h-[44px] ${
            subTab === 'urgent'
              ? 'bg-white border-[#DC2626] ring-2 ring-[#DC2626]/20 shadow-sm'
              : 'bg-white border-[#E5E7EB] hover:border-[#DC2626]/40'
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#111827]">Laporan Mendesak</p>
              <span
                className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                  openUrgentCount > 0
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#F7F8FC] text-[#6B7280] border border-[#E5E7EB]'
                }`}
              >
                {openUrgentCount} aktif
              </span>
            </div>
            <p className="text-xs text-[#6B7280] mt-0.5">Perlu tindakan sekarang</p>
          </div>
        </button>
      </div>

      {/* TAB 1: PAPAN PENGUMUMAN (PURPLE ACCENT) */}
      {subTab === 'announcements' && (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-[12px] bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center shrink-0">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[18px] font-semibold text-[#111827]">Papan Pengumuman</h2>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Yang wajib diketahui semua — arahan resmi pimpinan dan koordinator untuk seluruh tim atau divisi tertentu.
                  </p>
                </div>
              </div>

              {canPublish && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={handleOpenCreateAnn}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Buat Pengumuman
                </Button>
              )}
            </div>
          </Card>

          <Card padding="sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="inline-flex items-center bg-[#F7F8FC] border border-[#E5E7EB] p-1 rounded-[10px] mr-1">
                  <button
                    onClick={() => setArchiveView('active')}
                    className={`px-3 py-1 rounded-[7px] cursor-pointer evora-transition ${
                      archiveView === 'active'
                        ? 'bg-[#6D5DFB] text-white font-semibold shadow-xs'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    Aktif ({announcements.filter((a) => !a.isArchived).length})
                  </button>
                  <button
                    onClick={() => setArchiveView('archived')}
                    className={`px-3 py-1 rounded-[7px] cursor-pointer evora-transition ${
                      archiveView === 'archived'
                        ? 'bg-[#6D5DFB] text-white font-semibold shadow-xs'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    Diarsipkan ({announcements.filter((a) => a.isArchived).length})
                  </button>
                </div>

                {['all', 'Mendesak', 'Penting', 'Normal'].map((p) => (
                  <button
                    key={p}
                    onClick={() => setPriorityFilter(p)}
                    className={`px-2.5 py-1.5 rounded-[8px] cursor-pointer evora-transition ${
                      priorityFilter === p
                        ? 'bg-[#111827] text-white font-semibold'
                        : 'text-[#6B7280] hover:bg-[#F7F8FC]'
                    }`}
                  >
                    {p === 'all' ? 'Semua Urgensi' : p}
                  </button>
                ))}
              </div>
              <span className="text-xs text-[#6B7280]">
                {visibleAnnouncements.length} pengumuman ditampilkan
              </span>
            </div>
          </Card>

          {visibleAnnouncements.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="w-6 h-6" />}
              title={
                archiveView === 'archived'
                  ? 'Belum ada pengumuman diarsipkan'
                  : 'Belum ada pengumuman aktif'
              }
              description={
                archiveView === 'archived'
                  ? 'Pengumuman yang diarsipkan akan tersimpan di sini.'
                  : 'Belum ada pengumuman aktif yang sesuai dengan filter saat ini.'
              }
              actionLabel={canPublish && archiveView === 'active' ? 'Buat Pengumuman' : undefined}
              onAction={canPublish && archiveView === 'active' ? handleOpenCreateAnn : undefined}
            />
          ) : (
            <div className="space-y-3">
              {visibleAnnouncements.map((ann) => {
                const author = users.find((u) => u.id === ann.authorId);
                const isRead = ann.readByIds.includes(currentUser.id);
                const canArchiveThis = canPerform('publish_announcement', ann.targetDivisionId);

                return (
                  <article
                    key={ann.id}
                    className={`evora-card p-5 evora-transition ${
                      ann.isArchived
                        ? 'bg-[#F7F8FC]/60 opacity-85'
                        : !isRead
                        ? 'border-[#6D5DFB]/60 ring-1 ring-[#6D5DFB]/15'
                        : ''
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                              ann.priority === 'Mendesak'
                                ? 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/25'
                                : ann.priority === 'Penting'
                                ? 'bg-[#FEF3C7] text-[#B45309] border-[#B45309]/25'
                                : 'bg-[#F7F8FC] text-[#6B7280] border-[#E5E7EB]'
                            }`}
                          >
                            {ann.priority}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EFEDFF] text-[#5B4AE8] font-medium text-[11px]">
                            {getAudienceLabel(ann)}
                          </span>
                          <span className="text-[#6B7280]">
                            {formatEventTimestamp(ann.timestamp, eventInfo.timezone)}
                          </span>
                          {!isRead && !ann.isArchived && (
                            <span className="px-2 py-0.5 rounded-full bg-[#E6F8F4] text-[#0B7F6B] font-semibold text-[11px]">
                              Baru
                            </span>
                          )}
                          {ann.isArchived && (
                            <span className="text-[#6B7280] font-medium">· Diarsipkan</span>
                          )}
                        </div>

                        <h3 className="text-[16px] font-semibold text-[#111827]">{ann.title}</h3>
                        <p className="text-[13px] text-[#374151] leading-relaxed whitespace-pre-line">
                          {ann.content}
                        </p>

                        <div className="flex items-center gap-2 pt-1 text-xs text-[#6B7280]">
                          <UserAvatar name={author?.name || 'Admin'} size="xs" />
                          <span>
                            Dipublikasikan oleh{' '}
                            <strong className="text-[#111827]">{author?.name || 'Admin'}</strong> (
                            {author?.roleTitle || 'Panitia'}) · Dibaca {ann.readByIds.length} anggota
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                        {!isRead && !ann.isArchived && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => markAnnouncementRead(ann.id)}
                            leftIcon={<Check className="w-3.5 h-3.5 text-[#0B7F6B]" />}
                          >
                            Tandai Dibaca
                          </Button>
                        )}
                        {canArchiveThis && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => archiveAnnouncement(ann.id, !ann.isArchived)}
                            leftIcon={
                              ann.isArchived ? (
                                <ArchiveRestore className="w-3.5 h-3.5 text-[#0B7F6B]" />
                              ) : (
                                <Archive className="w-3.5 h-3.5" />
                              )
                            }
                          >
                            {ann.isArchived ? 'Pulihkan' : 'Arsipkan'}
                          </Button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: UPDATE OPERASIONAL (MINT ACCENT) */}
      {subTab === 'updates' && (
        <div className="space-y-6">
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-[12px] bg-[#E6F8F4] text-[#0B7F6B] flex items-center justify-center shrink-0">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[18px] font-semibold text-[#111827]">Update Operasional</h2>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Apa yang berubah — aliran perubahan tugas, rundown, shift, serta peringatan dampak jadwal otomatis.
                  </p>
                </div>
              </div>
              <span className="text-xs text-[#0B7F6B] bg-[#E6F8F4] border border-[#21C7A8]/35 px-3 py-1 rounded-full font-mono font-semibold tabular-nums self-start sm:self-auto">
                {operationalUpdates.length} catatan
              </span>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Aliran Pembaruan (Tugas · Rundown · Shift)"
              description="Catatan otomatis setiap ada perubahan jadwal, status tugas, atau pembagian shift."
            />

            {operationalUpdates.length === 0 ? (
              <p className="text-xs text-[#6B7280] py-8 text-center">
                Belum ada pembaruan operasional terbaru.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E7EB] text-xs">
                {operationalUpdates.slice(0, 25).map((up) => (
                  <div
                    key={up.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E6F8F4] text-[#0B7F6B] font-semibold text-[11px]">
                          {up.category}
                        </span>
                        <span className="font-semibold text-[13px] text-[#111827]">
                          {up.title}
                        </span>
                      </div>
                      <p className="text-[#374151]">{up.summary}</p>
                    </div>
                    <div className="text-[11px] text-[#6B7280] sm:text-right shrink-0">
                      <p className="text-[#111827] font-semibold">{up.actorName}</p>
                      <p>{formatEventTimestamp(up.timestamp, eventInfo.timezone)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {eventInfo.modules.impactAlerts && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <AlertTriangle className="w-4 h-4 text-[#B45309]" />
                <h3 className="text-[16px] font-semibold text-[#111827]">
                  Peringatan Dampak Perubahan Jadwal Rundown
                </h3>
              </div>
              <ImpactAlertsView onNavigateTab={onNavigateTab} />
            </section>
          )}
        </div>
      )}

      {/* TAB 3: LAPORAN MENDESAK (DANGER/WARNING ACCENT) */}
      {subTab === 'urgent' && (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-[12px] bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[18px] font-semibold text-[#111827]">
                    Laporan Situasi Mendesak
                  </h2>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Perlu tindakan sekarang — pelaporan insiden lapangan cepat dan penugasan responder (Baru → Diproses → Selesai).
                  </p>
                </div>
              </div>

              {canReportUrgent && (
                <Button
                  variant="danger"
                  size="md"
                  onClick={() => setIsUrgentModalOpen(true)}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Buat Laporan Mendesak
                </Button>
              )}
            </div>
          </Card>

          {/* Mandatory Safety Disclaimer Banner */}
          <div className="p-4 rounded-[14px] bg-[#FEF3C7] border border-[#B45309]/25 text-[#111827] text-xs flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[13px] text-[#B45309]">
                Disclaimer Keselamatan & Koordinasi Internal
              </p>
              <p className="text-[#374151] mt-0.5 leading-relaxed">
                EVORA mendukung koordinasi internal. Dalam keadaan darurat sungguhan, hubungi petugas di lokasi atau layanan darurat secara langsung.
              </p>
            </div>
          </div>

          {/* Filters */}
          <Card padding="sm">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter status laporan mendesak"
                  value={urgentStatusFilter}
                  onChange={(e) => setUrgentStatusFilter(e.target.value as 'all' | IncidentStatus)}
                  className="evora-input w-auto py-1.5 px-3 text-xs cursor-pointer"
                >
                  <option value="all">Semua Status (Baru / Diproses / Selesai)</option>
                  {INCIDENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {INCIDENT_STATUS_META[st].label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter tingkat urgensi"
                  value={urgentSeverityFilter}
                  onChange={(e) =>
                    setUrgentSeverityFilter(e.target.value as 'all' | IncidentSeverity)
                  }
                  className="evora-input w-auto py-1.5 px-3 text-xs cursor-pointer"
                >
                  <option value="all">Semua Tingkat Urgensi</option>
                  <option value="Critical">Kritis</option>
                  <option value="High">Tinggi</option>
                  <option value="Medium">Sedang</option>
                  <option value="Low">Rendah</option>
                </select>
              </div>

              <span className="text-[#6B7280]">{filteredIncidents.length} laporan ditampilkan</span>
            </div>
          </Card>

          {filteredIncidents.length === 0 ? (
            <EmptyState
              icon={<ShieldAlert className="w-6 h-6" />}
              title="Tidak ada laporan situasi mendesak"
              description="Tidak ada laporan yang cocok dengan filter saat ini."
              tone="mint"
            />
          ) : (
            <div className="space-y-3">
              {filteredIncidents.map((inc) => {
                const reporter = users.find((u) => u.id === inc.reporterId);
                const responder = users.find((u) => u.id === inc.responderId);
                const draftNote = urgNoteDraft[inc.id] ?? inc.resolutionNotes ?? '';

                return (
                  <Card
                    key={inc.id}
                    className={`space-y-3 text-xs ${
                      inc.status !== 'RESOLVED' && inc.severity === 'Critical'
                        ? 'border-[#DC2626]/40 ring-1 ring-[#DC2626]/15'
                        : ''
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <IncidentStatusBadge status={inc.status} />
                          <IncidentSeverityBadge severity={inc.severity} />
                          <span className="font-mono font-semibold text-[#111827] bg-[#F7F8FC] px-2 py-0.5 rounded-[6px] border border-[#E5E7EB]">
                            {inc.code}
                          </span>
                          <span className="text-[#6B7280] font-medium">· {inc.category}</span>
                          <span className="text-[#6B7280]">
                            · {formatEventTimestamp(inc.timestamp, eventInfo.timezone)}
                          </span>
                        </div>

                        <h4 className="text-[16px] font-semibold text-[#111827]">{inc.title}</h4>
                        <p className="text-[13px] text-[#374151] leading-relaxed">{inc.description}</p>

                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[#6B7280] pt-1">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#DC2626]" />
                            Lokasi: <strong className="text-[#111827]">{inc.location}</strong>
                          </span>
                          <span>
                            Pelapor:{' '}
                            <strong className="text-[#111827]">{reporter?.name || '-'}</strong>
                          </span>
                          {responder && (
                            <span className="inline-flex items-center gap-1.5 text-[#0B7F6B] font-semibold">
                              <UserCheck className="w-3.5 h-3.5" />
                              Responder: {responder.name}
                            </span>
                          )}
                        </div>

                        {inc.resolutionNotes && (
                          <p className="p-3 rounded-[10px] bg-[#E6F8F4] border border-[#21C7A8]/35 text-[#0B7F6B] font-medium mt-1">
                            <strong>Catatan Penanganan:</strong> {inc.resolutionNotes}
                          </p>
                        )}
                      </div>

                      {canReviewUrgent && (
                        <div className="lg:w-76 shrink-0 p-4 rounded-[12px] bg-[#F7F8FC] border border-[#E5E7EB] space-y-2.5">
                          <div>
                            <label
                              htmlFor={`urg-resp-${inc.id}`}
                              className="text-[11px] font-semibold text-[#374151] block mb-1"
                            >
                              Tugaskan Responder
                            </label>
                            <select
                              id={`urg-resp-${inc.id}`}
                              value={inc.responderId || ''}
                              onChange={(e) =>
                                updateIncidentStatus(
                                  inc.id,
                                  inc.status === 'NEW' ? 'IN PROGRESS' : inc.status,
                                  draftNote,
                                  e.target.value || undefined
                                )
                              }
                              className="evora-input py-1.5 px-2.5 text-xs"
                            >
                              <option value="">Pilih petugas responder...</option>
                              {activeUsers.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`urg-note-${inc.id}`}
                              className="text-[11px] font-semibold text-[#374151] block mb-1"
                            >
                              Catatan Penanganan / Resolusi
                            </label>
                            <input
                              id={`urg-note-${inc.id}`}
                              type="text"
                              value={draftNote}
                              onChange={(e) =>
                                setUrgNoteDraft((prev) => ({
                                  ...prev,
                                  [inc.id]: e.target.value,
                                }))
                              }
                              placeholder="Tindakan lapangan..."
                              className="evora-input py-1.5 px-2.5 text-xs"
                            />
                          </div>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {INCIDENT_STATUSES.map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  updateIncidentStatus(inc.id, st, draftNote, inc.responderId)
                                }
                                className={`flex-1 min-h-[36px] py-1.5 px-2 rounded-[8px] text-[11px] font-semibold cursor-pointer border evora-transition ${
                                  inc.status === st
                                    ? 'bg-[#6D5DFB] text-white border-[#6D5DFB]'
                                    : 'bg-white text-[#374151] border-[#E5E7EB] hover:bg-[#F7F8FC]'
                                }`}
                              >
                                {INCIDENT_STATUS_META[st].label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {inc.history && inc.history.length > 0 && (
                      <div className="pt-3 border-t border-[#E5E7EB] text-[11px] text-[#6B7280] space-y-1">
                        <span className="font-semibold text-[#111827]">Riwayat Penanganan:</span>
                        {inc.history.map((h, i) => (
                          <div key={i} className="flex items-center justify-between gap-2">
                            <span>
                              {h.action} — <strong className="text-[#111827]">{h.actor}</strong>
                            </span>
                            <span className="font-mono text-[#6B7280] shrink-0">
                              {formatEventTimestamp(h.timestamp, eventInfo.timezone)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create Announcement Modal */}
      {isCreateAnnOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="evora-card max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <h3 className="font-semibold text-[18px] text-[#111827]">Buat Pengumuman Baru</h3>
              <button
                onClick={() => setIsCreateAnnOpen(false)}
                aria-label="Tutup modal pengumuman"
                className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[8px] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label htmlFor="ann-title" className="font-medium text-[#111827] block mb-1">
                  Judul Pengumuman
                </label>
                <input
                  id="ann-title"
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  required
                  placeholder="Contoh: Briefing Koordinasi Pagi & Pembagian HT"
                  className="evora-input"
                />
              </div>

              <div>
                <label htmlFor="ann-content" className="font-medium text-[#111827] block mb-1">
                  Isi Pengumuman
                </label>
                <textarea
                  id="ann-content"
                  rows={4}
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  required
                  placeholder="Tuliskan instruksi atau informasi penting..."
                  className="evora-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ann-aud" className="font-medium text-[#111827] block mb-1">
                    Target Penerima
                  </label>
                  <select
                    id="ann-aud"
                    value={isCoordOnly ? 'division' : annAudience}
                    disabled={isCoordOnly}
                    onChange={(e) => {
                      const val = e.target.value as AnnouncementAudience;
                      setAnnAudience(val);
                      if (val === 'division' && annTargetDivId === 'all') {
                        setAnnTargetDivId(divisions[0]?.id || '');
                      }
                    }}
                    className="evora-input disabled:bg-slate-100"
                  >
                    <option value="all">Seluruh Panitia</option>
                    <option value="leaders">Pimpinan & Koordinator</option>
                    <option value="division">Divisi Tertentu</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ann-prio" className="font-medium text-[#111827] block mb-1">
                    Urgensi
                  </label>
                  <select
                    id="ann-prio"
                    value={annPriority}
                    onChange={(e) =>
                      setAnnPriority(e.target.value as 'Normal' | 'Penting' | 'Mendesak')
                    }
                    className="evora-input"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Penting">Penting</option>
                    <option value="Mendesak">Mendesak</option>
                  </select>
                </div>
              </div>

              {(annAudience === 'division' || isCoordOnly) && (
                <div>
                  <label htmlFor="ann-div" className="font-medium text-[#111827] block mb-1">
                    Pilih Divisi
                  </label>
                  <select
                    id="ann-div"
                    value={isCoordOnly ? currentUser.divisionId : annTargetDivId}
                    disabled={isCoordOnly}
                    onChange={(e) => setAnnTargetDivId(e.target.value)}
                    className="evora-input disabled:bg-slate-100"
                  >
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsCreateAnnOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary">
                  Publikasikan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Urgent Report Modal (F-14) */}
      {isUrgentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="evora-card max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <h3 className="font-semibold text-[18px] text-[#111827]">
                Laporkan Situasi Mendesak
              </h3>
              <button
                onClick={() => setIsUrgentModalOpen(false)}
                aria-label="Tutup modal laporan mendesak"
                className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[8px] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUrgent} className="mt-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/25 text-[#374151] text-[12px]">
                EVORA mendukung koordinasi internal. Dalam keadaan darurat sungguhan, hubungi petugas di lokasi atau layanan darurat secara langsung.
              </div>

              <div>
                <label htmlFor="urg-title" className="font-medium text-[#111827] block mb-1">
                  Judul Situasi *
                </label>
                <input
                  id="urg-title"
                  type="text"
                  value={urgTitle}
                  onChange={(e) => setUrgTitle(e.target.value)}
                  required
                  placeholder="Contoh: Peserta membutuhkan bantuan medis ringan"
                  className="evora-input"
                />
              </div>
              <div>
                <label htmlFor="urg-desc" className="font-medium text-[#111827] block mb-1">
                  Deskripsi & Kronologi
                </label>
                <textarea
                  id="urg-desc"
                  rows={3}
                  value={urgDesc}
                  onChange={(e) => setUrgDesc(e.target.value)}
                  className="evora-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="urg-cat" className="font-medium text-[#111827] block mb-1">
                    Kategori
                  </label>
                  <select
                    id="urg-cat"
                    value={urgCategory}
                    onChange={(e) => setUrgCategory(e.target.value as IncidentCategory)}
                    className="evora-input"
                  >
                    <option value="Keselamatan / Darurat">Keselamatan / Darurat</option>
                    <option value="Teknis">Teknis</option>
                    <option value="Perlengkapan">Perlengkapan</option>
                    <option value="Acara">Acara</option>
                    <option value="Registrasi">Registrasi</option>
                    <option value="Konsumsi">Konsumsi</option>
                    <option value="Peserta">Peserta</option>
                    <option value="Keamanan">Keamanan</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="urg-sev" className="font-medium text-[#111827] block mb-1">
                    Tingkat Urgensi
                  </label>
                  <select
                    id="urg-sev"
                    value={urgSeverity}
                    onChange={(e) => setUrgSeverity(e.target.value as IncidentSeverity)}
                    className="evora-input"
                  >
                    <option value="Low">Rendah</option>
                    <option value="Medium">Sedang</option>
                    <option value="High">Tinggi</option>
                    <option value="Critical">Kritis</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="urg-loc" className="font-medium text-[#111827] block mb-1">
                  Lokasi Kejadian (Teks bebas) *
                </label>
                <input
                  id="urg-loc"
                  type="text"
                  value={urgLocation}
                  onChange={(e) => setUrgLocation(e.target.value)}
                  required
                  placeholder="Contoh: Selasar Pintu Timur Auditorium"
                  className="evora-input"
                />
              </div>
              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsUrgentModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="danger">
                  Kirim Laporan Mendesak
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
