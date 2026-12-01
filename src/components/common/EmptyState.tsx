import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'purple' | 'mint' | 'neutral';
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  tone = 'purple',
}) => {
  const iconBg =
    tone === 'mint'
      ? 'bg-[#E6F8F4] text-[#0B7F6B]'
      : tone === 'neutral'
      ? 'bg-[#F7F8FC] text-[#6B7280] border border-[#E5E7EB]'
      : 'bg-[#EFEDFF] text-[#5B4AE8]';

  return (
    <div className="evora-card p-6 sm:p-8 text-center flex flex-col items-center justify-center">
      <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${iconBg}`}>
        {icon}
      </div>
      <h3 className="text-[16px] font-medium leading-[24px] text-[#111827]">{title}</h3>
      <p className="text-[14px] leading-[22px] text-[#6B7280] max-w-md mt-1">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button variant="primary" size="md" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
};

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div
    className={`animate-pulse rounded-[12px] bg-[#E5E7EB]/80 ${className}`}
    aria-hidden="true"
  />
);

export const WorkspaceLoadingSkeleton: React.FC = () => (
  <div className="min-h-screen bg-[#F7F8FC] flex">
    <div className="hidden lg:block w-64 bg-[#111827] p-5 space-y-6">
      <SkeletonBlock className="h-9 w-32 bg-white/10" />
      <div className="space-y-2">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <SkeletonBlock key={i} className="h-10 w-full bg-white/10" />
        ))}
      </div>
    </div>
    <div className="flex-1 p-4 sm:p-6 space-y-6 max-w-[1200px] w-full mx-auto">
      <SkeletonBlock className="h-16 w-full bg-white" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <SkeletonBlock key={i} className="h-28 w-full bg-white" />
        ))}
      </div>
      <SkeletonBlock className="h-64 w-full bg-white" />
    </div>
  </div>
);
