import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import NotionRenderer from '../components/NotionRenderer'
import PageHeader from '../components/PageHeader'
import { paths } from '../config/paths'
import { getRecipe, type RecipeWithContent } from '../services/recipes'

const BACK = { label: 'recipes', to: paths.recipes }

export default function RecipeDetail() {
  const { id } = useParams<{ id: string }>()
  const [recipe, setRecipe] = useState<RecipeWithContent | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    setRecipe(null)
    setError(null)
    getRecipe(id)
      .then(setRecipe)
      .catch((err: unknown) => setError(err instanceof Error ? err.message.toLowerCase() : 'unknown error'))
  }, [id])

  if (error) return <PageHeader title="that recipe didn’t load" back={BACK}>{error}</PageHeader>
  if (!recipe) return <PageHeader title="loading…" back={BACK} />

  return (
    <article>
      <PageHeader title={recipe.name.toLowerCase()} back={BACK}>
        {recipe.notes && <p>{recipe.notes}</p>}
        <p className="flex flex-wrap gap-x-5 text-base">
          {recipe.url && <a href={recipe.url} className="text-link">original recipe</a>}
          {recipe.tags.map((tag) => <span key={tag}>#{tag.toLowerCase()}</span>)}
        </p>
      </PageHeader>
      <div className="max-w-prose text-lg">
        {recipe.blocks.length > 0 ? <NotionRenderer blocks={recipe.blocks} /> : <p>i haven’t written this one up yet.</p>}
      </div>
    </article>
  )
}
