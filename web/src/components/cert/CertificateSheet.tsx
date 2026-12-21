import { useTranslation } from 'react-i18next'
import { QrCode } from '../learn/QrCode'

export interface CertificateData {
  code: string
  valid: boolean
  fullName: string
  courseTitle: string
  courseSlug: string | null
  teacherName: string | null
  labsCount: number
  avgScore: number | null
  issuedAt: string
}

/** Matn uzunligiga qarab shrift o'lchami (cqw: varaq kengligining foizi), uzun ism va nom ham sig'ishi uchun */
const nameSize = (n: number) => (n > 44 ? 'text-[2.9cqw]' : n > 28 ? 'text-[3.7cqw]' : 'text-[4.7cqw]')
const courseSize = (n: number) => (n > 110 ? 'text-[1.7cqw]' : n > 60 ? 'text-[2.15cqw]' : 'text-[2.8cqw]')

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[0.95cqw] font-bold tracking-[0.16em] text-[#8a7fa6] uppercase">{label}</p>
      <p className="mt-[0.35cqw] text-[1.45cqw] leading-snug font-bold text-[#241a3a]">{value}</p>
    </div>
  )
}

/**
 * Sertifikat varag'i: A4 albom nisbati (297×210). O'lchamlar cqw birligida, shuning uchun ekranda ham,
 * chop etishda ham bir xil ko'rinadi. Ranglar qat'iy (qorong'i rejimda ham oq qog'oz).
 */
export function CertificateSheet({ cert, verifyUrl, dateText }: { cert: CertificateData; verifyUrl: string; dateText: string }) {
  const { t } = useTranslation()
  const result =
    cert.avgScore != null ? t('cert.resultValue', { count: cert.labsCount, score: cert.avgScore }) : t('cert.resultNoScore', { count: cert.labsCount })
  return (
    <div className="cert-sheet @container relative aspect-[297/210] w-full overflow-hidden rounded-xl bg-[#fffdf9] text-[#241a3a] shadow-pop">
      {/* Fon bezagi */}
      <div className="pointer-events-none absolute -top-[14cqw] -right-[10cqw] size-[38cqw] rounded-full bg-[#e9defc]" />
      <div className="pointer-events-none absolute -bottom-[18cqw] -left-[12cqw] size-[40cqw] rounded-full bg-[#fbeccb]" />
      <div className="pointer-events-none absolute inset-0 bg-[#fffdf9]/55" />
      {/* Ramka */}
      <div className="pointer-events-none absolute inset-[2.2cqw] rounded-[1.4cqw] border-[0.4cqw] border-[#5a2fb0]" />
      <div className="pointer-events-none absolute inset-[3.1cqw] rounded-[0.9cqw] border-[0.12cqw] border-[#d9a441]" />

      <div className="absolute inset-[5.4cqw] flex flex-col">
        <div className="flex items-center justify-between gap-[2cqw]">
          <div className="flex items-center gap-[1cqw]">
            <img src="/brand/zinnuraxon-emblem.svg" alt="" className="size-[6.2cqw]" />
            <div className="leading-none">
              <p className="font-brand text-[2.5cqw] font-bold tracking-tight">{t('brand.short')}</p>
              <p className="font-brand-sub mt-[0.5cqw] text-[1.05cqw] font-medium tracking-[0.24em] text-[#6b5f86] uppercase">{t('brand.suffix')}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[0.95cqw] font-bold tracking-[0.16em] text-[#8a7fa6] uppercase">{t('cert.code')}</p>
            <p className="mt-[0.3cqw] font-mono text-[1.5cqw] font-bold tracking-wider text-[#4a2692]">{cert.code}</p>
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="font-brand text-[5.2cqw] leading-none font-bold tracking-[0.14em] text-[#4a2692] uppercase">{t('cert.docTitle')}</p>
          <div className="mt-[1.3cqw] flex items-center gap-[1cqw]">
            <span className="h-[0.14cqw] w-[9cqw] bg-[#d9a441]" />
            <span className="size-[0.8cqw] rotate-45 bg-[#d9a441]" />
            <span className="h-[0.14cqw] w-[9cqw] bg-[#d9a441]" />
          </div>
          <p className="mt-[1.8cqw] text-[1.55cqw] text-[#5d5378]">{t('cert.confirms')}</p>
          <p className={`font-brand mt-[1cqw] max-w-[78cqw] leading-tight font-bold break-words text-[#241a3a] ${nameSize(cert.fullName.length)}`}>{cert.fullName}</p>
          <p className="mt-[1.3cqw] text-[1.55cqw] text-[#5d5378]">{t('cert.completed')}</p>
          <p className={`mt-[0.9cqw] line-clamp-3 max-w-[74cqw] leading-snug font-extrabold text-[#5a2fb0] ${courseSize(cert.courseTitle.length)}`}>{cert.courseTitle}</p>
        </div>

        <div className="flex items-end justify-between gap-[2.5cqw]">
          <div className="grid flex-1 grid-cols-3 gap-[2cqw] border-t-[0.12cqw] border-[#e3d9f5] pt-[1.3cqw] text-left">
            <Meta label={t('cert.date')} value={dateText} />
            <Meta label={t('cert.result')} value={result} />
            <Meta label={cert.teacherName ? t('cert.teacher') : t('cert.issuer')} value={cert.teacherName ?? t('cert.issuerRole')} />
          </div>
          <div className="flex shrink-0 flex-col items-center">
            <QrCode value={verifyUrl} label={t('cert.qrAlt')} className="size-[12.5cqw] !rounded-[0.8cqw] !p-[0.5cqw] ring-[0.12cqw] ring-[#e3d9f5]" />
            <p className="mt-[0.6cqw] max-w-[16cqw] text-center text-[0.85cqw] leading-tight text-[#8a7fa6]">{t('cert.scan')}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
