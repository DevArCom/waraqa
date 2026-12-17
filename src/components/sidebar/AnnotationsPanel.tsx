import { Highlighter, MessageSquareText, StickyNote } from 'lucide-react'
import { useMemo } from 'react'
import type { PdfDocument } from '../../core/documents/types'
import { MARK_PAPER_HEX } from '../../core/edits/colors'
import { pdfPointToView, pdfRectToView, type Matrix } from '../../core/edits/geometry'
import type { Highlight, Note } from '../../core/edits/types'
import { useLocale } from '../../i18n/locale-context'
import { useDocumentEdits, useEdits } from '../../state/edits-context'

/** Highlights and notes of the document, page by page, top to bottom. */
export function AnnotationsPanel({ document }: { document: PdfDocument }) {
  const { t, formatNumber } = useLocale()
  const { actions } = useEdits()
  const { annotations } = useDocumentEdits(document.id)

  const pages = useMemo(() => {
    const items = annotations
      .filter((a): a is Highlight | Note => a.kind !== 'signature')
      .map((annotation) => ({ annotation, top: topOf(annotation, document.pages[annotation.page - 1]?.transform) }))
      .toSorted((a, b) => a.annotation.page - b.annotation.page || a.top - b.top)
    const byPage = new Map<number, Array<Highlight | Note>>()
    for (const { annotation } of items) {
      const list = byPage.get(annotation.page)
      if (list) list.push(annotation)
      else byPage.set(annotation.page, [annotation])
    }
    return [...byPage]
  }, [annotations, document.pages])

  if (document.source.kind !== 'file' || pages.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-sm leading-relaxed text-ink-muted">
        <Highlighter aria-hidden className="size-6 opacity-60" />
        <p>{t(document.source.kind === 'file' ? 'noAnnotations' : 'annotationsNeedFile')}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 px-2 pb-6">
      {pages.map(([page, items]) => (
        <section key={page} aria-labelledby={`notes-page-${page}`}>
          <h3 id={`notes-page-${page}`} className="px-2 pb-1.5 text-xs font-medium text-ink-muted">
            {t('pageNumber', { page: formatNumber(page) })}
          </h3>
          <ul className="flex flex-col gap-1">
            {items.map((annotation) => (
              <li key={annotation.id}>
                <button
                  type="button"
                  onClick={() => actions.focus(document.id, annotation.id)}
                  className="flex w-full flex-col gap-1 rounded-md border-s-[3px] py-1.5 pe-2 ps-2.5 text-start transition-colors hover:bg-desk"
                  style={{ borderColor: MARK_PAPER_HEX[annotation.color] }}
                >
                  {annotation.kind === 'highlight' ? (
                    <>
                      <span dir="auto" className="line-clamp-2 text-[13px] leading-snug text-ink">
                        {annotation.text || t('highlight')}
                      </span>
                      {annotation.note.trim() && (
                        <span className="flex items-start gap-1.5 text-xs leading-snug text-ink-muted">
                          <MessageSquareText aria-hidden className="mt-px size-3.5 shrink-0" />
                          <span dir="auto" className="line-clamp-3">
                            {annotation.note}
                          </span>
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="flex items-start gap-1.5 text-[13px] leading-snug text-ink">
                      <StickyNote aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ink-muted" />
                      <span dir="auto" className={annotation.note.trim() ? 'line-clamp-3' : 'italic text-ink-muted'}>
                        {annotation.note.trim() || t('emptyNote')}
                      </span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** How far down its page an annotation starts, for ordering the list. */
function topOf(annotation: Highlight | Note, transform: Matrix | undefined): number {
  if (!transform) return 0
  if (annotation.kind === 'note') return pdfPointToView(annotation.point, transform, 1).top
  const first = annotation.rects[0]
  return first ? pdfRectToView(first, transform, 1).top : 0
}
