/**
 * True when this browser has what the 3D world needs: WebGL 2 and native stream decompression.
 * Cheap: it creates no WebGL context, so it does not hold up the page's first paint.
 */
export function mightRunWorld(): boolean {
  return typeof DecompressionStream !== 'undefined' && typeof WebGL2RenderingContext !== 'undefined'
}

/** True when a WebGL 2 context can really be created (a blocked GPU fails here). Slow; ask only when needed. */
export function canCreateWebgl2(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    return false
  }
}
