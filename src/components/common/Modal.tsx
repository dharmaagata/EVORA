import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from './Button';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  description,
  size = 'md',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const maxW =
    size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evora-modal-title"
    >
      <div
        className={`bg-white rounded-[16px] ${maxW} w-full p-4 sm:p-6 evora-popover text-[#374151] my-auto`}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
          <div className="min-w-0">
            <h2
              id="evora-modal-title"
              className="text-[20px] font-semibold leading-[28px] text-[#111827]"
            >
              {title}
            </h2>
            {description && (
              <p className="text-[12px] leading-[16px] text-[#6B7280] mt-0.5">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[10px] text-[#6B7280] hover:text-[#111827] hover:bg-[#F7F8FC] cursor-pointer shrink-0"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4">{children}</div>

        {footer && (
          <div className="mt-5 pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-2 flex-wrap">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  impactNote?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'warning';
  loading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  impactNote,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  tone = 'danger',
  loading = false,
}) => {
  if (!open) return null;

  const iconBg =
    tone === 'danger'
      ? 'bg-[#FEF2F2] text-[#DC2626]'
      : tone === 'warning'
      ? 'bg-[#FEF3C7] text-[#B45309]'
      : 'bg-[#EFEDFF] text-[#5B4AE8]';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            size="md"
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${iconBg}`}
          aria-hidden="true"
        >
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="min-w-0 space-y-2">
          <p className="text-[14px] leading-[22px] text-[#374151]">{description}</p>
          {impactNote && (
            <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FC] px-3 py-2.5 text-[12px] leading-[18px] text-[#6B7280]">
              <strong className="text-[#111827] font-semibold">Dampak: </strong>
              {impactNote}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
