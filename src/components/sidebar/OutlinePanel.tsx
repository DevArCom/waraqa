import clsx from 'clsx'
import { ChevronDown, ChevronRight, ListTree } from 'lucide-react'
import { useMemo, useState } from 'react'
import { flattenOutline } from '../../core/documents/outline'
import type { OutlineItem, PdfDocument } from '../../core/documents/types'
import { useLocale } from '../../i18n/locale-context'
import { useViewer } from '../../state/viewer-context'

interface OutlinePanelProps {
  document: PdfDocument
  currentPage: number
}

export function OutlinePanel({ document, currentPage }: OutlinePanelProps) {
  const { t } = useLocale()
  const { actions } = useViewer()

  // The entry for the current reading position: the last one, in reading
  // order, that starts at or before the current page.
  const currentId = useMemo(() => {
    let id: string | null = null
    for (const item of flattenOutline(document.outline)) {
      if (item.page !== null && item.page <= currentPage) id = item.id
    }
    return id
  }, [document.outline, currentPage])

  if (document.outline.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-sm leading-relaxed text-ink-muted">
        <ListTree aria-hidden className="size-6 opacity-60" />
        <p>{t('noContents')}</p>
      </div>
    )
  }

  return (
    <nav aria-label={t('contents')} className="px-2 pb-6">
      <OutlineList
        items={document.outline}
        depth={0}
        currentId={currentId}
        onSelect={(page) => actions.goToPage(document.id, page)}
      />
    </nav>
  )
}

interface OutlineListProps {
  items: OutlineItem[]
  depth: number
  currentId: string | null
  onSelect: (page: number) => void
}

function OutlineList({ items, ...rest }: OutlineListProps) {
  return (
    <ul className="flex flex-col gap-px">
      {items.map((item) => (
        <OutlineNode key={item.id} item={item} {...rest} />
      ))}
    </ul>
  )
}

function OutlineNode({ item, depth, currentId, onSelect }: { item: OutlineItem } & Omit<OutlineListProps, 'items'>) {
  const { t, formatNumber } = useLocale()
  const [expanded, setExpanded] = useState(true)
  const children = item.children ?? []
  const current = item.id === currentId

  return (
    <li>
      <div
        className={clsx(
          'flex items-center gap-0.5 rounded-md pe-2 transition-colors',
          current ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-desk',
        )}
        style={{ paddingInlineStart: depth * 14 }}
      >
        {children.length > 0 ? (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={t(expanded ? 'collapseSection' : 'expandSection', { title: item.title })}
            onClick={() => setExpanded((value) => !value)}
            className="grid size-6 shrink-0 place-items-center rounded text-ink-muted hover:text-ink"
          >
            {expanded ? (
              <ChevronDown aria-hidden className="size-4" />
            ) : (
              <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
            )}
          </button>
        ) : (
          <span aria-hidden className="size-6 shrink-0" />
        )}
        <button
          type="button"
          disabled={item.page === null}
          onClick={() => item.page !== null && onSelect(item.page)}
          aria-current={current ? 'location' : undefined}
          className="flex min-w-0 flex-1 items-baseline gap-3 py-1.5 text-start text-[13px] leading-snug disabled:cursor-default disabled:opacity-60"
        >
          <span dir="auto" className={clsx('flex-1', current && 'font-medium')}>
            {item.title}
          </span>
          {item.page !== null && (
            <span className="text-xs tabular-nums text-ink-muted">{formatNumber(item.page)}</span>
          )}
        </button>
      </div>
      {children.length > 0 && expanded && (
        <OutlineList items={children} depth={depth + 1} currentId={currentId} onSelect={onSelect} />
      )}
    </li>
  )
}
