import type { PublicWorld } from '../lib/outputWorld/publicWorld'
import { apiJson } from './api'

export async function getOutputWorld(): Promise<PublicWorld | null> {
  const { world } = await apiJson<{ world: PublicWorld | null }>('/output-world', 'Failed to fetch the world')
  return world
}
