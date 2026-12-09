import type { WorldData } from './mount'

/** Short lowercase date ("dec 9") of day `d` counted from `first` (YYYY-MM-DD). */
export function dayLabel(first: string, d: number): string
/** "N changes shipped". */
export function countLabel(n: number): string
/** The header text the engine shows when it opens: the last day and its count. */
export function openingHeadline(data: WorldData): { date: string; count: string }
