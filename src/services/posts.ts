import type { CmsPostSummary, Post, PostWithContent, SyncPostsResult } from '../types/post'
import { apiFetch, apiJson } from './api'

export function getPosts(): Promise<Post[]> {
  return apiJson('/posts', 'Failed to fetch posts')
}

export async function getPost(slug: string): Promise<PostWithContent> {
  const response = await fetch(`/api/posts/${slug}`)
  if (!response.ok) {
    throw new Error(response.status === 404 ? 'Post not found' : 'Failed to fetch post')
  }
  return response.json()
}

export function getCmsPosts(token: string): Promise<CmsPostSummary[]> {
  return apiJson('/cms/posts', 'failed to fetch cms posts', { token })
}

export function syncPostsFromNotion(token: string, notionPageId?: string): Promise<SyncPostsResult> {
  return apiJson('/cms/posts/sync', 'failed to sync posts from notion', {
    method: 'POST',
    token,
    json: notionPageId ? { notionPageId } : {},
  })
}

export async function deleteCmsPost(token: string, id: string): Promise<void> {
  await apiFetch(`/cms/posts?id=${encodeURIComponent(id)}`, 'failed to delete post', {
    method: 'DELETE',
    token,
  })
}
