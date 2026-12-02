import DOMPurify from 'dompurify'
import { Marked } from 'marked'

/**
 * Markdown → sanitized HTML for bullpen (Leon) posts. Their bodies are model-written, so every
 * render goes through DOMPurify: no scripts, event handlers, embeds, forms, inline styles or
 * images (no third-party tracking pixels), and only http(s)/mailto/relative link targets.
 */

const markdownParser = new Marked({ gfm: true, breaks: false })

const FORBIDDEN_TAGS = ['style', 'script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'img', 'picture', 'video', 'audio', 'source', 'svg', 'math']
const FORBIDDEN_ATTRS = ['style', 'srcset']
const SAFE_URI = /^(?:https?:|mailto:|#|\/(?!\/))/i
const LINK_REL = 'noopener noreferrer nofollow'

let hooksInstalled = false

function installLinkHook(): void {
  if (hooksInstalled) return
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName !== 'A') return
    const href = node.getAttribute('href') ?? ''
    if (!SAFE_URI.test(href.trim())) {
      node.removeAttribute('href')
      return
    }
    node.setAttribute('rel', LINK_REL)
    node.setAttribute('target', '_blank')
  })
  hooksInstalled = true
}

export function renderSafeMarkdown(markdown: string): string {
  installLinkHook()
  const unsafeHtml = markdownParser.parse(markdown, { async: false })
  return DOMPurify.sanitize(unsafeHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: FORBIDDEN_TAGS,
    FORBID_ATTR: FORBIDDEN_ATTRS,
    ADD_ATTR: ['target'],
  })
}
