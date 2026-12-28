export interface NotionParent {
  type?: string
  database_id?: string
  page_id?: string
  block_id?: string
}

const bareId = (value: string): string => value.replace(/-/g, '').toLowerCase()

export const isInDatabase = (page: { parent?: NotionParent }, databaseId: string): boolean =>
  bareId(page.parent?.database_id ?? '') === bareId(databaseId)
