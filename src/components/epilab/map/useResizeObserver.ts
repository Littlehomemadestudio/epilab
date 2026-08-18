'use client'

import * as React from 'react'

/**
 * ResizeObserver hook — kept in a separate file so that importing it
 * doesn't pull in the heavy WorldMap module (which imports d3-geo, topojson, etc.).
 */
export function useResizeObserver<T extends HTMLElement>() {
  const ref = React.useRef<T>(null)
  const [size, setSize] = React.useState<{ width: number; height: number }>({ width: 0, height: 0 })
  React.useEffect(() => {
    if (!ref.current) return
    const el = ref.current
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        setSize({ width: e.contentRect.width, height: e.contentRect.height })
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, size }
}
