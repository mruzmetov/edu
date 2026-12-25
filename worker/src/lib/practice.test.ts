import { describe, expect, it } from 'vitest'
import { ALPHABET, looksOld, normalizeText, toNew, toOld } from '../../../shared/alphabet'
import { type Practice, addLetters, buildDrill, cleanLetters, kindsFor, parsePractice, practiceRevision, practiceWords, readPractice, scorePractice, stepUnits, weakLetters } from '../../../shared/practice'

const ok = (steps: unknown) => {
  const r = parsePractice({ steps })
  if (!r.ok || !r.data) throw new Error('mashq qabul qilinmadi')
  return r.data
}
const reason = (steps: unknown) => {
  const r = parsePractice({ steps })
  return r.ok ? null : r.reason
}

describe('Yangi alifbo', () => {
  it('28 harf va tutuq belgisi, qonundagi tartibda', () => {
    expect(ALPHABET).toHaveLength(29)
    expect(ALPHABET.join('')).toBe('ABDEFGĞHIJKLMNOÖPQRSŞÇTUVXYZʼ')
  })

  it('eski yozuvga: kichik, bosh va to\'liq katta harf', () => {
    expect(toOld('şahar çöl boğ')).toBe('shahar choʻl bogʻ')
    expect(toOld('Şahar Özbekiston')).toBe('Shahar Oʻzbekiston')
    expect(toOld('ŞAHAR TOŞ ÖQUVÇI')).toBe('SHAHAR TOSH OʻQUVCHI')
    expect(toOld('Ş')).toBe('Sh')
  })

  it('yangi yozuvga: har xil apostroflar, ajratilgan s va h o\'zgarmaydi', () => {
    expect(toNew("O'qituvchi bog‘da, shahar G`ijduvon")).toBe('Öqituvçi boğda, şahar Ğijduvon')
    expect(toNew('CHOY SHAHAR')).toBe('ÇOY ŞAHAR')
    expect(toNew("Is'hoq")).toBe('Isʼhoq')
    for (const w of ['öquvçi', 'ğişt', 'yomğir yoğdi', 'Çorşanba']) expect(toNew(toOld(w))).toBe(w)
  })

  it('belgilar bir xil ko\'rinishga keladi, eski yozuv belgisi topiladi', () => {
    expect(normalizeText(' s\u0327ahar  ma\u2019no ')).toBe('şahar maʼno')
    expect(normalizeText('\u0219ahar')).toBe('şahar')
    expect([looksOld('shahar'), looksOld("bog'"), looksOld('şahar maʼno'), looksOld('Isʼhoq')]).toEqual([true, true, false, false])
  })
})

describe('Mashqni tekshirish', () => {
  it('bo\'sh qatorlar tashlanadi, bo\'sh mashq null bo\'ladi', () => {
    expect(ok([{ kind: 'gap', items: ['  şahar ', '', 'quş'] }, { kind: 'text', items: ['  '] }]).steps).toEqual([{ kind: 'gap', items: ['şahar', 'quş'] }])
    expect(parsePractice(null)).toEqual({ ok: true, data: null })
    expect(parsePractice({ steps: [] })).toEqual({ ok: true, data: null })
  })

  it('noto\'g\'ri mazmun sababi bilan rad etiladi', () => {
    expect(reason([{ kind: 'gap', items: ['kitob'] }])).toBe('no_new_letter')
    expect(reason([{ kind: 'gap', items: ['katta şahar'] }])).toBe('one_word')
    expect(reason([{ kind: 'spot', items: ['Şahar'] }])).toBe('sentence')
    expect(reason([{ kind: 'text', items: ['narxi 5$'] }])).toBe('char')
    expect(reason([{ kind: 'text', items: ['cola'] }])).toBe('char')
    expect(reason([{ kind: 'meet', items: ['ş olma'] }])).toBe('meet_format')
    expect(reason([{ kind: 'meet', items: ['ş şahar'] }])).toBe('no_task')
    expect(reason([{ kind: 'video', items: ['x'] }])).toBe('format')
    expect(reason('x')).toBe('format')
    expect(reason([{ kind: 'gap', items: Array(41).fill('quş') }])).toBe('too_many_items')
    expect(reason([{ kind: 'text', items: ['a'.repeat(201)] }])).toBe('too_long')
    expect(parsePractice({ steps: [{ kind: 'gap', items: ['quş'] }, { kind: 'gap', items: ['quş', 'kitob'] }] })).toMatchObject({ step: 1, item: 1 })
  })

  it('bosh harf belgisi faqat yozish bosqichida saqlanadi', () => {
    expect(ok([{ kind: 'text', items: ['Aziz keldi.'], caps: true }]).steps[0]).toEqual({ kind: 'text', items: ['Aziz keldi.'], caps: true })
    expect(ok([{ kind: 'gap', items: ['quş'], caps: true }]).steps[0]).toEqual({ kind: 'gap', items: ['quş'] })
    expect(ok([{ kind: 'text', items: ['Aziz'], caps: 'ha' }]).steps[0]).toEqual({ kind: 'text', items: ['Aziz'] })
    const [a, b] = [ok([{ kind: 'text', items: ['Aziz'] }]), ok([{ kind: 'text', items: ['Aziz'], caps: true }])]
    expect(practiceRevision(a)).not.toBe(practiceRevision(b))
    expect(stepUnits(a.steps[0])).toBe(stepUnits(b.steps[0]))
  })

  it('bazadagi buzilgan yozuv mashq yo\'qdek ko\'rinadi', () => {
    expect(readPractice('{')).toBeNull()
    expect(readPractice('{"steps":5}')).toBeNull()
    expect(readPractice(null)).toBeNull()
  })
})

