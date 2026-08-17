// minimal JSX test
import * as React from 'react'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
type Projection = ReturnType<typeof geoNaturalEarth1>
type PathFn = ReturnType<typeof geoPath>

export function Test() {
  const [proj, setProj] = React.useState<Projection | null>(null)
  const [gp, setGp] = React.useState<PathFn | null>(null)
  React.useEffect(() => {
    const p = geoNaturalEarth1().scale(100).translate([100, 100])
    setProj(p)
    setGp(geoPath(p))
  }, [])
  if (!proj || !gp) return <div>loading</div>
  return <svg width="200" height="200"><circle cx="100" cy="100" r="50" /></svg>
}
