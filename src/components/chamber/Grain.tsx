import { useState } from 'react'
import { mulberry32 } from './rng'

/** A small tile of black and white specks. CSS jumps it around in steps to fake film grain. */
function grainTile(): string {
  const size = 160
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  if (!ctx) return ''
  const img = ctx.createImageData(size, size)
  const rnd = mulberry32(2024)
  for (let i = 0; i < size * size; i++) {
    const v = rnd() < 0.5 ? 0 : 255
    img.data[i * 4] = v
    img.data[i * 4 + 1] = v
    img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = rnd() * 70
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}

export default function Grain() {
  const [url] = useState(grainTile)
  return <div className="grain" style={{ backgroundImage: `url(${url})` }} aria-hidden="true" />
}
