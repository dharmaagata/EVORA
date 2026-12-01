import React, { useMemo, useState } from 'react';
import { useEvent } from '../../context/EventContext';
import {
  Division,
  FineGrainedPermission,
  JoinRequest,
  MembershipStatus,
  UserProfile,
  UserRole,
} from '../../types';
import { formatEventTimestamp } from '../../utils/dateUtils';
import {
  ALL_FINE_GRAINED_PERMISSIONS,
  getDefaultPermissionsForRole,
  getMembershipStatusLabel,
  ROLE_DISPLAY_LABELS,
  ROLE_INDONESIAN_LABELS,
  sanitizePermissionsForRole,
} from '../../utils/permissions';
import { ROLE_STYLE_META } from '../../styles/tokens';
import { UserAvatar } from '../common/UserAvatar';
import { Card, CardHeader } from '../common/Card';
import { Button } from '../common/Button';
import { EmptyState } from '../common/EmptyState';
import { MembershipBadge, RoleBadge, TaskStatusBadge } from '../common/StatusBadge';
import { MemberStatusStepper } from '../common/MemberStatusStepper';
import { ConfirmDialog } from '../common/Modal';
import { Tabs } from '../common/Tabs';
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit2,
  Layers,
  Link as LinkIcon,
  Plus,
  Search,
  Share2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { InvitationLink } from '../../types';

interface DivisionsViewProps {
  onNavigateTab: (tabId: string) => void;
}

