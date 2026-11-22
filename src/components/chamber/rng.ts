/** Small seeded generator so every render of the chamber is identical. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Tileable fractal value noise, values 0..1, size x size. */
export function tileNoise(size: number, seed: number, baseCells = 4, octaves = 5, gain = 0.55): Float32Array {
  const out = new Float32Array(size * size)
  let amp = 1
  let total = 0
  for (let o = 0; o < octaves; o++) {
    const cells = baseCells << o
    const rnd = mulberry32(seed + o * 977)
    const grid = new Float32Array(cells * cells)
    for (let i = 0; i < grid.length; i++) grid[i] = rnd()
    const step = cells / size
    for (let y = 0; y < size; y++) {
      const fy = y * step
      const y0 = Math.floor(fy)
      const ty = fy - y0
      const sy = ty * ty * (3 - 2 * ty)
      const y1 = (y0 + 1) % cells
      for (let x = 0; x < size; x++) {
        const fx = x * step
        const x0 = Math.floor(fx)
        const tx = fx - x0
        const sx = tx * tx * (3 - 2 * tx)
        const x1 = (x0 + 1) % cells
        const a = grid[y0 * cells + x0] + (grid[y0 * cells + x1] - grid[y0 * cells + x0]) * sx
        const b = grid[y1 * cells + x0] + (grid[y1 * cells + x1] - grid[y1 * cells + x0]) * sx
        out[y * size + x] += (a + (b - a) * sy) * amp
      }
    }
    total += amp
    amp *= gain
  }
  for (let i = 0; i < out.length; i++) out[i] /= total
  return out
}

/** Tileable carved-stone texture: grain, pitting and dark veins. */
export function makeStoneTile(size = 256, seed = 7): HTMLCanvasElement {
  const n = tileNoise(size, seed, 4, 6, 0.56)
  const v = tileNoise(size, seed + 99, 6, 3, 0.5)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const img = ctx.createImageData(size, size)
  const rnd = mulberry32(seed + 5)
  for (let i = 0; i < n.length; i++) {
    const vein = 1 - Math.abs(v[i] * 2 - 1)
    const crack = smoothstep(0.9, 0.99, vein)
    const lum = 52 + n[i] * 120 - crack * 46 + (rnd() - 0.5) * 22
    img.data[i * 4] = lum * 1.04
    img.data[i * 4 + 1] = lum * 0.97
    img.data[i * 4 + 2] = lum * 0.92
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}
