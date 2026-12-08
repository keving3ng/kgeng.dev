import PageHeader from '../components/PageHeader'
import PostList from '../components/PostList'
import { usePosts } from '../hooks/usePosts'

export default function Writing() {
  const { posts, loading, error } = usePosts()

  return (
    <>
      <PageHeader title="writing" />
      <div className="text-lg">
        <PostList posts={posts.filter(({ source }) => source !== 'bullpen')} loading={loading} error={error} />
      </div>
    </>
  )
}
