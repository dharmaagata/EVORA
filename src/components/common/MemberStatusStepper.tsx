import React from 'react';
import { Check, Clock, ShieldAlert, UserCheck, UserPlus, XCircle } from 'lucide-react';

export type MemberJourneyStage =
  | 'prospective'
  | 'pending'
  | 'decision_rejected'
  | 'accepted_unassigned'
  | 'active';

interface MemberStatusStepperProps {
  currentStage: MemberJourneyStage;
  compact?: boolean;
}

const STEPS: {
  id: string;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'prospective',
    label: 'Prospective Member',
    sublabel: 'Buka Room Link & kirim pengajuan',
    icon: UserPlus,
  },
  {
    id: 'pending',
    label: 'Pending',
    sublabel: 'Menunggu persetujuan',
    icon: Clock,
  },
  {
    id: 'decision',
    label: 'Decision',
    sublabel: 'Tinjau Event Leader / Admin',
    icon: ShieldAlert,
  },
  {
    id: 'accepted_unassigned',
    label: 'Accepted-Unassigned',
    sublabel: 'Diterima, akses terbatas',
    icon: UserCheck,
  },
  {
    id: 'active',
    label: 'Active',
    sublabel: 'Peran & divisi ditetapkan',
    icon: Check,
  },
];

export const MemberStatusStepper: React.FC<MemberStatusStepperProps> = ({
  currentStage,
  compact = false,
}) => {
  const stageIndexMap: Record<MemberJourneyStage, number> = {
    prospective: 0,
    pending: 1,
    decision_rejected: 2,
    accepted_unassigned: 3,
    active: 4,
  };

  const activeIdx = stageIndexMap[currentStage];
  const isRejected = currentStage === 'decision_rejected';

  return (
    <div className={compact ? 'py-1' : 'py-2'}>
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
        {STEPS.map((step, idx) => {
          const Icon = isRejected && idx === 2 ? XCircle : step.icon;
          const isCompleted = idx < activeIdx || (currentStage === 'active' && idx === 4);
          const isCurrent = idx === activeIdx && currentStage !== 'active';

          let boxClass = 'bg-white border-[#E5E7EB] text-[#6B7280]';
          let iconWrapClass = 'bg-[#F7F8FC] text-[#6B7280]';
          let labelClass = 'text-[#374151]';

          if (isCompleted) {
            boxClass = 'bg-[#E6F8F4] border-[#21C7A8]/35 text-[#111827]';
            iconWrapClass = 'bg-[#0B7F6B] text-white';
            labelClass = 'text-[#0B7F6B]';
          } else if (isCurrent && isRejected) {
            boxClass = 'bg-[#FEF2F2] border-[#DC2626]/25 text-[#111827]';
            iconWrapClass = 'bg-[#DC2626] text-white';
            labelClass = 'text-[#DC2626]';
          } else if (isCurrent) {
            boxClass = 'bg-[#EFEDFF] border-[#6D5DFB]/40 text-[#111827]';
            iconWrapClass = 'bg-[#6D5DFB] text-white';
            labelClass = 'text-[#5B4AE8]';
          }

          return (
            <div
              key={step.id}
              className={`rounded-[12px] border p-2.5 flex sm:flex-col items-center sm:items-start gap-2.5 sm:gap-1.5 evora-transition ${boxClass}`}
            >
              <div className="flex items-center gap-2 w-full">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[11px] font-semibold ${iconWrapClass}`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] sm:ml-auto tabular-nums">
                  {idx + 1}/5
                </span>
              </div>
              <div className="min-w-0">
                <p className={`text-[12px] font-semibold leading-tight ${labelClass}`}>
                  {step.label}
                </p>
                {!compact && (
                  <p className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                    {isRejected && idx === 2 ? 'Ditolak (bisa ajukan ulang)' : step.sublabel}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
