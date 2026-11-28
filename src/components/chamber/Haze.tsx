/**
 * Thin ribbons of candle smoke in plain CSS: large blurred gradients drifting on the
 * compositor. The moonbeam and its haze are drawn by MoonCanvas.
 */
export default function Haze() {
  return (
    <div className="haze" aria-hidden="true">
      <div className="haze__smoke haze__smoke--a" />
      <div className="haze__smoke haze__smoke--b" />
      <div className="haze__smoke haze__smoke--c" />
    </div>
  )
}
