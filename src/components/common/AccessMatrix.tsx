import React from 'react';
import { Info } from 'lucide-react';

type MatrixCellTone = 'full' | 'purpleTint' | 'mintTint' | 'grayTint' | 'none';

interface AccessMatrixModuleRow {
  moduleName: string;
  cells: {
    label: string;
    tone: MatrixCellTone;
  }[];
}

export const ACCESS_MATRIX_ROLE_HEADERS = [
  'Event Leader',
  'Admin',
  'Division Coord.',
  'Treasurer',
  'Member',
];

export const ACCESS_MATRIX_ROWS: AccessMatrixModuleRow[] = [
  {
    moduleName: 'Tasks',
    cells: [
      { label: 'Full', tone: 'full' },
      { label: 'Manage', tone: 'purpleTint' },
      { label: 'Division', tone: 'purpleTint' },
      { label: 'View', tone: 'grayTint' },
      { label: 'Update own', tone: 'grayTint' },
    ],
  },
  {
    moduleName: 'Rundown',
    cells: [
      { label: 'Full', tone: 'full' },
      { label: 'Manage', tone: 'purpleTint' },
      { label: 'By perm.', tone: 'mintTint' },
      { label: 'View', tone: 'grayTint' },
      { label: 'View', tone: 'grayTint' },
    ],
  },
  {
    moduleName: 'Budget',
    cells: [
      { label: 'Full', tone: 'full' },
      { label: 'By perm.', tone: 'mintTint' },
      { label: 'None', tone: 'none' },
      { label: 'Full', tone: 'full' },
      { label: 'None', tone: 'none' },
    ],
  },
  {
    moduleName: 'Shifts',
    cells: [
      { label: 'Full', tone: 'full' },
      { label: 'Manage', tone: 'purpleTint' },
      { label: 'By perm.', tone: 'mintTint' },
      { label: 'None', tone: 'none' },
      { label: 'View own', tone: 'grayTint' },
    ],
  },
  {
    moduleName: 'Urgent',
    cells: [
      { label: 'Full', tone: 'full' },
      { label: 'Review', tone: 'mintTint' },
      { label: 'Review', tone: 'mintTint' },
      { label: 'View', tone: 'grayTint' },
      { label: 'Report', tone: 'purpleTint' },
    ],
  },
];

const getMatrixCellClasses = (tone: MatrixCellTone): string => {
  switch (tone) {
    case 'full':
      return 'bg-[#6D5DFB] text-white';
    case 'purpleTint':
      return 'bg-[#EFEDFF] text-[#5B4AE8]';
    case 'mintTint':
      return 'bg-[#E6F8F4] text-[#0B7F6B]';
    case 'grayTint':
      return 'bg-[#F7F8FC] text-[#374151] border border-[#E5E7EB]';
    case 'none':
      return 'bg-white text-[#6B7280] border border-[#E5E7EB]';
  }
};

export const AccessMatrix: React.FC = () => {
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-[16px] border border-[#E5E7EB] bg-white">
        <table className="w-full min-w-[660px] text-left border-collapse">
          <thead>
            <tr className="bg-[#111827] text-white">
              <th className="px-4 py-3 text-[12px] font-semibold uppercase tracking-wider rounded-tl-[15px]">
                Modul
              </th>
              {ACCESS_MATRIX_ROLE_HEADERS.map((roleName, idx) => (
                <th
                  key={roleName}
                  className={`px-3 py-3 text-[12px] font-semibold text-center ${
                    idx === ACCESS_MATRIX_ROLE_HEADERS.length - 1 ? 'rounded-tr-[15px]' : ''
                  }`}
                >
                  {roleName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {ACCESS_MATRIX_ROWS.map((row) => (
              <tr key={row.moduleName} className="hover:bg-[#F7F8FC]/70 evora-transition">
                <td className="px-4 py-3 text-[13px] font-semibold text-[#111827] whitespace-nowrap">
                  {row.moduleName}
                </td>
                {row.cells.map((cell, cIdx) => (
                  <td key={`${row.moduleName}-${cIdx}`} className="px-2.5 py-2.5 text-center">
                    <span
                      className={`inline-flex items-center justify-center min-w-[92px] px-2.5 py-1 rounded-[10px] text-[12px] font-semibold ${getMatrixCellClasses(
                        cell.tone
                      )}`}
                    >
                      {cell.label}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-[12px] bg-[#F7F8FC] border border-[#E5E7EB] p-3.5 text-[12px] leading-[18px] text-[#374151] flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#5B4AE8] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong className="text-[#111827]">By perm.</strong> dan{' '}
          <strong className="text-[#111827]">Review</strong> hanya berlaku bila Event Leader
          memberikan izinnya. Ditambah 10 izin terperinci, semuanya dicek di server.
        </p>
      </div>
    </div>
  );
};
