/** Tiny inline trend line for a measurement series. */
export function Sparkline({ values, better }: { values: number[]; better: 'lower' | 'higher' }) {
  if (values.length < 2) return null
  const w = 120
  const h = 32
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - ((v - min) / span) * (h - 6)])
  const improving = better === 'lower' ? values[values.length - 1] < values[0] : values[values.length - 1] > values[0]
  const last = pts[pts.length - 1]
  return (
    <svg className={`spark ${improving ? 'up' : 'flat'}`} viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="3" />
    </svg>
  )
}
