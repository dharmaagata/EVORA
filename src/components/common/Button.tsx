import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#6D5DFB] hover:bg-[#5B4AE8] text-white border border-transparent shadow-[0_2px_8px_rgba(109,93,251,0.28)] hover:shadow-[0_4px_14px_rgba(109,93,251,0.34)]',
  secondary:
    'bg-[#EFEDFF] hover:bg-[#6D5DFB]/15 text-[#5B4AE8] border border-[#6D5DFB]/25 hover:border-[#6D5DFB]/50',
  outline:
    'bg-white hover:bg-[#F7F8FC] text-[#111827] border border-[#E5E7EB] hover:border-[#D1D5DB]',
  danger:
    'bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-transparent shadow-[0_2px_8px_rgba(220,38,38,0.22)]',
  ghost:
    'bg-transparent hover:bg-[#F7F8FC] text-[#374151] hover:text-[#111827] border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] sm:min-h-[36px] px-3 py-1.5 text-[12px]',
  md: 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-[13px]',
  lg: 'min-h-[44px] px-5 py-2.5 text-[14px]',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center gap-2 rounded-[12px] font-semibold whitespace-nowrap shrink-0 evora-transition cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed disabled:shadow-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0 inline-flex items-center">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!loading && rightIcon && (
        <span className="shrink-0 inline-flex items-center">{rightIcon}</span>
      )}
    </button>
  );
};
