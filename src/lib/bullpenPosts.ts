import type { Post } from '../types/post'

function dateValue(post: Post): number {
  const ts = post.date ? Date.parse(post.date) : Number.NaN
  return Number.isNaN(ts) ? Number.NEGATIVE_INFINITY : ts
}

/** Leon's (source `bullpen`) posts, newest first. */
export function selectBullpenPosts(posts: Post[]): Post[] {
  return posts.filter((post) => post.source === 'bullpen').sort((a, b) => dateValue(b) - dateValue(a))
}
