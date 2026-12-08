/** True when this browser can run the 3D world: WebGL 2 and native stream decompression. */
export function canRunWorld(): boolean {
  if (typeof DecompressionStream === 'undefined') return false
  try {
    return document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    return false
  }
}
