import React from 'react';

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  className?: string;
  render: (row: T) => React.ReactNode;
}

interface TableProps<T> {
  data: T[];
  columns: TableColumn<T>[];
  getRowKey: (row: T) => string;
  renderMobileCard?: (row: T) => React.ReactNode;
  onRowClick?: (row: T) => void;
  emptyState?: React.ReactNode;
}

export function Table<T>({
  data,
  columns,
  getRowKey,
  renderMobileCard,
  onRowClick,
  emptyState,
}: TableProps<T>) {
  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <>
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block evora-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F7F8FC] text-[12px] font-semibold text-[#6B7280]">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 py-3 ${
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                    } ${col.className || ''}`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[14px] text-[#374151]">
              {data.map((row) => (
                <tr
                  key={getRowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={
                    onRowClick
                      ? 'hover:bg-[#F7F8FC] cursor-pointer evora-transition'
                      : 'hover:bg-[#F7F8FC]/60 evora-transition'
                  }
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3.5 align-middle ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                      } ${col.className || ''}`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="md:hidden space-y-3">
        {data.map((row) => {
          if (renderMobileCard) {
            return <div key={getRowKey(row)}>{renderMobileCard(row)}</div>;
          }
          return (
            <div
              key={getRowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className="evora-card p-4 space-y-2.5"
            >
              {columns.map((col) => (
                <div key={col.key} className="flex items-start justify-between gap-3 text-[13px]">
                  <span className="text-[12px] font-medium text-[#6B7280] shrink-0">
                    {col.header}
                  </span>
                  <div className="text-right min-w-0">{col.render(row)}</div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
