/**
 * Volumetric atmosphere in plain CSS: a few soft light shafts falling from the dark vault
 * and thin ribbons of candle smoke. No particles; everything is a large, blurred gradient
 * that drifts on the compositor.
 */
export default function Haze() {
  return (
    <div className="haze" aria-hidden="true">
      <div className="haze__shaft haze__shaft--a" />
      <div className="haze__shaft haze__shaft--b" />
      <div className="haze__shaft haze__shaft--c" />
      <div className="haze__smoke haze__smoke--a" />
      <div className="haze__smoke haze__smoke--b" />
      <div className="haze__smoke haze__smoke--c" />
    </div>
  )
}
