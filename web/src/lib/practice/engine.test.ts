import { describe, expect, it } from 'vitest'
import { LANGUAGES, LANGUAGE_IDS, type LanguageId } from '../../../../shared/languages'
import { stepUnits } from '../../../../shared/practice'
import { casedCharFromKey, charFromKey, eraseKey, gapChoice, hasError, IDLE_CAP_MS, isRetry, liveWpm, newTyping, pressKey, shuffled, spotChoice, toLines, wantedChar } from './engine'
import { LAYOUTS, codeOf, desktopRows, fingerOf, layoutLabel, layoutsFor, phoneRows, shiftFor, shiftedCodeOf, type KeyRow } from './keyboards'

/** '<' Backspace o'rnida */
const type = (items: string[], keys: string, gap = 100) => {
  const lines = toLines(items)
  let s = newTyping()
  ;[...keys].forEach((c, i) => (s = c === '<' ? eraseKey(s, i * gap) : pressKey(lines, s, c, i * gap)))
  return s
}

describe('Yozish mashqi', () => {
  it('xatosiz yozilganda hamma belgi hisobga kiradi', () => {
    const items = ['Quş uçdi.', 'Çoy']
    const s = type(items, 'quş uçdi.çoy')
    expect(s).toMatchObject({ done: true, typed: 12, ok: 12 })
    expect(s.typed).toBe(stepUnits({ kind: 'text', items }))
    expect(s.letters).toMatchObject({ ş: [1, 1], ç: [2, 2], u: [2, 2] })
    expect(s.letters[' ']).toBeUndefined()
  })

  it('xato harf yoziladi, Backspace bilan o\'chiriladi, to\'g\'rilangani belgilanadi', () => {
    const wrong = type(['şu'], 's')
    expect(wrong.marks).toEqual([{ char: 's', right: false, fixed: false }])
    expect(hasError(wrong)).toBe(true)
    const erased = type(['şu'], 's<')
    expect(erased.marks).toEqual([])
    expect(isRetry(erased)).toBe(true)
    expect(type(['şu'], 's<ş').marks).toEqual([{ char: 'ş', right: true, fixed: true }])
    // Bir o'rinda necha marta adashilsa ham bitta xato, to'g'rilangani aniqlikni oshirmaydi
    expect(type(['şu'], 's<a<şu')).toMatchObject({ done: true, typed: 2, ok: 1, letters: { ş: [0, 1], u: [1, 1] } })
  })

  it('xatosi bor qator tugamaydi va undan keyingi bosishlar hisobga kirmaydi', () => {
    // "bola" o'rniga "boola": bitta ortiqcha harf bitta xato bo'ladi
    const s = type(['bola'], 'boola')
    expect(s).toMatchObject({ done: false, line: 0, typed: 3, ok: 2 })
    expect(s.marks.map((m) => m.right)).toEqual([true, true, false, false])
    expect(type(['bola'], 'boola<<la')).toMatchObject({ done: true, typed: 4, ok: 3 })
    expect(type(['ab', 'c'], 'ax').line).toBe(0)
  })

  it('to\'g\'ri harfni o\'chirib qayta yozish hisobni o\'zgartirmaydi', () => {
    const s = type(['ab'], 'a<')
    expect(s).toMatchObject({ typed: 1, ok: 1, marks: [] })
    expect(isRetry(s)).toBe(false)
    expect(type(['abc'], 'ab<<abc')).toMatchObject({ done: true, typed: 3, ok: 3, letters: { a: [1, 1], b: [1, 1], c: [1, 1] } })
  })

  it('Backspace tugagan qatorga qaytarmaydi', () => {
    const s = type(['a', 'b'], 'a')
    expect(s).toMatchObject({ line: 1, marks: [] })
    expect(eraseKey(s, 500)).toBe(s)
  })

  it('bosh harf farqlanadigan bosqich: kichik harf xato, harf hisobi bitta', () => {
    const lines = toLines(['Aa'], true)
    expect(lines).toEqual([['A', 'a']])
    expect(toLines(['Aa'])).toEqual([['a', 'a']])
    let s = newTyping()
    s = eraseKey(pressKey(lines, s, 'a', 0), 0)
    for (const c of ['A', 'a']) s = pressKey(lines, s, c, 0)
    expect(s).toMatchObject({ done: true, typed: 2, ok: 1, letters: { a: [1, 2] } })
    expect(s.letters.A).toBeUndefined()
  })

  it('tugagandan keyingi bosish hech narsani o\'zgartirmaydi', () => {
    const lines = toLines(['a'])
    const s = pressKey(lines, newTyping(), 'a', 0)
    expect(pressKey(lines, s, 'a', 10)).toBe(s)
    expect(wantedChar(lines, s)).toBeUndefined()
  })

  it('uzoq to\'xtash tezlikni tushirib yubormaydi', () => {
    const lines = toLines(['ab'])
    const s = pressKey(lines, pressKey(lines, newTyping(), 'a', 0), 'b', 600_000)
    expect(s.activeMs).toBe(IDLE_CAP_MS)
    expect(liveWpm(newTyping())).toBeNull()
    expect(liveWpm({ ...newTyping(), typed: 50, activeMs: 60_000 })).toBe(10)
  })
})

