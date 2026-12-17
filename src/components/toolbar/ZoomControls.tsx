import { ZoomIn, ZoomOut } from 'lucide-react'
import { useLocale } from '../../i18n/locale-context'
import { useViewer } from '../../state/viewer-context'
import { MAX_ZOOM, MIN_ZOOM } from '../../state/viewer-state'
import { IconButton } from '../ui/IconButton'

export function ZoomControls({ documentId, zoom }: { documentId: string; zoom: number }) {
  const { actions } = useViewer()
  const { t, formatNumber } = useLocale()
  const percent = formatNumber(zoom, { style: 'percent' })

  return (
    <div className="hidden items-center sm:flex">
      <IconButton
        label={t('zoomOut')}
        onClick={() => actions.zoomOut(documentId)}
        disabled={zoom <= MIN_ZOOM}
      >
        <ZoomOut aria-hidden />
      </IconButton>
      <button
        type="button"
        onClick={() => actions.setZoom(documentId, 1)}
        title={t('resetZoom')}
        aria-label={`${percent}. ${t('resetZoom')}`}
        className="h-8 min-w-14 rounded-md px-1 text-[13px] tabular-nums text-ink transition-colors hover:bg-desk"
      >
        {percent}
      </button>
      <IconButton
        label={t('zoomIn')}
        onClick={() => actions.zoomIn(documentId)}
        disabled={zoom >= MAX_ZOOM}
      >
        <ZoomIn aria-hidden />
      </IconButton>
    </div>
  )
}
