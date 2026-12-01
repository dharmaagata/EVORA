import React from 'react';

interface UserAvatarProps {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const PALETTE = [
  'bg-[#6D5DFB] text-white',
  'bg-[#0B7F6B] text-white',
  'bg-[#111827] text-white',
  'bg-[#5B4AE8] text-white',
  'bg-[#B45309] text-white',
];

function getInitials(name: string): string {
  const parts = (name || '?').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getColorClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

export const UserAvatar: React.FC<UserAvatarProps> = ({ name, size = 'sm', className = '' }) => {
  const sizeClass =
    size === 'xs'
      ? 'w-6 h-6 text-[10px]'
      : size === 'md'
      ? 'w-9 h-9 text-[12px]'
      : size === 'lg'
      ? 'w-11 h-11 text-[14px]'
      : 'w-8 h-8 text-[11px]';

  return (
    <span
      title={name}
      aria-label={name}
      className={`inline-flex items-center justify-center rounded-full font-semibold shrink-0 select-none ${sizeClass} ${getColorClass(
        name
      )} ${className}`}
    >
      {getInitials(name)}
    </span>
  );
};
