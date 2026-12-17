import React from 'react';
import { cn } from '../../lib/cn';

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
}

export function Table<T>({
  columns,
  data,
  keyExtractor,
  emptyState,
}: {
  columns: TableColumn<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  emptyState?: React.ReactNode;
}) {
  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-surface-border bg-white shadow-card">
      <table className="min-w-full divide-y divide-surface-border text-left text-sm">
        <thead className="bg-surface-muted/90 text-[11px] font-semibold uppercase tracking-wider text-charcoal-700">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={cn('px-4 py-3.5', col.className)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-border bg-white">
          {data.map((row) => (
            <tr key={keyExtractor(row)} className="transition-colors hover:bg-surface-canvas/80">
              {columns.map((col) => (
                <td key={col.key} className={cn('px-4 py-3.5 text-charcoal-700', col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