describe('Boshqa tillar', () => {
  const parse = (alphabet: unknown, steps: unknown) => parsePractice({ alphabet, steps })
  it('til ko\'rsatilmasa yangi o\'zbek lotini', () => {
    expect(ok([{ kind: 'text', items: ['quş'] }]).alphabet).toBe('uz-new')
    expect(parse('xx', [{ kind: 'text', items: ['a'] }])).toMatchObject({ ok: false, reason: 'language' })
  })

  it('inglizcha va ruscha matn o\'z alifbosi bilan tekshiriladi', () => {
    expect(parse('en', [{ kind: 'text', items: ['Don\u2019t worry, we can wait.'] }])).toMatchObject({ ok: true, data: { alphabet: 'en', steps: [{ items: ["Don't worry, we can wait."] }] } })
    expect(parse('ru', [{ kind: 'meet', items: ['ж жук'] }, { kind: 'text', items: ['Ёжик живёт в лесу.'] }])).toMatchObject({ ok: true })
    expect(parse('ru', [{ kind: 'text', items: ['hello'] }])).toMatchObject({ reason: 'char' })
    expect(parse('en', [{ kind: 'text', items: ['şahar'] }])).toMatchObject({ reason: 'char' })
    expect(parse('en', [{ kind: 'meet', items: ['ş şahar'] }, { kind: 'text', items: ['a'] }])).toMatchObject({ reason: 'meet_format' })
  })

  it('eski yozuvga tayangan mashqlar faqat o\'zbekchada', () => {
    for (const kind of ['gap', 'convert', 'spot']) expect(parse('en', [{ kind, items: ['şahar şahar'] }])).toMatchObject({ reason: 'kind_language', step: 0 })
    expect(kindsFor('uz-new')).toHaveLength(6)
    expect(kindsFor('ru')).toEqual(['meet', 'keys', 'text'])
  })

  it('belgi, harf hisobi va zaif harflar mashqi tilga bog\'liq', () => {
    const en = parse('en', [{ kind: 'text', items: ['a cat sat'] }])
    const uz = parse('uz-new', [{ kind: 'text', items: ['a sat sat'] }])
    if (!en.ok || !en.data || !uz.ok || !uz.data) throw new Error('mashq qabul qilinmadi')
    expect(practiceRevision(en.data)).not.toBe(practiceRevision({ ...en.data, alphabet: 'uz-new' }))
    expect(cleanLetters({ c: [1, 2], ş: [1, 2], ж: [1, 2] }, 'en')).toEqual({ c: [1, 2] })
    expect(cleanLetters({ c: [1, 2], ж: [1, 2] }, 'ru')).toEqual({ ж: [1, 2] })
    expect(practiceWords(en.data)).toEqual(['cat', 'sat'])
    expect(buildDrill([], ['cat', 'sat'], 'en')).toMatchObject({ alphabet: 'en' })
    expect(buildDrill(['к'], ['кот', 'сок', 'мама'], 'ru')!.steps[0].items.join(' ').split(' ').sort()).toEqual(['кот', 'мама', 'сок'])
    const many = [...'абвгдежз'].map((c) => `к${c}`)
    expect(buildDrill(['к'], [...many, 'мама', 'дом'], 'ru')!.steps[0].items.join(' ')).not.toContain('мама')
  })
})

