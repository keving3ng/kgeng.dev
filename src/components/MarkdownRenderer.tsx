import { useMemo } from 'react'
import { renderSafeMarkdown } from '../lib/markdown'

/** Styles for sanitized markdown HTML, matching NotionRenderer's typography. */
const MARKDOWN_CLASSES = [
  'text-content-secondary leading-relaxed',
  '[&_p]:mb-4',
  '[&_h1]:text-2xl [&_h1]:font-semibold [&_h1]:mb-4 [&_h1]:mt-8 [&_h1]:text-content',
  '[&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-content',
  '[&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-content',
  '[&_ul]:mb-4 [&_ul]:ml-4 [&_ul]:list-disc [&_ol]:mb-4 [&_ol]:ml-4 [&_ol]:list-decimal [&_li]:mb-1',
  '[&_a]:underline [&_a]:text-content hover:[&_a]:text-content-secondary',
  '[&_code]:bg-surface-secondary [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm',
  '[&_pre]:bg-surface-secondary [&_pre]:p-4 [&_pre]:rounded [&_pre]:mb-4 [&_pre]:overflow-x-auto [&_pre_code]:p-0',
  '[&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:mb-4 [&_blockquote]:italic',
  '[&_hr]:my-8 [&_hr]:border-border',
  '[&_table]:mb-4 [&_th]:text-left [&_th]:pr-4 [&_td]:pr-4',
].join(' ')

interface MarkdownRendererProps {
  markdown: string
}

/** Renders model-written markdown; HTML is sanitized by renderSafeMarkdown before insertion. */
export default function MarkdownRenderer({ markdown }: MarkdownRendererProps) {
  const html = useMemo(() => renderSafeMarkdown(markdown), [markdown])
  return <div className={MARKDOWN_CLASSES} dangerouslySetInnerHTML={{ __html: html }} />
}
