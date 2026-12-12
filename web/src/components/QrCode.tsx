import { useMemo } from 'react'
import qrcode from 'qrcode-generator'

/** Havolaning QR kodi (SVG, tashqi xizmatsiz) */
export function QrCode({ value, label, className = 'size-40' }: { value: string; label: string; className?: string }) {
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(value)
    qr.make()
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true })
  }, [value])
  return (
    <div
      role="img"
      aria-label={label}
      className={`rounded-xl bg-white p-1.5 [&>svg]:size-full ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
