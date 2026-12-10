const WORDS_PER_MINUTE = 200

/** Every `plain_text` string inside a Notion block tree, in reading order. */
function notionText(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(notionText)
  if (typeof node !== 'object' || node === null) return []
  return Object.entries(node).flatMap(([key, value]) => (key === 'plain_text' && typeof value === 'string' ? [value] : notionText(value)))
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => word !== '').length
}

/** Whole minutes to read a post, at least 1. Uses the Notion blocks, or the markdown when there are none. */
export function readingMinutes(post: { blocks: unknown[]; markdown: string | null }): number {
  const text = post.blocks.length > 0 ? notionText(post.blocks).join(' ') : (post.markdown ?? '')
  return Math.max(1, Math.ceil(countWords(text) / WORDS_PER_MINUTE))
}
