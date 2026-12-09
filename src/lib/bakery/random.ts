export const between = (min: number, max: number): number => min + Math.random() * (max - min)

export const pick = <T>(options: readonly T[]): T => options[Math.floor(Math.random() * options.length)]

export const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value))
