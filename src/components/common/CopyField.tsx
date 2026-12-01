import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from './Button';

interface CopyFieldProps {
  value: string;
  label?: string;
  onCopied?: () => void;
  buttonLabel?: string;
  mono?: boolean;
  className?: string;
}

export const CopyField: React.FC<CopyFieldProps> = ({
  value,
  label,
  onCopied,
  buttonLabel = 'Salin',
  mono = true,
  className = '',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(value);
    } catch {
      // Clipboard fallback ignored
    }
    setCopied(true);
    onCopied?.();
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className={className}>
      {label && (
        <p className="text-[12px] font-medium text-[#6B7280] mb-1.5">{label}</p>
      )}
      <div className="bg-white border border-[#E5E7EB] rounded-[12px] p-1.5 pl-3 flex items-center justify-between gap-2">
        <span
          className={`text-[12px] sm:text-[13px] ${
            mono ? 'font-mono text-[#5B4AE8]' : 'text-[#111827]'
          } break-all select-all min-w-0 flex-1`}
        >
          {value}
        </span>
        <Button
          type="button"
          variant={copied ? 'secondary' : 'primary'}
          size="sm"
          onClick={handleCopy}
          leftIcon={
            copied ? (
              <Check className="w-3.5 h-3.5 text-[#0B7F6B]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )
          }
        >
          {copied ? 'Tersalin' : buttonLabel}
        </Button>
      </div>
    </div>
  );
};
