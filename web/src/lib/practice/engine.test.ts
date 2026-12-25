import { describe, expect, it } from 'vitest'
import { LANGUAGES, LANGUAGE_IDS } from '../../../../shared/languages'
import { stepUnits } from '../../../../shared/practice'
import { charFromKey, gapChoice, IDLE_CAP_MS, liveWpm, newTyping, pressKey, shuffled, spotChoice, toLines, wantedChar } from './engine'
import { LAYOUTS, codeOf, desktopRows, fingerOf, layoutLabel, layoutsFor, phoneRows, shiftedCodeOf, type KeyRow } from './keyboards'

const type = (items: string[], keys: string, gap = 100) => {
  const lines = toLines(items)
  let s = newTyping()
  ;[...keys].forEach((c, i) => (s = pressKey(lines, s, c, i * gap)))
  return s
}

describe('Yozish mashqi', () => {
  it('xatosiz yozilganda hamma belgi hisobga kiradi', () => {
    const items = ['Quş uçdi.', 'Çoy']
    const s = type(items, 'quş uçdi.çoy')
    expect(s).toMatchObject({ done: true, typed: 12, ok: 12, misses: 0 })
    expect(s.typed).toBe(stepUnits({ kind: 'text', items }))
    expect(s.letters).toMatchObject({ ş: [1, 1], ç: [2, 2], u: [2, 2] })
    expect(s.letters[' ']).toBeUndefined()
  })

  it('xato bosilsa kursor turadi va harf bir marta xato hisoblanadi', () => {
    const s = type(['şu'], 'saşu')
    expect(s).toMatchObject({ done: true, typed: 2, ok: 1, letters: { ş: [0, 1], u: [1, 1] } })
    expect(type(['şu'], 'sa')).toMatchObject({ pos: 0, misses: 2, typed: 0, done: false })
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

  it('barmoqlar', () => {
    expect(['KeyW', 'KeyC', 'KeyH', 'BracketLeft', 'Backquote'].map(fingerOf)).toEqual(['leftRing', 'leftMiddle', 'rightIndex', 'rightPinky', 'leftPinky'])
  })
})
