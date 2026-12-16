import React from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-surface-border bg-white px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-forest-50 text-forest-900">
          {icon}
        </div>
      )}
      <h4 className="text-base font-semibold text-charcoal-900">{title}</h4>
      <p className="mt-1 max-w-md text-sm text-charcoal-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
