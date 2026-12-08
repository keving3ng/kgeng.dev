import { Link } from 'react-router-dom'
import PostList from '../PostList'
import { paths } from '../../config/paths'
import { usePosts } from '../../hooks/usePosts'

const POSTS_SHOWN = 6

export default function WritingSection() {
  const { posts, loading, error } = usePosts()
  const mine = posts.filter(({ source }) => source !== 'bullpen')

  return (
    <>
      <PostList posts={mine.slice(0, POSTS_SHOWN)} loading={loading} error={error} />
      {mine.length > POSTS_SHOWN && <p><Link to={paths.writing} className="text-link">every post</Link></p>}
      <p>
        i also keep <Link to={paths.recipes} className="text-link">recipes</Link> and{' '}
        <Link to={paths.picks} className="text-link">a list of things i like</Link>.
      </p>
    </>
  )
}
