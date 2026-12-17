type FormatNumber = (value: number, options?: Intl.NumberFormatOptions) => string

export function formatBytes(bytes: number, formatNumber: FormatNumber): string {
  if (bytes >= 1_000_000) {
    return formatNumber(bytes / 1_000_000, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 })
  }
  if (bytes >= 1_000) {
    return formatNumber(bytes / 1_000, { style: 'unit', unit: 'kilobyte', maximumFractionDigits: 0 })
  }
  return formatNumber(bytes, { style: 'unit', unit: 'byte' })
}

/** Accept Arabic-Indic digits typed on an Arabic keyboard as well as Western ones. */
export function toWesternDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
}

export const isApplePlatform =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)
