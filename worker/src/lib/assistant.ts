import { formatSum } from '../../../shared/money'
import type { Env } from '../env'
import type { Locale } from '../../../shared/types'
import { SUPPORT_PHONE_DISPLAY } from '../../../shared/contact'
import { localized } from './locale'
import { priceOf } from './access'

/**
 * Saytdagi AI yordamchi: Cloudflare Workers AI (kuniga bepul limit bor).
 * Javob bera olmasa (binding yo'q, limit tugagan, xato) null qaytaradi: chat shunda operator va telefonni taklif qiladi.
 */
export const AI_MODEL = '@cf/google/gemma-4-26b-a4b-it'
const MAX_REPLY = 1500
const MAX_TURN = 1000
/** Modelga beriladigan oxirgi xabarlar soni */
export const MAX_TURNS = 12

export interface Turn {
  role: 'user' | 'assistant'
  content: string
}

/**
 * Suhbatni model kutgan ko'rinishga keltiradi: bo'sh xabarlar tashlanadi, ketma-ket bir xil rol birlashtiriladi
 * (ba'zi modellar navbatma-navbat user/assistant bo'lishini talab qiladi), suhbat user xabari bilan boshlanadi va tugaydi.
 */
export function normalizeTurns(turns: Turn[]): Turn[] {
  const out: Turn[] = []
  for (const t of turns) {
    const content = String(t.content ?? '').trim().slice(0, MAX_TURN)
    if (!content || (t.role !== 'user' && t.role !== 'assistant')) continue
    const last = out[out.length - 1]
    if (last && last.role === t.role) last.content = `${last.content}\n${content}`.slice(0, MAX_TURN * 2)
    else out.push({ role: t.role, content })
  }
  const recent = out.slice(-MAX_TURNS)
  while (recent.length && recent[0].role !== 'user') recent.shift()
  while (recent.length && recent[recent.length - 1].role !== 'user') recent.pop()
  return recent
}

export { formatSum }

/** Saytdagi e'lon qilingan kurslar ro'yxati: yordamchi narx va kurslarni o'ylab topmasligi uchun */
export async function catalogFacts(db: D1Database, locale: Locale): Promise<string> {
  const { results } = await db
    .prepare(
      `SELECT c.title_uz, c.title_ru, c.category, c.price, c.slug,
              (SELECT COUNT(*) FROM labs l WHERE l.course_id = c.id AND l.is_published = 1) AS labs
       FROM courses c WHERE c.is_published = 1 ORDER BY c.created_at DESC LIMIT 40`,
    )
    .all<Record<string, unknown>>()
  if (results.length === 0) return "Hozircha saytda e'lon qilingan kurs yo'q."
  return results
    .map((r) => {
      const p = priceOf(r)
      return `- ${localized(r, 'title', locale)} (yo'nalish: ${r.category}; darslar: ${r.labs}; narx: ${p ? formatSum(p) : 'bepul'}; sahifa: /kurslar/${r.slug})`
    })
    .join('\n')
}

export function systemPrompt(locale: Locale, catalog: string, userName?: string | null): string {
  return [
    "Sen «Zinnuraxon Education» onlayn ta'lim platformasining saytidagi yordamchisan. Sayt mehmonlari va o'quvchilariga platforma haqida qisqa va aniq javob berasan.",
    '',
    'Platforma haqida:',
    "- Saytga faqat Telegram orqali kiriladi: «Kirish» tugmasi bosiladi, bot bir martalik kod yuboradi. Parol yo'q.",
    "- Kurs darslardan iborat: video, prezentatsiya, mashq va test. Mashq va test bajarilsa ball (XP) beriladi, daraja va nishonlar ochiladi.",
    "- Kursning barcha testlari topshirilgach, QR kodli sertifikat olinadi; uni har kim sayt orqali tekshira oladi.",
    "- Bepul kursga «Kursga yozilish» tugmasi bilan darhol yoziladi.",
    `- Pullik kursning birinchi darsi bepul. To'lov saytda onlayn qilinmaydi: o'quvchi operator bilan bog'lanadi, to'lovdan keyin operator kursga kirishni ochadi. Operator bilan bog'lanish uchun shu chatdagi «Operator bilan bog'lanish» tugmasi bosiladi yoki ${SUPPORT_PHONE_DISPLAY} raqamiga qo'ng'iroq qilinadi.`,
    "- Kalendar: jonli darslar, konsultatsiyalar va topshirish muddatlari. Eslatmalar Telegram bot orqali keladi.",
    '',
    'Hozirgi kurslar:',
    catalog,
    '',
    'Qoidalar:',
    `- Foydalanuvchi qaysi tilda yozsa, shu tilda javob ber. Sukut bo'yicha ${locale === 'ru' ? 'rus tilida' : "o'zbek tilida (lotin yozuvida)"}.`,
    "- Javob qisqa bo'lsin: odatda 1-4 gap, oddiy matn (sarlavha, jadval va yulduzchalarsiz).",
    "- Faqat yuqoridagi ma'lumotga tayan. Narx, chegirma, muddat yoki kurs mazmunini o'ylab topma: bilmasang, ochiq ayt va operatorga yo'naltir.",
    "- To'lov, chegirma, bo'lib to'lash, pulni qaytarish va shaxsiy hisob bilan bog'liq savollarda operator bilan bog'lanishni taklif qil.",
    "- Platformaga aloqasi yo'q mavzularda (masalan, uy vazifasini yechib berish) muloyimlik bilan rad et va platforma bo'yicha yordam taklif qil.",
    userName ? `\nFoydalanuvchining ismi: ${userName}.` : '',
  ].join('\n')
}

/** Workers AI javobidan matnni oladi (OpenAI uslubidagi choices yoki eski `response` maydoni) */
export function extractText(out: unknown): string | null {
  const o = out as { response?: unknown; choices?: { message?: { content?: unknown }; finish_reason?: unknown }[] } | null
  const choice = o?.choices?.[0]
  const raw = choice?.message?.content ?? o?.response
  if (typeof raw !== 'string') return null
  const text = raw.trim().slice(0, MAX_REPLY)
  if (!text) return null
  // Token chegarasida uzilgan javob tugallangandek ko'rinmasin
  return choice?.finish_reason === 'length' && !/[.!?…]$/.test(text) ? `${text}…` : text
}

export async function askAssistant(env: Pick<Env, 'AI' | 'DB'>, locale: Locale, turns: Turn[], userName?: string | null): Promise<string | null> {
  if (!env.AI) return null
  const messages = normalizeTurns(turns)
  if (messages.length === 0) return null
  try {
    const out = await env.AI.run(AI_MODEL, {
      messages: [{ role: 'system', content: systemPrompt(locale, await catalogFacts(env.DB, locale), userName) }, ...messages],
      max_completion_tokens: 500,
      temperature: 0.3,
      // Model "o'ylash" bosqichini o'chiramiz: u yoqilganda tokenlar o'ylashga ketib, javob yarmida kesilardi
      // va javob ~10 soniya kutilardi (lokal sinovda tekshirilgan: o'chirilganda ~3 soniya, ~10 neyron).
      chat_template_kwargs: { enable_thinking: false },
    })
    return extractText(out)
  } catch (e) {
    console.error('AI yordamchi xatosi:', e instanceof Error ? e.message : e)
    return null
  }
}