describe('Tanlash mashqlari', () => {
  it('tushgan harf: bitta to\'g\'ri variant, katta harf saqlanadi', () => {
    const q = gapChoice('Şahar')
    expect(q).toMatchObject({ before: '', after: 'ahar', answer: 'Şahar', letters: ['ş'] })
    expect(q.options.map((o) => o.text)).toEqual(['Ş', 'Ç', 'Ö', 'Ğ'])
    expect(q.options.filter((o) => o.right)).toHaveLength(1)
    // Ikkita yangi harfi bor so'zda ikkalasi ham yashirilishi mumkin
    expect(new Set([0, 0.99].map((r) => gapChoice('töğ', () => r).letters[0]))).toEqual(new Set(['ö', 'ğ']))
  })

  it('xatoni topish: eski yozuvda faqat bitta so\'z, u ham yangi harfi bor so\'z', () => {
    for (const r of [0, 0.5, 0.99]) {
      const q = spotChoice('Bugun quş uçdi.', () => r)
      const wrong = q.options.filter((o) => o.right)
      expect(wrong).toHaveLength(1)
      expect(['qush', 'uchdi.']).toContain(wrong[0].text)
      expect(q.answer).not.toMatch(/\.$/)
    }
  })

  it('aralashtirish tarkibni o\'zgartirmaydi', () => {
    const a = [1, 2, 3, 4, 5]
    expect(shuffled(a).sort()).toEqual(a)
    expect(a).toEqual([1, 2, 3, 4, 5])
  })
})

