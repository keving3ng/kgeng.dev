export function marksFor(
  ships: { i: number; day: number }[],
  perDay: number[],
  isPlain: (i: number) => boolean,
): Map<number, { model: string; text: string }>
