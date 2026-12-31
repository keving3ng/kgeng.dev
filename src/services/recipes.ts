import type { NotionBlock } from '../types/post'
import { apiJson } from './api'

export interface Recipe {
  id: string
  name: string
  url: string | null
  notes: string | null
  tags: string[]
  hasContent: boolean | null
}

export interface RecipeWithContent extends Omit<Recipe, 'hasContent'> {
  blocks: NotionBlock[]
}

export function getRecipes(): Promise<Recipe[]> {
  return apiJson('/recipes', 'Failed to fetch recipes')
}

export function getRecipe(id: string): Promise<RecipeWithContent> {
  return apiJson(`/recipes/${id}`, 'Failed to fetch recipe')
}
