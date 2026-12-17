import { useEffect, useState, type RefObject } from 'react'

/**
 * True while the element is inside, or within `margin` of, the scroll area.
 * Pages use it to draw themselves only when the reader is about to see them,
 * and to free their bitmaps once they're far away.
 */
export function useNearViewport(
  target: RefObject<HTMLElement | null>,
  root: RefObject<HTMLElement | null>,
  margin = '150% 0px',
): boolean {
  const [near, setNear] = useState(false)

  useEffect(() => {
    const element = target.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: root.current,
      rootMargin: margin,
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [target, root, margin])

  return near
}
