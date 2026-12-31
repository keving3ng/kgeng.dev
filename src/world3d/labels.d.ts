export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

export interface Label {
  id: number
  w: number
  h: number
  centre: { x: number; y: number }
  land: Box
  small: boolean
  spot?: number
}

export interface LabelScene {
  placed: Box[]
  landmarks: Box[]
  ownerAt: (x: number, y: number) => number | null
  width: number
  height: number
}

export function boxAt(x: number, bottom: number, w: number, h: number): Box
export function touches(a: Box, b: Box): boolean
export function placeLabel(label: Label, scene: LabelScene): { spot: number; box: Box; score: number; x: number; bottom: number } | null
