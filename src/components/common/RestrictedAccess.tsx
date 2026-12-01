import React from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { Card } from './Card';
import { Button } from './Button';

interface RestrictedAccessProps {
  featureName: string;
  grantedBy?: string;
  reason?: string;
  onBackToDashboard: () => void;
}

export const RestrictedAccess: React.FC<RestrictedAccessProps> = ({
  featureName,
  grantedBy = 'Event Leader',
  reason,
  onBackToDashboard,
}) => {
  return (
    <Card className="max-w-xl mx-auto my-6 text-center">
      <div className="w-12 h-12 rounded-full bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mx-auto mb-3">
        <Lock className="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 className="text-[20px] font-semibold leading-[28px] text-[#111827]">
        Akses dibatasi
      </h2>
      <p className="text-[14px] leading-[22px] text-[#374151] mt-2">
        Peran kamu saat ini belum memiliki izin untuk membuka halaman{' '}
        <strong className="text-[#111827]">{featureName}</strong>.
      </p>
      <p className="text-[12px] leading-[18px] text-[#6B7280] mt-2">
        {reason ||
          `Untuk mendapatkan akses ke ${featureName}, hubungi ${grantedBy} agar peran atau izin terperinci kamu diperbarui. Pengecekan akses juga tetap diberlakukan di server.`}
      </p>
      <div className="mt-5 flex justify-center">
        <Button
          variant="primary"
          size="md"
          onClick={onBackToDashboard}
          leftIcon={<ArrowLeft className="w-4 h-4" />}
        >
          Kembali ke Dashboard
        </Button>
      </div>
    </Card>
  );
};
