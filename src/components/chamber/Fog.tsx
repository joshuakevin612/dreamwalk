import { useMemo } from 'react'
import { smoothstep, tileNoise } from './rng'

/** A seamless 256px cloud tile as a data URL: colour baked in, alpha carries the shape. */
function fogTexture(rgb: [number, number, number], maxAlpha: number, seed: number): string {
  const size = 256
  const n = tileNoise(size, seed, 3, 5, 0.55)
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  if (!ctx) return ''
  const img = ctx.createImageData(size, size)
  for (let i = 0; i < n.length; i++) {
    img.data[i * 4] = rgb[0]
    img.data[i * 4 + 1] = rgb[1]
    img.data[i * 4 + 2] = rgb[2]
    img.data[i * 4 + 3] = smoothstep(0.38, 0.78, n[i]) * maxAlpha * 255
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}

/**
 * Slow drifting mist. Each belt is a wide strip of a seamless texture that slides by exactly
 * two tiles and loops, so it moves on the compositor with no repainting.
 */
export default function Fog({ layer }: { layer: 'back' | 'front' }) {
  const tex = useMemo(
    () => ({
      mist: fogTexture([96, 102, 112], 0.8, 21),
      ash: fogTexture([130, 138, 150], 0.45, 77),
    }),
    [],
  )
  if (layer === 'front') {
    return (
      <div className="fog fog--front" aria-hidden="true">
        <div className="fog__belt fog__belt--a" style={{ backgroundImage: `url(${tex.mist})` }} />
        <div className="fog__belt fog__belt--c" style={{ backgroundImage: `url(${tex.mist})` }} />
      </div>
    )
  }
  return (
    <div className="fog fog--back" aria-hidden="true">
      <div className="fog__band fog__band--high">
        <div className="fog__belt fog__belt--b" style={{ backgroundImage: `url(${tex.ash})` }} />
      </div>
      <div className="fog__band fog__band--low">
        <div className="fog__belt fog__belt--a" style={{ backgroundImage: `url(${tex.mist})` }} />
        <div className="fog__belt fog__belt--c" style={{ backgroundImage: `url(${tex.mist})` }} />
        <div className="fog__belt fog__belt--b" style={{ backgroundImage: `url(${tex.mist})` }} />
      </div>
    </div>
  )
}
