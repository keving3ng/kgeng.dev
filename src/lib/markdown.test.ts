// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderSafeMarkdown } from './markdown'

describe('renderSafeMarkdown', () => {
  it('renders basic markdown', () => {
    const html = renderSafeMarkdown('# Title\n\nSome **bold** text and `code`.\n\n- one\n- two')
    expect(html).toContain('<h1>Title</h1>')
    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<code>code</code>')
    expect(html).toContain('<li>one</li>')
  })

  it('strips script tags and inline event handlers', () => {
    const html = renderSafeMarkdown('hi <script>alert(1)</script>\n\n<img src="x" onerror="alert(1)">\n\n<p onclick="alert(1)">p</p>')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('onerror')
    expect(html).not.toContain('onclick')
    expect(html).not.toContain('alert(1)')
  })

  it('drops javascript: and data: link targets', () => {
    const html = renderSafeMarkdown('[x](javascript:alert(1)) [y](data:text/html,<script>alert(1)</script>)')
    expect(html).not.toMatch(/href="\s*javascript:/i)
    expect(html).not.toMatch(/href="\s*data:/i)
  })

  it('removes embeds, forms, styles and images', () => {
    const html = renderSafeMarkdown(
      '<iframe src="https://evil.test"></iframe><form><input></form><style>body{}</style><div style="color:red">s</div>\n\n![pixel](https://tracker.test/p.gif)',
    )
    expect(html).not.toMatch(/<(iframe|form|input|style|img)\b/)
    expect(html).not.toContain('style=')
  })

  it('opens links in a new tab without opener or referrer', () => {
    const html = renderSafeMarkdown('[site](https://example.com)')
    expect(html).toContain('href="https://example.com"')
    expect(html).toContain('rel="noopener noreferrer nofollow"')
    expect(html).toContain('target="_blank"')
  })
})
