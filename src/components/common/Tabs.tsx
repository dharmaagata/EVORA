import React from 'react';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number | null;
  badgeTone?: 'primary' | 'danger' | 'mint' | 'neutral';
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  activeId,
  onChange,
  ariaLabel = 'Navigasi Tab',
  className = '',
}) => {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-[16px] border border-[#E5E7EB] shadow-[0_1px_2px_rgba(17,24,39,0.04)] ${className}`}
    >
      {items.map((item) => {
        const isActive = activeId === item.id;
        const badgeCls = isActive
          ? 'bg-white/20 text-white'
          : item.badgeTone === 'danger'
          ? 'bg-[#FEF2F2] text-[#DC2626]'
          : item.badgeTone === 'mint'
          ? 'bg-[#E6F8F4] text-[#0B7F6B]'
          : 'bg-[#EFEDFF] text-[#5B4AE8]';

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`min-h-[40px] px-3.5 py-2 rounded-[12px] text-[13px] font-semibold flex items-center gap-2 evora-transition cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-[#6D5DFB] text-white shadow-[0_2px_8px_rgba(109,93,251,0.28)]'
                : 'text-[#374151] hover:bg-[#F7F8FC] hover:text-[#111827]'
            }`}
          >
            {item.icon && <span className="shrink-0 inline-flex">{item.icon}</span>}
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge !== null && item.badge !== 0 && (
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${badgeCls}`}>
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
