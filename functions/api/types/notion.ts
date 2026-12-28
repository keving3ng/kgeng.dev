export interface NotionRichText {
  plain_text: string
  href?: string | null
  annotations?: {
    bold?: boolean
    italic?: boolean
    strikethrough?: boolean
    underline?: boolean
    code?: boolean
    color?: string
  }
}

export interface NotionTitleProperty {
  title?: NotionRichText[]
}

export interface NotionRichTextProperty {
  rich_text?: NotionRichText[]
}

export interface NotionMultiSelectProperty {
  multi_select?: Array<{ name: string }>
}

export interface NotionDateProperty {
  date?: { start: string | null }
}

export interface NotionCheckboxProperty {
  checkbox?: boolean
}

export interface NotionUrlProperty {
  url?: string | null
}

export interface NotionPage {
  id: string
  properties: {
    Title?: NotionTitleProperty
    Slug?: NotionRichTextProperty
    Tags?: NotionMultiSelectProperty
    Date?: NotionDateProperty
    Published?: NotionCheckboxProperty
    'Recipe Name'?: NotionTitleProperty
    Link?: NotionUrlProperty
    Notes?: NotionRichTextProperty
  }
}

export interface NotionDatabaseQueryResponse {
  results: NotionPage[]
  has_more: boolean
  next_cursor: string | null
}

export interface NotionBlock {
  id: string
  type: string
  has_children?: boolean
  children?: NotionBlock[]
  [key: string]: unknown
}

export interface NotionBlockChildrenResponse {
  results: NotionBlock[]
  has_more: boolean
  next_cursor: string | null
}

function joinPlainText(spans: NotionRichText[] | undefined): string {
  return spans?.map((span) => span.plain_text).join('') ?? ''
}

export function getTitle(page: NotionPage, property: 'Title' | 'Recipe Name' = 'Title'): string {
  const prop = page.properties[property] as NotionTitleProperty | undefined
  return joinPlainText(prop?.title) || 'Untitled'
}

export function getSlug(page: NotionPage): string {
  return page.properties.Slug?.rich_text?.[0]?.plain_text || page.id
}

export function getTags(page: NotionPage): string[] {
  return page.properties.Tags?.multi_select?.map((tag) => tag.name) || []
}

export function getDate(page: NotionPage): string | null {
  return page.properties.Date?.date?.start || null
}

export function getPublished(page: NotionPage): boolean {
  return Boolean(page.properties.Published?.checkbox)
}

export function getUrl(page: NotionPage): string | null {
  return page.properties.Link?.url || null
}

export function getNotes(page: NotionPage): string | null {
  return joinPlainText(page.properties.Notes?.rich_text) || null
}
