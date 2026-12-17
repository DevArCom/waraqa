import type { OutlineItem } from './types'

/** Flatten an outline in reading order, keeping each entry's depth. */
export function flattenOutline(
  items: OutlineItem[],
  depth = 0,
): Array<OutlineItem & { depth: number }> {
  return items.flatMap((item) => [
    { ...item, depth },
    ...flattenOutline(item.children ?? [], depth + 1),
  ])
}
