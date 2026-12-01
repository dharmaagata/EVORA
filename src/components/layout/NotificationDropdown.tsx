import React from 'react';
import { useEvent } from '../../context/EventContext';
import { formatEventTimestamp } from '../../utils/dateUtils';
import { Bell, CheckCheck, AlertTriangle, Calendar, Info, ShieldAlert, Users } from 'lucide-react';

interface NotificationDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tabId: string) => void;
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({
  isOpen,
  onClose,
  onNavigateTab,
}) => {
  const { eventInfo, notifications, markAllNotificationsRead } = useEvent();

  if (!isOpen || !eventInfo) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case 'alert':
        return (
          <div className="w-8 h-8 rounded-full bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
        );
      case 'incident':
        return (
          <div className="w-8 h-8 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
        );
      case 'rundown':
        return (
          <div className="w-8 h-8 rounded-full bg-[#E6F8F4] text-[#0B7F6B] flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
        );
      case 'membership':
        return (
          <div className="w-8 h-8 rounded-full bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
        );
      default:
        return (
          <div className="w-8 h-8 rounded-full bg-[#F7F8FC] text-[#374151] border border-[#E5E7EB] flex items-center justify-center shrink-0">
            <Info className="w-4 h-4" />
          </div>
        );
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-[16px] evora-popover z-50 overflow-hidden">
        <div className="px-4 py-3.5 bg-[#F7F8FC] border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#5B4AE8]" />
            <h4 className="font-semibold text-[13px] text-[#111827]">Notifikasi</h4>
            {unreadCount > 0 && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EFEDFF] text-[#5B4AE8]">
                {unreadCount} baru
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="text-[12px] text-[#5B4AE8] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Tandai dibaca
            </button>
          )}
        </div>

        <div className="max-h-88 overflow-y-auto divide-y divide-[#E5E7EB]">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-[#6B7280]">
              Tidak ada notifikasi saat ini
            </div>
          ) : (
            notifications.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => {
                  if (notif.linkTab) {
                    onNavigateTab(notif.linkTab);
                    onClose();
                  }
                }}
                className={`w-full text-left p-4 hover:bg-[#F7F8FC] evora-transition cursor-pointer flex gap-3 ${
                  !notif.isRead ? 'bg-[#EFEDFF]/40' : ''
                }`}
              >
                {getIcon(notif.type)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-[13px] truncate ${
                        !notif.isRead ? 'font-semibold text-[#111827]' : 'font-medium text-[#374151]'
                      }`}
                    >
                      {notif.title}
                    </p>
                    <span className="text-[11px] text-[#6B7280] shrink-0 tabular-nums">
                      {formatEventTimestamp(notif.timestamp, eventInfo.timezone, {
                        includeDate: false,
                        includeTime: true,
                      })}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#6B7280] mt-0.5 line-clamp-2 leading-relaxed">
                    {notif.message}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </>
  );
};
