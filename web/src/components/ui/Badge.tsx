import type { ReactNode } from 'react';

type Tone = 'neutral' | 'success' | 'danger' | 'info';

const tones: Record<Tone, string> = {
  neutral: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  success: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  danger: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  info: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

// Maps the backend's free-form status/result strings onto a Badge tone.
export function toneForStatus(status: string): Tone {
  switch (status) {
    case 'active':
    case 'success':
      return 'success';
    case 'disabled':
    case 'failed':
      return 'danger';
    default:
      return 'neutral';
  }
}
