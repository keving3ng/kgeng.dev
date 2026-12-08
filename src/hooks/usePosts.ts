import { useState, useEffect, useCallback } from 'react'
import type { Post, PostWithContent } from '../types/post'
import { getPosts, getPost } from '../services/posts'
import { DEV_REFRESH_INTERVAL } from '../config/constants'

/** Last list fetched, so going back to a page shows it at once and keeps its scroll position. */
let lastPosts: Post[] | null = null

export function usePosts() {
  const [posts, setPosts] = useState<Post[]>(lastPosts ?? [])
  const [loading, setLoading] = useState(lastPosts === null)
  const [error, setError] = useState<string | null>(null)

  const fetchPosts = useCallback(() => {
    getPosts()
      .then((next) => {
        lastPosts = next
        setPosts(next)
        setError(null)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    fetchPosts()

    // Auto-refresh in development only
    if (import.meta.env.DEV) {
      const interval = setInterval(fetchPosts, DEV_REFRESH_INTERVAL)
      return () => clearInterval(interval)
    }
  }, [fetchPosts])

  return { posts, loading, error }
}

export function usePost(slug: string | null) {
  const [post, setPost] = useState<PostWithContent | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!slug) {
      setPost(null)
      return
    }

    setLoading(true)
    setError(null)

    getPost(slug)
      .then(setPost)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [slug])

  return { post, loading, error }
}