describe('Baholash', () => {
  const p: Practice = ok([
    { kind: 'meet', items: ['ş şahar'] },
    { kind: 'gap', items: ['şahar', 'quş', 'çoy', 'töğ'] },
    { kind: 'text', items: ['quş uçdi.', 'çoy'] },
  ])
  const base = { ok: [4, 12], typingSeconds: 12, seconds: 40, letters: { ş: [2, 2] as [number, number] } }

  it('aniqlik bosqichlar o\'rtachasi, tezlik faqat yozish vaqtidan', () => {
    expect(p.steps.map(stepUnits)).toEqual([0, 4, 12])
    expect(scorePractice(p, base)).toEqual({ accuracy: 100, wpm: 12, letters: { ş: [2, 2] } })
    expect(scorePractice(p, { ...base, ok: [2, 12] })?.accuracy).toBe(75)
    expect(scorePractice(p, { ...base, ok: [0, 0] })?.accuracy).toBe(0)
  })

  it('bitta xato bo\'lsa ham 100% chiqmaydi', () => {
    const long = ok([{ kind: 'text', items: Array(20).fill('olma anor uzum behi nok') }])
    const n = stepUnits(long.steps[0])
    expect(scorePractice(long, { ok: [n - 1], typingSeconds: 200, seconds: 200, letters: {} })?.accuracy).toBe(99)
  })

  it('soxta natija rad etiladi', () => {
    expect(scorePractice(p, { ...base, ok: [5, 12] })).toBeNull()
    expect(scorePractice(p, { ...base, ok: [4] })).toBeNull()
    expect(scorePractice(p, { ...base, ok: [4, 1.5] })).toBeNull()
    expect(scorePractice(p, { ...base, typingSeconds: 0.1 })).toBeNull()
    expect(scorePractice(p, { ...base, seconds: 0.5, typingSeconds: 0.5 })).toBeNull()
    expect(scorePractice(p, { ...base, typingSeconds: 60 })).toBeNull()
    expect(scorePractice(p, {})).toBeNull()
  })

  it('mazmun o\'zgarsa belgi ham o\'zgaradi', () => {
    expect(practiceRevision(p)).toBe(practiceRevision(structuredClone(p)))
    expect(practiceRevision(ok([{ kind: 'gap', items: ['quş'] }]))).not.toBe(practiceRevision(ok([{ kind: 'convert', items: ['quş'] }])))
  })
})

describe('Zaif harflar', () => {
  it('begona kalit va noto\'g\'ri sonlar hisobga olinmaydi', () => {
    expect(cleanLetters({ ş: [1, 2], w: [1, 2], a: [3, 2], b: 'x', d: [-1, 2], __proto__: [1, 1], e: [0, 0] }, 'uz-new')).toEqual({ ş: [1, 2] })
  })

  it('eng zaifi birinchi; kam uchragan, yaxshi va bir marta adashilgan harf chiqmaydi', () => {
    const s = addLetters({ ş: [5, 10], a: [99, 100] }, { ş: [1, 2], ç: [18, 20], ö: [0, 4], ğ: [9, 10] })
    expect(weakLetters(s)).toEqual([
      { letter: 'ş', accuracy: 50, count: 12 },
      { letter: 'ç', accuracy: 90, count: 20 },
    ])
  })

  it('bosh harfli so\'z va tugma bo\'laklari so\'z hisoblanmaydi, bo\'laklar alohida so\'raladi', () => {
    const p = ok([{ kind: 'keys', items: ['fff jjj f'] }, { kind: 'text', items: ['Aziz bozorga bordi.'], caps: true }])
    expect(practiceWords(p)).toEqual(['bozorga', 'bordi'])
    expect(practiceWords(p, true)).toEqual(['fff', 'jjj'])
  })

  it('klaviatura kursi: yangi harf bo\'lmasa ham takrorlash mashqi tuziladi', () => {
    expect(buildDrill([], ['olma', 'bola', 'kitob'])!.steps[0].items.join(' ').split(' ').sort()).toEqual(['bola', 'kitob', 'olma'])
  })

  it('mashq o\'zi ko\'rgan so\'zlardan tuziladi va tekshiruvdan o\'tadi', () => {
    const words = practiceWords(ok([{ kind: 'meet', items: ['ş şahar quş'] }, { kind: 'keys', items: ['şşş'] }, { kind: 'text', items: ['Quş uçdi, bog 12.'] }]))
    expect(words).toEqual(['şahar', 'quş', 'uçdi', 'bog'])
    const drill = buildDrill(['ş'], words)!
    expect(drill.steps[0].items.join(' ').split(' ')).toEqual(expect.arrayContaining(['quş', 'şahar']))
    expect(parsePractice(drill)).toMatchObject({ ok: true })
    // Zaif harfli so'z bo'lmasa ham o'tilgan so'zlar takrorlanadi; so'z umuman bo'lmasa mashq yo'q
    expect(buildDrill(['z'], words)!.steps[0].items.join(' ').split(' ').sort()).toEqual(['bog', 'quş', 'uçdi', 'şahar'].sort())
    expect(buildDrill(['z'], [])).toBeNull()
  })
})
