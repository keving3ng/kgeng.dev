import type { TileDetail } from '../lib/outputWorld/details'
import type { PublicWorld } from '../lib/outputWorld/publicWorld'
import { apiJson } from './api'

export async function getOutputWorld(): Promise<PublicWorld | null> {
  const { world } = await apiJson<{ world: PublicWorld | null }>('/output-world', 'Failed to fetch the world')
  return world
}

export async function getWorldTileDetail(token: string, tileId: number): Promise<TileDetail | null> {
  const { detail } = await apiJson<{ detail: TileDetail | null }>(`/cms/output-world/tiles/${tileId}`, 'failed to load what shipped', { token })
  return detail
}
