export function mightRunWorld(): boolean {
  return typeof DecompressionStream !== 'undefined' && typeof WebGL2RenderingContext !== 'undefined'
}

export function canCreateWebgl2(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    return false
  }
}
