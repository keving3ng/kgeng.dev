import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { paths, recipePath } from '../config/paths'
import { useRecipes } from '../hooks/useRecipes'
import type { Recipe } from '../services/recipes'

const ALL_TAGS = 'all'

function matches(recipe: Recipe, tag: string, query: string): boolean {
  const hasTag = tag === ALL_TAGS || recipe.tags.some((t) => t.toLowerCase() === tag)
  const text = `${recipe.name} ${recipe.notes ?? ''} ${recipe.tags.join(' ')}`.toLowerCase()
  return hasTag && text.includes(query.trim().toLowerCase())
}

function RecipeName({ recipe }: { recipe: Recipe }) {
  const name = recipe.name.toLowerCase()
  if (recipe.hasContent !== false) return <Link to={recipePath(recipe.id)} className="text-link">{name}</Link>
  if (recipe.url) return <a href={recipe.url} className="text-link">{name}</a>
  return <b>{name}</b>
}

export default function Recipes() {
  const { recipes, loading, error } = useRecipes()
  const [activeTag, setActiveTag] = useState(ALL_TAGS)
  const [query, setQuery] = useState('')

  const tags = useMemo(
    () => [ALL_TAGS, ...Array.from(new Set(recipes.flatMap((r) => r.tags.map((t) => t.toLowerCase())))).sort()],
    [recipes],
  )
  const shown = useMemo(
    () => recipes.filter((r) => matches(r, activeTag, query)).sort((a, b) => a.name.localeCompare(b.name)),
    [recipes, activeTag, query],
  )

  return (
    <div className="text-lg">
      <PageHeader title="recipes" back={{ label: 'things i like', to: paths.picks }} />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="search recipes"
        aria-label="search recipes"
        className="mb-4 min-h-[48px] w-full max-w-sm rounded-full bg-surface-secondary px-5 text-content placeholder:text-content-muted"
      />
      <div role="group" aria-label="filter recipes by tag" className="mb-8 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            aria-pressed={activeTag === tag}
            onClick={() => setActiveTag(tag)}
            className="min-h-[44px] rounded-full bg-surface-secondary px-4 text-base font-semibold aria-pressed:bg-accent aria-pressed:text-on-accent"
          >
            {tag}
          </button>
        ))}
      </div>
      {loading && <p>loading recipes…</p>}
      {error && <p className="text-error">{error.toLowerCase()}</p>}
      {!loading && !error && shown.length === 0 && <p>no matches.</p>}
      <ul className="grid gap-x-10 gap-y-4 md:grid-cols-2">
        {shown.map((recipe) => (
          <li key={recipe.id}>
            <RecipeName recipe={recipe} />
            {recipe.hasContent === null && (
              <span className="text-base text-content-muted"> (couldn’t check if it’s written up)</span>
            )}
            {recipe.notes && <><br />{recipe.notes}</>}
          </li>
        ))}
      </ul>
    </div>
  )
}
