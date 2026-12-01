import React from 'react';
import { Card } from './Card';

export type StatTone = 'primary' | 'mint' | 'warning' | 'danger' | 'neutral';

interface StatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon: React.ReactNode;
  tone?: StatTone;
  onClick?: () => void;
  actionLabel?: string;
  className?: string;
}

const TONE_ICON_STYLES: Record<StatTone, string> = {
  primary: 'bg-[#EFEDFF] text-[#5B4AE8]',
  mint: 'bg-[#E6F8F4] text-[#0B7F6B]',
  warning: 'bg-[#FEF3C7] text-[#B45309]',
  danger: 'bg-[#FEF2F2] text-[#DC2626]',
  neutral: 'bg-[#F7F8FC] text-[#374151] border border-[#E5E7EB]',
};

const TONE_VALUE_STYLES: Record<StatTone, string> = {
  primary: 'text-[#111827]',
  mint: 'text-[#0B7F6B]',
  warning: 'text-[#B45309]',
  danger: 'text-[#DC2626]',
  neutral: 'text-[#111827]',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  helper,
  icon,
  tone = 'primary',
  onClick,
  actionLabel,
  className = '',
}) => {
  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-[12px] leading-[16px] font-medium text-[#6B7280]">{label}</p>
        <p
          className={`text-[32px] leading-[40px] font-bold tabular-nums mt-1.5 break-words ${TONE_VALUE_STYLES[tone]}`}
        >
          {value}
        </p>
        {helper && (
          <p className="text-[12px] leading-[16px] text-[#6B7280] mt-1.5">{helper}</p>
        )}
        {actionLabel && onClick && (
          <span className="inline-flex items-center text-[12px] font-semibold text-[#5B4AE8] mt-2">
            {actionLabel} →
          </span>
        )}
      </div>
      <div
        className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${TONE_ICON_STYLES[tone]}`}
        aria-hidden="true"
      >
        {icon}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <Card
        hoverable
        padding="md"
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
        className={`text-left cursor-pointer ${className}`}
      >
        {content}
      </Card>
    );
  }

  return (
    <Card padding="md" className={className}>
      {content}
    </Card>
  );
};
