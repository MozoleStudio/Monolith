import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Joins conditional class names and resolves competing Tailwind utilities so the last value
 * for a property wins (`cn('px-2', 'px-4')` is `px-4`). Classes tailwind-merge does not know,
 * such as the Monolith semantic set (`monolith-shape`, `glass-meniscus`), pass through untouched,
 * which lets a caller override a component default without fighting the cascade.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
