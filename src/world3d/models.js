// Decodes the packed KayKit Medieval Hexagon models (CC0, Kay Lousberg) into three.js geometries sharing one atlas.
import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';

export function decodeModels(index, bytes) {
  const out = {};
  const s = 1 / index.scale;
  const view = (o, T, n) => new T(bytes.buffer, bytes.byteOffset + o, n);
  const build = p => {
    const i16 = view(p.pos, Int16Array, p.nv * 3), n8 = view(p.nor, Int8Array, p.nv * 4), u16 = view(p.uv, Uint16Array, p.nv * 2);
    const pos = new Float32Array(p.nv * 3), nor = new Float32Array(p.nv * 3), uv = new Float32Array(p.nv * 2);
    for (let i = 0; i < p.nv; i++) {
      for (let c = 0; c < 3; c++) { pos[i * 3 + c] = i16[i * 3 + c] * s; nor[i * 3 + c] = n8[i * 4 + c] / 127; }
      uv[i * 2] = u16[i * 2] / 65535; uv[i * 2 + 1] = u16[i * 2 + 1] / 65535;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(new BufferAttribute(new Uint16Array(view(p.idx, Uint16Array, p.ni)), 1));
    return g;
  };
  for (const [name, entry] of Object.entries(index.models)) {
    out[name] = entry.parts.map(p => ({ kind: p.kind, part: p.part, pivot: p.pivot, geometry: build(p), lodGeometry: p.lod ? build(p.lod) : null, min: p.min, max: p.max }));
  }
  return out;
}

export async function inflate(bytes) { // models are stored deflated; the browser inflates them natively
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function loadAtlas(blob) {
  const bitmap = await createImageBitmap(blob);
  const tex = new CanvasTexture(bitmap);
  tex.colorSpace = SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = false; tex.minFilter = LinearFilter; tex.magFilter = LinearFilter; tex.needsUpdate = true;
  return tex;
}

async function fetchOk(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`could not load ${url}`);
  return response;
}

// Fetches the packed models, their index and the shared atlas, and decodes them.
export async function loadModels(urls) {
  const [index, packed, atlasBlob] = await Promise.all([
    fetchOk(urls.index).then(r => r.json()),
    fetchOk(urls.models).then(r => r.arrayBuffer()),
    fetchOk(urls.atlas).then(r => r.blob()),
  ]);
  const models = decodeModels(index, await inflate(new Uint8Array(packed)));
  return { models, atlas: await loadAtlas(atlasBlob) };
}
