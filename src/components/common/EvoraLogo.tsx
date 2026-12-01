import React from 'react';
import { EVORA_TOKENS } from '../../styles/tokens';

interface EvoraLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const EvoraLogo: React.FC<EvoraLogoProps> = ({
  variant = 'light',
  size = 'md',
  showTagline = false,
}) => {
  const emblemSize =
    size === 'sm' ? 'w-8 h-8 p-1 rounded-[10px]' : size === 'lg' ? 'w-11 h-11 p-1.5 rounded-[14px]' : 'w-9 h-9 p-1 rounded-[12px]';

  const wordmarkSize =
    size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-[20px]' : 'text-[17px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${emblemSize} bg-white flex items-center justify-center shrink-0 shadow-xs ring-1 ${
          variant === 'dark' ? 'ring-white/15' : 'ring-[#111827]/10'
        }`}
      >
        <img
          src={EVORA_TOKENS.logoSrc}
          alt="Logo EVORA"
          className="w-full h-full object-contain"
        />
      </div>
      <div className="min-w-0">
        <span
          className={`${wordmarkSize} font-bold tracking-tight block leading-none ${
            variant === 'dark' ? 'text-white' : 'text-[#111827]'
          }`}
        >
          EVORA
        </span>
        {showTagline && (
          <span
            className={`text-[11px] block mt-0.5 truncate ${
              variant === 'dark' ? 'text-slate-400' : 'text-[#6B7280]'
            }`}
          >
            Event Operations Platform
          </span>
        )}
      </div>
    </div>
  );
};