describe('Klaviatura tartiblari', () => {
  const chars = (rows: KeyRow[]) => rows.map((r) => r.caps.map((c) => c.char))

  it.each(LANGUAGE_IDS)('%s: har tartibda va telefon klaviaturasida alifboning hamma harfi, nuqta va vergul bor', (lang) => {
    const letters = LANGUAGES[lang].letters.map((l) => l.toLowerCase()).filter((l) => l !== 'ʼ')
    expect(layoutsFor(lang).length).toBeGreaterThan(0)
    for (const l of layoutsFor(lang)) {
      for (const c of letters) expect(codeOf(l, c), `${l.id}: ${c}`).toBeTruthy()
      for (const c of '.,') expect(codeOf(l, c) ?? shiftedCodeOf(l, c), `${l.id}: ${c}`).toBeTruthy()
      const shown = chars(desktopRows(l)).flat()
      expect(shown).toEqual(expect.arrayContaining(letters))
      expect(new Set(shown).size).toBe(shown.length)
      expect(desktopRows(l).flatMap((r) => r.caps.filter((c) => c.home))).toHaveLength(2)
    }
    expect(chars(phoneRows(lang)).flat().sort()).toEqual([...letters].sort())
    // Telefonda eng uzun qator 11 tugma: 360 px da tugma barmoq bilan bosiladigan kenglikda qoladi
    expect(Math.max(...chars(phoneRows(lang)).map((r) => r.length))).toBeLessThanOrEqual(11)
  })

  it('asosiy til va tartib nomlari', () => {
    expect(LANGUAGE_IDS[0]).toBe('uz-new')
    expect(LAYOUTS[0].lang).toBe('uz-new')
    const uz = layoutsFor('uz-new')
    expect(new Set(uz.map(layoutLabel)).size).toBe(uz.length)
  })

  const by = (id: string) => LAYOUTS.find((l) => l.id === id)!
  const [zone, wc, tr, en, ru] = ['zone', 'wc', 'tr', 'qwerty', 'jcuken'].map(by)

  it('o\'zbekcha asosiy tartib: yangi harflar [ ] ; \' tugmalarida, taxminiy deb belgilangan', () => {
    expect(LAYOUTS[0]).toBe(zone)
    expect(zone.approximate).toBe(true)
    expect(['ğ', 'ş', 'ö', 'ç'].map((c) => codeOf(zone, c))).toEqual(['BracketLeft', 'BracketRight', 'Semicolon', 'Quote'])
    expect(layoutLabel(zone)).toBe("Ş = ] · Ç = ' · Ö = ; · Ğ = [")
    expect(charFromKey({ key: ';', code: 'Semicolon' }, zone)).toBe('ö')
    expect(charFromKey({ key: 'ж', code: 'Semicolon' }, zone)).toBe('ö')
    expect(charFromKey({ key: "'", code: 'Quote' }, zone)).toBe('ç')
    expect(charFromKey({ key: '"', code: 'Quote' }, zone)).toBe('ç')
  })

  it('ikki ma\'noli tugmada matn kutayotgan belgi olinadi', () => {
    expect(charFromKey({ key: ':', code: 'Semicolon' }, zone, 'ö')).toBe('ö')
    expect(charFromKey({ key: ':', code: 'Semicolon' }, zone, ':')).toBe(':')
    expect(charFromKey({ key: "'", code: 'Quote' }, zone, 'ʼ')).toBe('ʼ')
    expect(charFromKey({ key: "'", code: 'Quote' }, zone, 'a')).toBe('ç')
    expect(charFromKey({ key: 'w', code: 'KeyW' }, zone, 'ş')).toBe('w')
  })

  it('kompyuter klaviaturasi rasmida tugmalar surilmaydi, alifboda yo\'g\'i xira', () => {
    for (const l of layoutsFor('uz-new')) {
      const [top, home, bottom] = chars(desktopRows(l))
      expect([top[2], top[9], home[3], home[8], bottom[1], bottom[6]], l.id).toEqual(['e', 'p', 'f', 'l', 'x', 'm'])
    }
    expect(chars(desktopRows(by('quote')))[0].slice(10)).toEqual(['[', ']', 'ğ'])
    expect(desktopRows(zone)[0].caps[1]).toMatchObject({ char: 'w', muted: true })
    expect(desktopRows(en)[0].caps[1]).toMatchObject({ char: 'w', muted: false })
    // Ruscha ё raqamlar qatorida: qatorlar bir-biriga nisbatan surilishini saqlaydi
    expect(desktopRows(ru).map((r) => r.offset)).toEqual([0, 6, 7, 9])
    expect(desktopRows(en).map((r) => r.offset)).toEqual([0, 1, 3])
    expect(desktopRows(ru)[0].caps[0]).toMatchObject({ char: 'ё', muted: false })
  })

  it('inglizcha klaviaturada tanlangan tartib ishlaydi', () => {
    expect(charFromKey({ key: 'w', code: 'KeyW' }, wc)).toBe('ş')
    expect(charFromKey({ key: 'W', code: 'KeyW' }, wc)).toBe('ş')
    expect(charFromKey({ key: '{', code: 'BracketLeft' }, wc)).toBe('ğ')
    expect(charFromKey({ key: 'a', code: 'KeyA' }, wc)).toBe('a')
    expect(charFromKey({ key: '?', code: 'Slash' }, wc)).toBe('?')
    expect(charFromKey({ key: "'", code: 'Quote' }, wc)).toBe('ʼ')
    expect(charFromKey({ key: 'Shift', code: 'ShiftLeft' }, wc)).toBeNull()
  })

  it('ruscha klaviatura yoqilgan bo\'lsa ham tugma o\'rni bo\'yicha ishlaydi', () => {
    expect(charFromKey({ key: 'ц', code: 'KeyW' }, wc)).toBe('ş')
    expect(charFromKey({ key: 'ф', code: 'KeyA' }, wc)).toBe('a')
    expect(charFromKey({ key: 'ю', code: 'Period' }, wc)).toBe('.')
    expect(charFromKey({ key: 'ф', code: 'KeyA' }, en)).toBe('a')
    expect(charFromKey({ key: 'э', code: 'Quote' }, en, "'")).toBe("'")
  })

  it('yangi alifbo yoki turkcha klaviatura o\'rnatilgan bo\'lsa harfning o\'zi olinadi', () => {
    expect(charFromKey({ key: 'Ğ', code: 'KeyP' }, wc)).toBe('ğ')
    expect(charFromKey({ key: 'ı', code: 'KeyI' }, tr)).toBe('i')
    expect(charFromKey({ key: 'İ', code: 'Quote' }, tr)).toBe('i')
    expect(charFromKey({ key: '.', code: 'Slash' }, tr)).toBe('.')
    expect(charFromKey({ key: '?', code: 'Slash' }, tr)).toBe('?')
    expect(charFromKey({ key: ',', code: 'Comma' }, tr)).toBe('ö')
  })

  it('ruscha mashq: kirill klaviaturada ham, inglizchada ham', () => {
    expect(charFromKey({ key: 'Й', code: 'KeyQ' }, ru)).toBe('й')
    expect(charFromKey({ key: 'q', code: 'KeyQ' }, ru)).toBe('й')
    expect(charFromKey({ key: ';', code: 'Semicolon' }, ru)).toBe('ж')
    expect(charFromKey({ key: "'", code: 'Quote' }, ru)).toBe('э')
    expect(charFromKey({ key: '`', code: 'Backquote' }, ru)).toBe('ё')
    expect(charFromKey({ key: '/', code: 'Slash' }, ru)).toBe('.')
    // Vergul ruscha tartibda Shift + / da; bosh Ж inglizcha klaviaturada ":" bo'lib keladi
    expect(charFromKey({ key: '?', code: 'Slash', shiftKey: true }, ru, ',')).toBe(',')
    expect(charFromKey({ key: ',', code: 'Slash', shiftKey: true }, ru, ',')).toBe(',')
    expect(charFromKey({ key: ':', code: 'Semicolon', shiftKey: true }, ru, 'ж')).toBe('ж')
    expect(charFromKey({ key: '&', code: 'Digit7', shiftKey: true }, ru, '?')).toBe('?')
    expect(shiftedCodeOf(ru, ',')).toBe('Slash')
  })

  it('raqam, tinish belgisi va Shift tugmalari faqat kerak bo\'lsa ko\'rsatiladi', () => {
    const set = (s: string) => new Set([...s])
    expect(desktopRows(en, set('abc'))).toHaveLength(3)
    const digits = desktopRows(en, set('a 5'))
    expect(digits.map((r) => r.offset)).toEqual([0, 6, 7, 9])
    expect(digits[0].caps.find((c) => c.char === '5')).toMatchObject({ id: 'Digit5', muted: false })
    expect(digits[0].caps.find((c) => c.char === '6')).toMatchObject({ muted: true })
    // Nuqta-vergul inglizcha asosiy qatorda: matnda bo'lsa xira turmaydi
    expect(desktopRows(en, set(';'))[1].caps.find((c) => c.char === ';')).toMatchObject({ muted: false })
    // So'roq belgisi Shift + /: ikkala Shift ham, / tugmasi ham chiqadi, A qatori o'z joyida qoladi
    const ask = desktopRows(en, set('a?'))
    expect(ask[2].caps.map((c) => c.id)).toEqual(['ShiftLeft', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'ShiftRight'])
    expect(ask[2].caps[0]).toMatchObject({ span: 3, mod: true })
    expect(ask[2].offset).toBe(0)
    expect(desktopRows(ru, set('а'), true)[3].caps[0]).toMatchObject({ id: 'ShiftLeft', span: 9 })
    expect(desktopRows(ru, set('а,'))[3].caps.at(-1)).toMatchObject({ id: 'ShiftRight' })
    expect(chars(phoneRows('en', set('a1')))[0].join('')).toBe('1234567890')
    expect(phoneRows('en', set('a'))).toHaveLength(3)
    expect([shiftedCodeOf(en, '?'), shiftedCodeOf(en, '!'), shiftedCodeOf(zone, ':'), shiftedCodeOf(ru, '?')]).toEqual(['Slash', 'Digit1', undefined, 'Digit7'])
    // Turkcha tartibda so'roq va tire boshqa tugmada
    expect([shiftedCodeOf(tr, '?'), codeOf(tr, '-'), shiftedCodeOf(tr, '!')]).toEqual(['Minus', 'Equal', 'Digit1'])
    expect(charFromKey({ key: '-', code: 'Minus' }, tr, '-')).toBe('-')
    expect(charFromKey({ key: '?', code: 'Minus', shiftKey: true }, tr, '?')).toBe('?')
  })

  it('klaviatura kurslaridagi hamma belgi o\'z tilining har bir tartibida bor va ekrandagi klaviaturada ko\'rinadi', () => {
    const files = import.meta.glob<{ default: { alphabet?: LanguageId; labs: { letters?: string; steps: { items: string[]; caps?: boolean }[] }[] } }>('../../../../content/klaviatura-*.json', { eager: true })
    expect(Object.keys(files)).toHaveLength(3)
    for (const [file, { default: course }] of Object.entries(files)) {
      const lang = course.alphabet!
      for (const layout of layoutsFor(lang)) {
        for (const step of course.labs.flatMap((l) => l.steps)) {
          const need = new Set([...step.items.join('').toLowerCase()].filter((c) => c !== ' '))
          const shown = new Map(desktopRows(layout, need, step.caps).flatMap((r) => r.caps.map((c) => [c.id, c])))
          for (const c of need) {
            const code = codeOf(layout, c) ?? shiftedCodeOf(layout, c)
            expect(code, `${file} ${layout.id}: ${c}`).toBeTruthy()
            expect(shown.get(code!), `${file} ${layout.id}: ${c}`).toMatchObject({ muted: false })
          }
          if (step.caps) expect(shown.has('ShiftLeft') && shown.has('ShiftRight')).toBe(true)
        }
      }
    }
  })

  it('bosh harf: Shift qarama-qarshi qo\'lda, Caps Lock ham hisobga olinadi', () => {
    expect([shiftFor('KeyA'), shiftFor('KeyP'), shiftFor('BracketRight')]).toEqual(['ShiftRight', 'ShiftLeft', 'ShiftLeft'])
    const key = (k: string, code: string, shiftKey = false, capsLock = false) => ({ key: k, code, shiftKey, capsLock })
    expect(casedCharFromKey(key('A', 'KeyA', true), en, 'A')).toBe('A')
    expect(casedCharFromKey(key('a', 'KeyA'), en, 'A')).toBe('a')
    expect(casedCharFromKey(key('A', 'KeyA', false, true), en, 'a')).toBe('A')
    // Belgi tugmasidagi harf: ko'rinishidan bilib bo'lmaydi, Shift holatiga qaraladi
    expect(casedCharFromKey(key('{', 'BracketLeft', true), zone, 'Ğ')).toBe('Ğ')
    expect(casedCharFromKey(key('[', 'BracketLeft'), zone, 'Ğ')).toBe('ğ')
    expect(casedCharFromKey(key('Ф', 'KeyA', true), en, 'A')).toBe('A')
    expect(casedCharFromKey(key('Q', 'KeyQ', true), ru, 'Й')).toBe('Й')
    expect(casedCharFromKey(key(':', 'Semicolon', true), ru, 'Ж')).toBe('Ж')
    expect(casedCharFromKey(key('?', 'Slash', true), ru, ',')).toBe(',')
    expect(casedCharFromKey(key('.', 'Period'), en, '.')).toBe('.')
  })

  it('barmoqlar', () => {
    expect(['KeyW', 'KeyC', 'KeyH', 'BracketLeft', 'Backquote'].map(fingerOf)).toEqual(['leftRing', 'leftMiddle', 'rightIndex', 'rightPinky', 'leftPinky'])
  })
})
