import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Link2, QrCode, Share2 } from 'lucide-react';
import { Button } from './Button';
import { CopyField } from './CopyField';

interface RoomLinkCardProps {
  token: string;
  eventName: string;
  label?: string;
  onNotifyCopy?: (message: string) => void;
  showQr?: boolean;
  compact?: boolean;
}

export const buildRoomInviteUrl = (token: string): string => {
  if (typeof window === 'undefined') return `?invite=${token}`;
  return `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(token)}`;
};

export const RoomLinkCard: React.FC<RoomLinkCardProps> = ({
  token,
  eventName,
  label,
  onNotifyCopy,
  showQr = true,
  compact = false,
}) => {
  const fullUrl = buildRoomInviteUrl(token);

  const handleNotifyCopied = () => {
    onNotifyCopy?.('Room Link disalin ke papan klip.');
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Undangan Kepanitiaan — ${eventName}`,
          text: `Bergabung ke Event Room "${eventName}" di EVORA:`,
          url: fullUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported -> fallback to copy
      }
    }
    try {
      await navigator.clipboard?.writeText(fullUrl);
    } catch {
      // Ignore clipboard failure
    }
    handleNotifyCopied();
  };

  return (
    <div
      className={`rounded-[16px] border border-[#E5E7EB] bg-[#F7F8FC] ${
        compact ? 'p-4' : 'p-4 sm:p-6'
      } space-y-4`}
    >
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[12px] bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#111827] truncate">
                {label || 'Room Link Aktif'}
              </p>
              <p className="text-[12px] text-[#6B7280]">
                Tautan acak unik untuk mengundang panitia bergabung
              </p>
            </div>
          </div>

          <CopyField
            value={fullUrl}
            buttonLabel="Salin"
            onCopied={handleNotifyCopied}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleShare}
              leftIcon={<Share2 className="w-4 h-4" />}
            >
              Bagikan Link
            </Button>
          </div>

          <p className="text-[12px] leading-[18px] text-[#6B7280]">
            Link tidak kedaluwarsa otomatis; Event Leader bisa mencabutnya kapan saja.
          </p>
        </div>

        {showQr && (
          <div className="flex flex-col items-center justify-center bg-white border border-[#E5E7EB] rounded-[16px] p-4 shrink-0 self-start md:self-center">
            <QRCodeSVG
              value={fullUrl}
              size={compact ? 96 : 116}
              bgColor="#FFFFFF"
              fgColor="#111827"
              level="M"
              includeMargin={false}
            />
            <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-[#6B7280]">
              <QrCode className="w-3.5 h-3.5 text-[#5B4AE8]" />
              Kode QR Room
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