export const DivisionsView: React.FC<DivisionsViewProps> = ({ onNavigateTab }) => {
  const {
    eventInfo,
    currentUser,
    activeTab,
    divisions,
    tasks,
    users,
    invitationLinks,
    joinRequests,
    canPerform,
    createDivision,
    updateDivision,
    createInvitationLink,
    revokeInvitationLink,
    approveJoinRequest,
    rejectJoinRequest,
    updateMemberAccess,
    showToast,
  } = useEvent();

  const deriveSubTab = (tab: string): 'divisions' | 'members' | 'requests' => {
    if (tab === 'team-members') return 'members';
    if (tab === 'team-requests') return 'requests';
    return 'divisions';
  };

  const [subTab, setSubTab] = useState<'divisions' | 'members' | 'requests'>(() =>
    deriveSubTab(activeTab)
  );

  React.useEffect(() => {
    if (activeTab === 'team-members' || activeTab === 'team-divisions' || activeTab === 'team-requests') {
      setSubTab(deriveSubTab(activeTab));
    }
  }, [activeTab]);

  const [selectedDivisionId, setSelectedDivisionId] = useState<string | null>(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberDivFilter, setMemberDivFilter] = useState<string>('all');

  // Pending inline role change confirmation
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    member: UserProfile;
    nextRole: UserRole;
  } | null>(null);
  const [isConfirmingRoleChange, setIsConfirmingRoleChange] = useState(false);

  // Create / Edit Division Modal
  const [isDivModalOpen, setIsDivModalOpen] = useState(false);
  const [editingDivision, setEditingDivision] = useState<Division | null>(null);
  const [divName, setDivName] = useState('');
  const [divDesc, setDivDesc] = useState('');
  const [divCoordinatorId, setDivCoordinatorId] = useState('');

  // Create Room Link Modal
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [invLabel, setInvLabel] = useState('');
  const [invDefaultRole, setInvDefaultRole] = useState<UserRole>('member');
  const [invDefaultDivId, setInvDefaultDivId] = useState('');
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [revokingLink, setRevokingLink] = useState<InvitationLink | null>(null);

  // Approve / Reject Join Request State
  const [approvalRoleMap, setApprovalRoleMap] = useState<Record<string, UserRole>>({});
  const [approvalDivMap, setApprovalDivMap] = useState<Record<string, string>>({});
  const [rejectingRequest, setRejectingRequest] = useState<JoinRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Edit Member Role, Status & 10 Fine-Grained Permissions Modal
  const [editingMember, setEditingMember] = useState<UserProfile | null>(null);
  const [editMemberRole, setEditMemberRole] = useState<UserRole>('member');
  const [editMemberStatus, setEditMemberStatus] = useState<MembershipStatus>('active');
  const [editMemberDivId, setEditMemberDivId] = useState('');
  const [editMemberTitle, setEditMemberTitle] = useState('');
  const [editMemberPerms, setEditMemberPerms] = useState<FineGrainedPermission[]>([]);
  const [isSavingAccess, setIsSavingAccess] = useState(false);

  const pendingRequests = useMemo(
    () => joinRequests.filter((r) => r.status === 'Menunggu Persetujuan'),
    [joinRequests]
  );
  const reviewedRequests = useMemo(
    () => joinRequests.filter((r) => r.status !== 'Menunggu Persetujuan'),
    [joinRequests]
  );

  const filteredMembers = useMemo(() => {
    return users.filter((u) => {
      if (memberDivFilter !== 'all' && u.divisionId !== memberDivFilter) return false;
      if (!memberSearch.trim()) return true;
      const q = memberSearch.toLowerCase();
      const divName = divisions.find((d) => d.id === u.divisionId)?.name || '';
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.roleTitle.toLowerCase().includes(q) ||
        divName.toLowerCase().includes(q)
      );
    });
  }, [users, memberDivFilter, memberSearch, divisions]);

  if (!currentUser || !eventInfo) return null;

  const canManageMembership = canPerform('manage_membership');
  const canManageDivisions = canPerform('manage_divisions');
  const selectedDivision = divisions.find((d) => d.id === selectedDivisionId) || null;
  const activeUsers = users.filter((u) => u.membershipStatus === 'active');

  const openCreateDivision = () => {
    setEditingDivision(null);
    setDivName('');
    setDivDesc('');
    setDivCoordinatorId(activeUsers[0]?.id || currentUser.id);
    setIsDivModalOpen(true);
  };

  const openEditDivision = (div: Division) => {
    setEditingDivision(div);
    setDivName(div.name);
    setDivDesc(div.description);
    setDivCoordinatorId(div.coordinatorId);
    setIsDivModalOpen(true);
  };

  const handleSaveDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!divName.trim()) return;
    if (editingDivision) {
      await updateDivision(editingDivision.id, {
        name: divName.trim(),
        description: divDesc.trim(),
        coordinatorId: divCoordinatorId,
      });
    } else {
      await createDivision({
        name: divName.trim(),
        description: divDesc.trim(),
        coordinatorId: divCoordinatorId,
        color: '#6D5DFB',
        iconName: 'Users',
      });
    }
    setIsDivModalOpen(false);
  };

  const openInviteModal = () => {
    setInvLabel('');
    setInvDefaultRole('member');
    setInvDefaultDivId(divisions[0]?.id || '');
    setIsInviteModalOpen(true);
  };

  const handleCreateInviteLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invLabel.trim()) return;
    const created = await createInvitationLink({
      label: invLabel.trim(),
      defaultRole: invDefaultRole,
      defaultDivisionId: invDefaultDivId || divisions[0]?.id || '',
    });
    if (created) {
      setIsInviteModalOpen(false);
      setInvLabel('');
    }
  };

  const handleCopyInviteUrl = (token: string, id: string) => {
    const url = `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(token)}`;
    navigator.clipboard?.writeText(url);
    setCopiedLinkId(id);
    showToast({
      title: 'Room Link Disalin',
      description: 'Bagikan tautan ini ke calon anggota untuk mengajukan bergabung.',
      type: 'success',
    });
    setTimeout(() => setCopiedLinkId(null), 2000);
  };

  const handleShareInviteUrl = async (token: string, id: string) => {
    const url = `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(token)}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Undangan Kepanitiaan — ${eventInfo?.name || 'EVORA'}`,
          text: `Bergabung ke Event Room "${eventInfo?.name || 'EVORA'}" di EVORA:`,
          url,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    handleCopyInviteUrl(token, id);
  };

  const openEditMemberModal = (member: UserProfile) => {
    setEditingMember(member);
    setEditMemberRole(member.role);
    setEditMemberStatus(member.membershipStatus);
    setEditMemberDivId(member.divisionId || divisions[0]?.id || '');
    setEditMemberTitle(member.roleTitle);
    setEditMemberPerms(
      sanitizePermissionsForRole(
        member.role,
        member.permissions || getDefaultPermissionsForRole(member.role)
      )
    );
  };

  const handleRoleChangeInModal = (nextRole: UserRole) => {
    setEditMemberRole(nextRole);
    setEditMemberPerms(getDefaultPermissionsForRole(nextRole));
  };

  const handleTogglePermInModal = (perm: FineGrainedPermission) => {
    if (editMemberRole === 'event_leader') return;
    setEditMemberPerms((prev) => {
      const next = prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm];
      return sanitizePermissionsForRole(editMemberRole, next);
    });
  };

  const handleSaveMemberAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setIsSavingAccess(true);
    try {
      const res = await updateMemberAccess(editingMember.id, {
        role: editMemberRole,
        membershipStatus: editMemberStatus,
        divisionId: editMemberStatus === 'accepted_unassigned' ? '' : editMemberDivId,
        permissions:
          editMemberStatus === 'accepted_unassigned'
            ? []
            : sanitizePermissionsForRole(editMemberRole, editMemberPerms),
        roleTitle: editMemberTitle.trim() || undefined,
      });
      if (res.ok) {
        setEditingMember(null);
      }
    } finally {
      setIsSavingAccess(false);
    }
  };

  const handleConfirmInlineRoleChange = async () => {
    if (!pendingRoleChange) return;
    setIsConfirmingRoleChange(true);
    try {
      const { member, nextRole } = pendingRoleChange;
      await updateMemberAccess(member.id, {
        role: nextRole,
        membershipStatus: 'active',
        divisionId: member.divisionId || divisions[0]?.id || '',
        permissions: getDefaultPermissionsForRole(nextRole),
        roleTitle: member.roleTitle,
      });
      setPendingRoleChange(null);
    } finally {
      setIsConfirmingRoleChange(false);
    }
  };

  const tabItems = [
    {
      id: 'divisions',
      label: `Divisi (${divisions.length})`,
      icon: <Layers className="w-4 h-4" />,
    },
    {
      id: 'members',
      label: `Anggota & Peran (${users.length})`,
      icon: <Users className="w-4 h-4" />,
    },
    ...(canManageMembership
      ? [
          {
            id: 'requests',
            label: 'Permintaan Bergabung',
            icon: <UserCheck className="w-4 h-4" />,
            badge: pendingRequests.length > 0 ? pendingRequests.length : null,
            badgeTone: 'danger' as const,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          items={tabItems}
          activeId={subTab}
          onChange={(id) => setSubTab(id as 'divisions' | 'members' | 'requests')}
          ariaLabel="Submenu Tim dan Divisi"
        />

        <div className="flex items-center gap-2">
          {subTab === 'divisions' && canManageDivisions && (
            <Button
              variant="primary"
              size="md"
              onClick={openCreateDivision}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Tambah Divisi
            </Button>
          )}
          {(subTab === 'members' || subTab === 'requests') && canManageMembership && (
            <Button
              variant="primary"
              size="md"
              onClick={openInviteModal}
              leftIcon={<UserPlus className="w-4 h-4" />}
            >
              Buat Room Link
            </Button>
          )}
        </div>
      </div>

      {/* SUBTAB 1: DIVISIONS */}
      {subTab === 'divisions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {divisions.map((div) => {
            const coordinator = users.find((u) => u.id === div.coordinatorId);
            const divTasks = tasks.filter((t) => t.divisionId === div.id);
            const completedTasks = divTasks.filter((t) => t.status === 'Done').length;
            const blockedTasks = divTasks.filter((t) => t.status === 'Blocked').length;
            const completionPercent =
              divTasks.length > 0 ? Math.round((completedTasks / divTasks.length) * 100) : 0;
            const divMembers = users.filter((u) => u.divisionId === div.id);
            const canEditThisDiv =
              canManageDivisions ||
              (currentUser.role === 'division_coordinator' && currentUser.divisionId === div.id);

            return (
              <Card
                key={div.id}
                hoverable
                onClick={() => setSelectedDivisionId(div.id)}
                className="cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-[18px] text-[#111827] truncate">{div.name}</h3>
                      <p className="text-[12px] text-[#6B7280] mt-1 line-clamp-2 leading-relaxed">
                        {div.description}
                      </p>
                    </div>
                    {canEditThisDiv && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditDivision(div);
                        }}
                        className="p-2 rounded-[10px] text-[#6B7280] hover:text-[#6D5DFB] hover:bg-[#6D5DFB]/[0.08] evora-transition cursor-pointer shrink-0"
                        title="Edit Divisi"
                        aria-label={`Edit divisi ${div.name}`}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between text-[12px]">
                    <div className="flex items-center gap-2 min-w-0">
                      {coordinator && <UserAvatar name={coordinator.name} size="xs" />}
                      <span className="text-[#374151] truncate">
                        Koord:{' '}
                        <strong className="text-[#111827] font-semibold">
                          {coordinator?.name || '-'}
                        </strong>
                      </span>
                    </div>
                    <span className="text-[#6B7280] tabular-nums shrink-0">{divMembers.length} anggota</span>
                  </div>

                  <div className="mt-3.5">
                    <div className="flex items-center justify-between text-[12px] text-[#6B7280] mb-1.5 tabular-nums">
                      <span>Progres Tugas</span>
                      <span className="font-semibold text-[#111827]">
                        {completedTasks}/{divTasks.length} ({completionPercent}%)
                      </span>
                    </div>
                    <div className="w-full bg-[#F7F8FC] h-2 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#21C7A8] evora-transition"
                        style={{ width: `${completionPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[12px]">
                  <span className="text-[#5B4AE8] font-semibold">Detail divisi →</span>
                  {blockedTasks > 0 ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FEF2F2] text-[#DC2626] font-semibold text-[11px]">
                      {blockedTasks} terblokir
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E6F8F4] text-[#0B7F6B] font-semibold text-[11px]">
                      Lancar
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* SUBTAB 2: PERMINTAAN BERGABUNG & ROOM LINK */}
      {subTab === 'requests' && canManageMembership && (
        <div className="space-y-6">
          {/* Room Links summary */}
          <Card>
            <CardHeader
              title="Room Link Undangan Kepanitiaan"
              description="Tautan aman yang tetap aktif sampai ditutup oleh Event Leader."
              icon={
                <div className="w-9 h-9 rounded-full bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center">
                  <LinkIcon className="w-4 h-4" />
                </div>
              }
            />

            <div className="divide-y divide-[#E5E7EB] mt-2">
              {invitationLinks.map((link) => {
                const defaultDiv = divisions.find((d) => d.id === link.defaultDivisionId);
                return (
                  <div
                    key={link.id}
                    className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-semibold text-[#111827]">{link.label}</span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            link.isActive
                              ? 'bg-[#E6F8F4] text-[#0B7F6B]'
                              : 'bg-[#F7F8FC] text-[#6B7280] border border-[#E5E7EB]'
                          }`}
                        >
                          {link.isActive ? 'Aktif' : 'Ditutup'}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#6B7280]">
                        Peran default: <strong className="text-[#111827]">{ROLE_DISPLAY_LABELS[link.defaultRole]}</strong> · Divisi:{' '}
                        <strong className="text-[#111827]">{defaultDiv?.name || '-'}</strong> ·{' '}
                        <code className="font-mono text-[#5B4AE8] bg-[#EFEDFF] px-1.5 py-0.5 rounded">
                          ?invite={link.token}
                        </code>
                      </p>
                    </div>

                    {link.isActive && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleCopyInviteUrl(link.token, link.id)}
                          leftIcon={
                            copiedLinkId === link.id ? (
                              <Check className="w-3.5 h-3.5 text-[#0B7F6B]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )
                          }
                        >
                          Salin Room Link
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleShareInviteUrl(link.token, link.id)}
                          leftIcon={<Share2 className="w-3.5 h-3.5" />}
                        >
                          Bagikan
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[#DC2626] border-[#DC2626]/30 hover:bg-[#FEF2F2]"
                          onClick={() => setRevokingLink(link)}
                          leftIcon={<Ban className="w-3.5 h-3.5" />}
                        >
                          Cabut Link
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Pending Join Requests & Full History */}
          <Card>
            <CardHeader
              title={`Permintaan Bergabung (${pendingRequests.length} menunggu)`}
              description="Terima sebagai Accepted-Unassigned sementara atau tetapkan peran dan divisi langsung."
            />

              <div className="mt-4 pb-4 border-b border-slate-100">
                <p className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider mb-2">
                  Alur Status Keanggotaan (Slide 5)
                </p>
                <MemberStatusStepper
                  currentStage={pendingRequests.length > 0 ? 'pending' : 'active'}
                  compact
                />
              </div>

              {pendingRequests.length === 0 ? (
                <div className="py-6 text-center text-[13px] text-[#6B7280]">
                  Tidak ada permintaan bergabung yang menunggu persetujuan.
                </div>
              ) : (
                <div className="space-y-3 mt-4">
                  {pendingRequests.map((req) => {
                    const inv = invitationLinks.find((l) => l.id === req.invitationId);
                    const assignedRole =
                      approvalRoleMap[req.id] || inv?.defaultRole || 'member';
                    const assignedDivId =
                      approvalDivMap[req.id] || req.preferredDivisionId || divisions[0]?.id || '';

                    return (
                      <div
                        key={req.id}
                        className="p-4 rounded-[14px] border border-slate-200/80 bg-[#F7F8FC] space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="flex items-start gap-3">
                            <UserAvatar name={req.applicantName} size="md" />
                            <div>
                              <p className="font-semibold text-[#111827] text-[15px]">
                                {req.applicantName}
                              </p>
                              <p className="text-[12px] text-[#6B7280]">
                                {req.applicantEmail} · {req.applicantPhone || '-'} · NIM: {req.studentId || '-'}
                              </p>
                              {req.note && (
                                <p className="text-[13px] text-[#374151] mt-2 bg-white p-2.5 rounded-[10px] border border-[#E5E7EB]">
                                  "{req.note}"
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="text-[11px] text-[#6B7280] shrink-0">
                            Diajukan {formatEventTimestamp(req.requestedAt, eventInfo.timezone)}
                          </span>
                        </div>

                        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pt-3 border-t border-slate-200/70">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                            <div>
                              <label className="text-[12px] font-semibold text-[#111827] block mb-1">
                                Tetapkan Peran
                              </label>
                              <select
                                value={assignedRole}
                                onChange={(e) =>
                                  setApprovalRoleMap((prev) => ({
                                    ...prev,
                                    [req.id]: e.target.value as UserRole,
                                  }))
                                }
                                className="w-full px-3 py-2 evora-input text-[13px]"
                              >
                                <option value="member">Member (Anggota)</option>
                                <option value="division_coordinator">Division Coord.</option>
                                <option value="treasurer">Treasurer (Bendahara)</option>
                                <option value="admin">Admin Operasional</option>
                              </select>
                            </div>
                            <div>
                              <label className="text-[12px] font-semibold text-[#111827] block mb-1">
                                Tetapkan Divisi
                              </label>
                              <select
                                value={assignedDivId}
                                onChange={(e) =>
                                  setApprovalDivMap((prev) => ({
                                    ...prev,
                                    [req.id]: e.target.value,
                                  }))
                                }
                                className="w-full px-3 py-2 evora-input text-[13px]"
                              >
                                {divisions.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-[#DC2626] border-[#DC2626]/30 hover:bg-[#FEF2F2]"
                              onClick={() => {
                                setRejectingRequest(req);
                                setRejectReason('');
                              }}
                            >
                              Tolak
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                approveJoinRequest(req.id, { mode: 'accepted_unassigned' })
                              }
                            >
                              Terima (Unassigned)
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() =>
                                approveJoinRequest(req.id, {
                                  mode: 'active',
                                  role: assignedRole,
                                  divisionId: assignedDivId,
                                })
                              }
                            >
                              Setujui & Tugaskan
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {reviewedRequests.length > 0 && (
                <div className="pt-4 mt-4 border-t border-[#E5E7EB]">
                  <p className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider mb-2">
                    Riwayat Keputusan ({reviewedRequests.length})
                  </p>
                  <div className="space-y-1.5 text-[12px]">
                    {reviewedRequests.map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[#374151] py-2 border-b border-[#E5E7EB] last:border-b-0"
                      >
                        <div>
                          <span className="font-semibold text-[#111827]">{r.applicantName}</span>{' '}
                          <span className="text-[#6B7280]">({r.applicantEmail})</span>
                          {r.rejectionReason && (
                            <p className="text-[11px] text-[#DC2626]">Alasan: {r.rejectionReason}</p>
                          )}
                        </div>
                        <span
                          className={`font-semibold shrink-0 ${
                            r.status === 'Disetujui' ? 'text-[#0B7F6B]' : 'text-[#DC2626]'
                          }`}
                        >
                          {r.status}
                          {r.status === 'Disetujui' && r.assignedMembershipStatus === 'accepted_unassigned'
                            ? ' (Accepted-Unassigned)'
                            : r.assignedRole
                            ? ` (${ROLE_DISPLAY_LABELS[r.assignedRole]})`
                            : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </Card>
        </div>
      )}

      {/* SUBTAB 3: ANGGOTA DAN PERAN (WITH INLINE ROLE DROPDOWN + CONFIRM DIALOG) */}
      {subTab === 'members' && (
        <div className="space-y-6">
          <Card padding="none" className="overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-semibold text-[#111827] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#6D5DFB]" />
                  Daftar Anggota Panitia ({filteredMembers.length})
                </h3>
                <p className="text-[12px] text-[#6B7280] mt-0.5">
                  Kelola penempatan divisi, peran utama, dan 10 izin operasional.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    aria-label="Cari anggota"
                    placeholder="Cari nama atau email..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    className="pl-9 pr-3 py-2 text-[13px] evora-input"
                  />
                </div>
                <select
                  aria-label="Filter divisi anggota"
                  value={memberDivFilter}
                  onChange={(e) => setMemberDivFilter(e.target.value)}
                  className="text-[13px] py-2 px-3 evora-input"
                >
                  <option value="all">Semua Divisi</option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Users className="w-5 h-5" />}
                  title="Tidak Ada Anggota Ditemukan"
                  description="Coba ubah kata kunci pencarian atau filter divisi."
                  actionLabel="Reset Filter"
                  onAction={() => {
                    setMemberSearch('');
                    setMemberDivFilter('all');
                  }}
                />
              </div>
            ) : (
              <>
                {/* Desktop Sticky Table */}
                <div className="hidden md:block overflow-x-auto max-h-[540px]">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead className="sticky top-0 z-10 bg-[#F7F8FC] border-b border-slate-200/80 text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-5">Anggota</th>
                        <th className="py-3.5 px-3">Divisi</th>
                        <th className="py-3.5 px-3">Peran & Izin</th>
                        <th className="py-3.5 px-3">Status</th>
                        <th className="py-3.5 px-3">Kontak</th>
                        {canManageMembership && <th className="py-3.5 px-5 text-right">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMembers.map((member) => {
                        const div = divisions.find((d) => d.id === member.divisionId);
                        const isUnassigned = member.membershipStatus === 'accepted_unassigned';
                        const canChangeInlineRole =
                          canManageMembership &&
                          !(member.role === 'event_leader' && currentUser.role !== 'event_leader') &&
                          member.id !== currentUser.id;

                        return (
                          <tr
                            key={member.id}
                            className="hover:bg-[#EFEDFF]/30 evora-transition"
                          >
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-3">
                                <UserAvatar name={member.name} size="sm" />
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#111827]">{member.name}</p>
                                  <p className="text-[12px] text-[#6B7280]">{member.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-[#374151]">
                              {div?.name || (isUnassigned ? 'Belum ditempatkan' : 'Lintas Divisi')}
                            </td>
                            <td className="py-3.5 px-3">
                              {canChangeInlineRole ? (
                                <select
                                  aria-label={`Ubah peran ${member.name}`}
                                  value={member.role}
                                  onChange={(e) => {
                                    const nextRole = e.target.value as UserRole;
                                    if (nextRole !== member.role) {
                                      setPendingRoleChange({ member, nextRole });
                                    }
                                  }}
                                  className="min-h-[36px] px-2.5 py-1 rounded-[10px] border border-[#E5E7EB] bg-white text-[12px] font-semibold text-[#111827] cursor-pointer"
                                >
                                  {currentUser.role === 'event_leader' && (
                                    <option value="event_leader">Event Leader</option>
                                  )}
                                  <option value="admin">Admin</option>
                                  <option value="division_coordinator">Division Coord.</option>
                                  <option value="treasurer">Treasurer</option>
                                  <option value="member">Member</option>
                                </select>
                              ) : (
                                <RoleBadge role={member.role} />
                              )}
                              <p className="text-[11px] text-[#6B7280] mt-1">
                                {member.roleTitle} ·{' '}
                                {member.role === 'event_leader'
                                  ? 'Semua 10 izin'
                                  : `${member.permissions?.length || 0} izin`}
                              </p>
                            </td>
                            <td className="py-3.5 px-3">
                              <MembershipBadge status={member.membershipStatus} />
                            </td>
                            <td className="py-3.5 px-3 font-mono text-[12px] text-[#374151]">
                              {member.phone || '-'}
                            </td>
                            {canManageMembership && (
                              <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => openEditMemberModal(member)}
                                >
                                  Atur Izin
                                </Button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Member Cards */}
                <div className="md:hidden divide-y divide-[#E5E7EB]">
                  {filteredMembers.map((member) => {
                    const div = divisions.find((d) => d.id === member.divisionId);
                    const isUnassigned = member.membershipStatus === 'accepted_unassigned';
                    const canChangeInlineRole =
                      canManageMembership &&
                      !(member.role === 'event_leader' && currentUser.role !== 'event_leader') &&
                      member.id !== currentUser.id;

                    return (
                      <div key={member.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar name={member.name} size="sm" />
                            <div className="min-w-0">
                              <p className="font-semibold text-[14px] text-[#111827] truncate">
                                {member.name}
                              </p>
                              <p className="text-[12px] text-[#6B7280] truncate">{member.email}</p>
                            </div>
                          </div>
                          <RoleBadge role={member.role} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#374151]">
                          <span>Divisi: {div?.name || (isUnassigned ? 'Belum ditempatkan' : 'Lintas Divisi')}</span>
                          <MembershipBadge status={member.membershipStatus} />
                        </div>

                        {canManageMembership && (
                          <div className="flex flex-col sm:flex-row gap-2">
                            {canChangeInlineRole && (
                              <select
                                aria-label={`Ubah peran ${member.name}`}
                                value={member.role}
                                onChange={(e) => {
                                  const nextRole = e.target.value as UserRole;
                                  if (nextRole !== member.role) {
                                    setPendingRoleChange({ member, nextRole });
                                  }
                                }}
                                className="min-h-[44px] px-3 py-2 evora-input text-[13px] font-semibold flex-1"
                              >
                                {currentUser.role === 'event_leader' && (
                                  <option value="event_leader">Event Leader</option>
                                )}
                                <option value="admin">Admin</option>
                                <option value="division_coordinator">Division Coord.</option>
                                <option value="treasurer">Treasurer</option>
                                <option value="member">Member</option>
                              </select>
                            )}
                            <Button
                              variant="secondary"
                              size="md"
                              className="flex-1"
                              onClick={() => openEditMemberModal(member)}
                            >
                              Atur Izin Detail
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* Division Detail Drawer */}
      {selectedDivision && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] max-w-2xl w-full p-6 evora-popover max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-[18px] font-semibold text-[#111827]">
                  Divisi {selectedDivision.name}
                </h3>
                <p className="text-[12px] text-[#6B7280] mt-0.5">{selectedDivision.description}</p>
              </div>
              <button
                onClick={() => setSelectedDivisionId(null)}
                className="text-[#6B7280] hover:text-[#111827] p-1 cursor-pointer"
                aria-label="Tutup detail divisi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-5 text-[13px]">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-[#111827]">
                    Tugas Divisi ({tasks.filter((t) => t.divisionId === selectedDivision.id).length})
                  </h4>
                  <button
                    onClick={() => {
                      setSelectedDivisionId(null);
                      onNavigateTab('tasks');
                    }}
                    className="text-[#6D5DFB] font-semibold hover:underline cursor-pointer text-[12px]"
                  >
                    Buka manajemen tugas →
                  </button>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {tasks
                    .filter((t) => t.divisionId === selectedDivision.id)
                    .map((t) => {
                      const pic = users.find((u) => u.id === t.picId);
                      return (
                        <div
                          key={t.id}
                          className="p-3 rounded-[12px] border border-slate-200/70 bg-[#F7F8FC] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#111827] truncate">{t.title}</p>
                            <p className="text-[11px] text-[#6B7280] mt-0.5">
                              <span title="PIC (Person In Charge)">Penanggung jawab</span>:{' '}
                              {pic?.name || 'Belum ditugaskan'} · Tenggat: {t.deadline || '-'}
                            </p>
                          </div>
                          <TaskStatusBadge status={t.status} />
                        </div>
                      );
                    })}
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-[#111827] mb-2">
                  Anggota Divisi (
                  {users.filter((u) => u.divisionId === selectedDivision.id).length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {users
                    .filter((u) => u.divisionId === selectedDivision.id)
                    .map((u) => (
                      <div
                        key={u.id}
                        className="p-3 rounded-[12px] border border-slate-200/70 bg-[#F7F8FC] flex items-center gap-2.5"
                      >
                        <UserAvatar name={u.name} size="sm" />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#111827] truncate">{u.name}</p>
                          <p className="text-[11px] text-[#6B7280] truncate">{u.roleTitle}</p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setSelectedDivisionId(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Division Modal */}
      {isDivModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] max-w-md w-full p-6 evora-popover">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-semibold text-[18px] text-[#111827]">
                {editingDivision ? 'Edit Divisi' : 'Tambah Divisi Baru'}
              </h3>
              <button
                onClick={() => setIsDivModalOpen(false)}
                className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDivision} className="mt-4 space-y-4 text-[13px]">
              <div>
                <label htmlFor="div-name" className="font-semibold text-[#111827] block mb-1.5">
                  Nama Divisi *
                </label>
                <input
                  id="div-name"
                  type="text"
                  value={divName}
                  onChange={(e) => setDivName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 evora-input"
                />
              </div>
              <div>
                <label htmlFor="div-desc" className="font-semibold text-[#111827] block mb-1.5">
                  Deskripsi Tugas Divisi
                </label>
                <textarea
                  id="div-desc"
                  rows={3}
                  value={divDesc}
                  onChange={(e) => setDivDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 evora-input"
                />
              </div>
              <div>
                <label htmlFor="div-coord" className="font-semibold text-[#111827] block mb-1.5">
                  Koordinator Divisi
                </label>
                <select
                  id="div-coord"
                  value={divCoordinatorId}
                  onChange={(e) => setDivCoordinatorId(e.target.value)}
                  className="w-full px-3.5 py-2.5 evora-input"
                >
                  {activeUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setIsDivModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Simpan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Room Link Modal */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] max-w-md w-full p-6 evora-popover">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-semibold text-[18px] text-[#111827]">Buat Room Link Baru</h3>
              <button
                onClick={() => setIsInviteModalOpen(false)}
                className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateInviteLink} className="mt-4 space-y-4 text-[13px]">
              <div>
                <label htmlFor="inv-label" className="font-semibold text-[#111827] block mb-1.5">
                  Label Room Link *
                </label>
                <input
                  id="inv-label"
                  type="text"
                  value={invLabel}
                  onChange={(e) => setInvLabel(e.target.value)}
                  placeholder="Contoh: Rekrutmen Volunteer Gelombang 2"
                  required
                  className="w-full px-3.5 py-2.5 evora-input"
                />
              </div>
              <div>
                <label htmlFor="inv-role" className="font-semibold text-[#111827] block mb-1.5">
                  Default Peran
                </label>
                <select
                  id="inv-role"
                  value={invDefaultRole}
                  onChange={(e) => setInvDefaultRole(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2.5 evora-input"
                >
                  <option value="member">Member (Anggota)</option>
                  <option value="division_coordinator">Division Coordinator</option>
                  <option value="treasurer">Treasurer (Bendahara)</option>
                  <option value="admin">Admin Operasional</option>
                </select>
              </div>
              <div>
                <label htmlFor="inv-div" className="font-semibold text-[#111827] block mb-1.5">
                  Default Divisi
                </label>
                <select
                  id="inv-div"
                  value={invDefaultDivId}
                  onChange={(e) => setInvDefaultDivId(e.target.value)}
                  className="w-full px-3.5 py-2.5 evora-input"
                >
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setIsInviteModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Buat Room Link
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Join Request Modal */}
      {rejectingRequest && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] max-w-sm w-full p-6 evora-popover text-[13px]">
            <h4 className="font-semibold text-[18px] text-[#111827]">
              Tolak Permintaan {rejectingRequest.applicantName}?
            </h4>
            <p className="text-[#6B7280] mt-1">
              Berikan alasan penolakan (riwayat tersimpan dan pendaftar dapat mengajukan ulang):
            </p>
            <input
              type="text"
              aria-label="Alasan penolakan"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Kuota divisi telah terpenuhi"
              className="w-full mt-3 px-3.5 py-2.5 evora-input"
            />
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRejectingRequest(null)}>
                Batal
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  await rejectJoinRequest(rejectingRequest.id, rejectReason);
                  setRejectingRequest(null);
                }}
              >
                Tolak Permintaan
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Member Role, Status & 10 Fine-Grained Permissions Modal */}
      {editingMember && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-[16px] max-w-2xl w-full p-6 evora-popover my-auto max-h-[92vh] flex flex-col text-[13px]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="font-semibold text-[18px] text-[#111827]">
                  Atur Peran & 10 Izin Akses — {editingMember.name}
                </h3>
                <p className="text-[#6B7280] text-[12px] mt-0.5">
                  Perubahan hak akses divalidasi langsung di server EVORA.
                </p>
              </div>
              <button
                onClick={() => setEditingMember(null)}
                className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMemberAccess} className="mt-4 space-y-4 overflow-y-auto flex-1 pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-member-role" className="font-semibold text-[#111827] block mb-1.5">
                    Peran Utama (Role)
                  </label>
                  <select
                    id="edit-member-role"
                    value={editMemberRole}
                    disabled={editingMember.role === 'event_leader' && currentUser.role !== 'event_leader'}
                    onChange={(e) => handleRoleChangeInModal(e.target.value as UserRole)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  >
                    {currentUser.role === 'event_leader' && (
                      <option value="event_leader">{ROLE_INDONESIAN_LABELS.event_leader}</option>
                    )}
                    <option value="admin">{ROLE_INDONESIAN_LABELS.admin}</option>
                    <option value="division_coordinator">
                      {ROLE_INDONESIAN_LABELS.division_coordinator}
                    </option>
                    <option value="treasurer">{ROLE_INDONESIAN_LABELS.treasurer}</option>
                    <option value="member">{ROLE_INDONESIAN_LABELS.member}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="edit-member-status" className="font-semibold text-[#111827] block mb-1.5">
                    Status Keanggotaan
                  </label>
                  <select
                    id="edit-member-status"
                    value={editMemberStatus}
                    disabled={editMemberRole === 'event_leader'}
                    onChange={(e) => setEditMemberStatus(e.target.value as MembershipStatus)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  >
                    <option value="active">{getMembershipStatusLabel('active')}</option>
                    <option value="accepted_unassigned">
                      {getMembershipStatusLabel('accepted_unassigned')}
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-member-div" className="font-semibold text-[#111827] block mb-1.5">
                    Divisi Penempatan
                  </label>
                  <select
                    id="edit-member-div"
                    value={editMemberDivId}
                    disabled={editMemberStatus === 'accepted_unassigned'}
                    onChange={(e) => setEditMemberDivId(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  >
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="edit-member-title" className="font-semibold text-[#111827] block mb-1.5">
                    Label Jabatan (Opsional)
                  </label>
                  <input
                    id="edit-member-title"
                    type="text"
                    value={editMemberTitle}
                    onChange={(e) => setEditMemberTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2.5">
                  <label className="font-semibold text-[#111827]">
                    10 Izin Operasional Terperinci
                  </label>
                  <span className="text-[11px] font-medium text-[#6B7280]">
                    {editMemberStatus === 'accepted_unassigned'
                      ? 'Dinonaktifkan saat Accepted-Unassigned'
                      : editMemberRole === 'event_leader'
                      ? 'Event Leader selalu memiliki semua izin'
                      : `${editMemberPerms.length}/10 izin aktif`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_FINE_GRAINED_PERMISSIONS.map((perm) => {
                    const isChecked =
                      editMemberStatus === 'active' &&
                      (editMemberRole === 'event_leader' || editMemberPerms.includes(perm.key));

                    const isBlockedByMatrix =
                      editMemberStatus === 'accepted_unassigned' ||
                      editMemberRole === 'event_leader' ||
                      editMemberRole === 'treasurer' ||
                      ((editMemberRole === 'division_coordinator' || editMemberRole === 'member') &&
                        (perm.key === 'view_budget' || perm.key === 'manage_budget'));

                    return (
                      <label
                        key={perm.key}
                        className={`p-3 rounded-[12px] border flex items-start gap-2.5 evora-transition ${
                          isChecked
                            ? 'border-[#21C7A8]/50 bg-[#21C7A8]/[0.06]'
                            : 'border-slate-200 bg-white'
                        } ${isBlockedByMatrix ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Izin ${perm.label}`}
                          checked={isChecked}
                          disabled={isBlockedByMatrix}
                          onChange={() => handleTogglePermInModal(perm.key)}
                          className="mt-0.5 h-4 w-4 rounded border-[#E5E7EB] text-[#6D5DFB] focus:ring-[#6D5DFB]"
                        />
                        <div>
                          <p className="font-semibold text-[#111827] leading-tight">{perm.label}</p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                            {perm.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditingMember(null)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={isSavingAccess}>
                  Simpan Peran & Izin
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Revoke Room Link Confirmation */}
      <ConfirmDialog
        open={Boolean(revokingLink)}
        onClose={() => setRevokingLink(null)}
        title="Cabut Room Link Ini?"
        description={`Tautan "${revokingLink?.label || ''}" akan langsung dinonaktifkan.`}
        impactNote="Siapa pun yang membuka link ini tidak lagi bisa mengirim permintaan bergabung. Anggota yang sudah masuk tidak terpengaruh."
        confirmLabel="Ya, Cabut Link"
        tone="danger"
        onConfirm={async () => {
          if (!revokingLink) return;
          await revokeInvitationLink(revokingLink.id);
          setRevokingLink(null);
        }}
      />

      {/* Inline Role Change Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingRoleChange)}
        onClose={() => setPendingRoleChange(null)}
        title="Ubah Peran Anggota?"
        description={
          pendingRoleChange
            ? `Ubah peran ${pendingRoleChange.member.name} dari ${ROLE_DISPLAY_LABELS[pendingRoleChange.member.role]} menjadi ${ROLE_DISPLAY_LABELS[pendingRoleChange.nextRole]}?`
            : ''
        }
        impactNote="Izin akses anggota akan disesuaikan otomatis mengikuti standar peran baru dan langsung divalidasi oleh server."
        confirmLabel="Ya, Ubah Peran"
        tone="primary"
        loading={isConfirmingRoleChange}
        onConfirm={handleConfirmInlineRoleChange}
      />
    </div>
  );
};
