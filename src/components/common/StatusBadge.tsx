import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Award,
  CheckCircle2,
  CircleDashed,
  Clock,
  Crown,
  Flame,
  Loader2,
  Shield,
  ShieldAlert,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  INCIDENT_SEVERITY_META,
  INCIDENT_STATUS_META,
  ROLE_STYLE_META,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
} from '../../styles/tokens';
import { ROLE_DISPLAY_LABELS } from '../../utils/permissions';
import {
  IncidentSeverity,
  IncidentStatus,
  MembershipStatus,
  RundownStatus,
  TaskPriority,
  TaskStatus,
  UserRole,
} from '../../types';

export type BadgeTone = 'primary' | 'mint' | 'warning' | 'danger' | 'neutral' | 'navy';

const GENERIC_TONE_CLASSES: Record<BadgeTone, string> = {
  primary: 'bg-[#EFEDFF] text-[#5B4AE8] border-[#6D5DFB]/25',
  mint: 'bg-[#E6F8F4] text-[#0B7F6B] border-[#21C7A8]/35',
  warning: 'bg-[#FEF3C7] text-[#B45309] border-[#B45309]/25',
  danger: 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/25',
  neutral: 'bg-[#F7F8FC] text-[#374151] border-[#E5E7EB]',
  navy: 'bg-[#111827] text-white border-[#111827]',
};

export const Badge: React.FC<{
  tone?: BadgeTone;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', icon, children, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${GENERIC_TONE_CLASSES[tone]} ${className}`}
  >
    {icon && <span className="shrink-0 inline-flex items-center" aria-hidden="true">{icon}</span>}
    <span>{children}</span>
  </span>
);

export const RoleBadge: React.FC<{ role: UserRole; className?: string }> = ({
  role,
  className = '',
}) => {
  const style = ROLE_STYLE_META[role];
  const Icon =
    role === 'event_leader'
      ? Crown
      : role === 'admin'
      ? Shield
      : role === 'division_coordinator'
      ? Award
      : role === 'treasurer'
      ? Wallet
      : Users;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${style.badgeBg} ${style.badgeText} ${style.borderClass} ${className}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{ROLE_DISPLAY_LABELS[role]}</span>
    </span>
  );
};

export const MembershipBadge: React.FC<{ status: MembershipStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  if (status === 'accepted_unassigned') {
    return (
      <Badge tone="warning" icon={<Clock className="w-3 h-3" />} className={className}>
        Accepted-Unassigned
      </Badge>
    );
  }
  return (
    <Badge tone="mint" icon={<UserCheck className="w-3 h-3" />} className={className}>
      Active
    </Badge>
  );
};

export const TaskStatusBadge: React.FC<{ status: TaskStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const meta = TASK_STATUS_META[status];
  const Icon =
    status === 'Done'
      ? CheckCircle2
      : status === 'In Progress'
      ? Loader2
      : status === 'Blocked'
      ? AlertOctagon
      : CircleDashed;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
};

export const TaskPriorityBadge: React.FC<{ priority: TaskPriority; className?: string }> = ({
  priority,
  className = '',
}) => {
  const meta = TASK_PRIORITY_META[priority];
  const Icon =
    priority === 'Mendesak' ? Flame : priority === 'Tinggi' ? AlertTriangle : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
};

export const IncidentStatusBadge: React.FC<{ status: IncidentStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const meta = INCIDENT_STATUS_META[status];
  const Icon =
    status === 'RESOLVED' ? CheckCircle2 : status === 'IN PROGRESS' ? Clock : ShieldAlert;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
};

export const IncidentSeverityBadge: React.FC<{ severity: IncidentSeverity; className?: string }> = ({
  severity,
  className = '',
}) => {
  const meta = INCIDENT_SEVERITY_META[severity];
  const Icon =
    severity === 'Critical' ? AlertOctagon : severity === 'High' ? AlertTriangle : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
};

export const RundownStatusBadge: React.FC<{ status: RundownStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  let styles = 'bg-[#F7F8FC] text-[#374151] border-[#E5E7EB]';
  let Icon = Clock;
  let label: string = status;

  if (status === 'Sedang Berlangsung') {
    styles = 'bg-[#6D5DFB] text-white border-[#6D5DFB]';
    Icon = Loader2;
    label = 'Sedang berlangsung';
  } else if (status === 'Selesai') {
    styles = 'bg-[#E6F8F4] text-[#0B7F6B] border-[#21C7A8]/35';
    Icon = CheckCircle2;
  } else if (status === 'Terlambat' || status === 'Ditunda') {
    styles = 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/25';
    Icon = AlertTriangle;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${styles} ${className}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
