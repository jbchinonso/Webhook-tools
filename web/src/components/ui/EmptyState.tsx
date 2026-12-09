import type { ReactNode } from 'react';

export function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-gray-300 px-6 py-10 text-center dark:border-gray-700">
      <div className="text-gray-400 dark:text-gray-600">{icon}</div>
      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{title}</p>
      {description && <p className="max-w-sm text-sm text-gray-500 dark:text-gray-500">{description}</p>}
    </div>
  );
}
