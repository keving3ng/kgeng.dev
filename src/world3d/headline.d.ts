import type { WorldData } from './mount'

export function dayLabel(first: string, d: number): string
export function countLabel(n: number): string
export function openingHeadline(data: WorldData): { date: string; count: string }
