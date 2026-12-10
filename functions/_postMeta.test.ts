import { describe, expect, it } from 'vitest'
import { postMetaTags, postTabTitle } from './_postMeta'

describe('post meta', () => {
  it('names the tab after the post, lowercase', () => {
    expect(postTabTitle('  Building This ')).toBe('building this · kevin geng')
  })

  it('escapes the title and url so a post cannot break out of the tag', () => {
    const tags = postMetaTags('Tea "&" <b>', 'https://kgeng.dev/post/a')
    expect(tags).toContain('property="og:title" content="tea &quot;&amp;&quot; &lt;b&gt;"')
    expect(tags).toContain('property="og:url" content="https://kgeng.dev/post/a"')
  })
})
