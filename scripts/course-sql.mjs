// Kurs mazmunini (content/<nom>.json) bazaga qo'shadigan SQL faylga aylantiradi: npm run content:sql
//
// Kurs QORALAMA bo'lib qo'shiladi (saytda ko'rinmaydi), admin tekshirib o'zi e'lon qiladi. SQL ni qayta ishlatish xavfsiz:
// bor kurs va darslarga tegmaydi, faqat yo'qlarini qo'shadi (admin panelidagi tahrir ustidan yozilmaydi). Dars nomi bo'yicha
// tanib olinadi: admin panelida nomi o'zgartirilgan dars qayta ishlatilganda yangidan qo'shiladi.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const q = (v) => (v == null ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replaceAll("'", "''")}'`)

export function courseSql(c) {
  const course = `(SELECT id FROM courses WHERE slug = ${q(c.slug)})`
  const out = [
    `-- ${c.title_uz}: qoralama kurs. Bu fayl content/${c.slug}.json dan hosil qilingan, qo'lda tahrirlanmaydi (npm run content:sql).`,
    `INSERT INTO courses (slug, title_uz, title_ru, description_uz, description_ru, category, is_published)
SELECT ${[c.slug, c.title_uz, c.title_ru, c.description_uz, c.description_ru, c.category].map(q).join(', ')}, 0
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE slug = ${q(c.slug)});`,
  ]
  c.labs.forEach((l, i) => {
    const order = i + 1
    const lab = `(SELECT id FROM labs WHERE course_id = ${course} AND title_uz = ${q(l.title_uz)} ORDER BY id LIMIT 1)`
    const practice = l.steps?.length ? JSON.stringify({ v: 1, alphabet: c.alphabet ?? 'uz-new', steps: l.steps }) : null
    out.push(
      `INSERT INTO labs (course_id, title_uz, title_ru, summary_uz, summary_ru, pass_percent, sort_order, is_published, is_free_preview, practice_json)
SELECT ${course}, ${[l.title_uz, l.title_ru, l.summary_uz, l.summary_ru, l.pass_percent ?? c.pass_percent ?? 70, order].map(q).join(', ')}, 1, ${order === 1 ? 1 : 0}, ${q(practice)}
WHERE ${lab} IS NULL;`,
    )
    // Savollar bitta INSERT bilan qo'shiladi: alohida bo'lsa birinchisidan keyin "savoli yo'q" sharti buzilardi.
    // json_each: D1 da UNION ALL qismlari soni cheklangan, savol ko'payganda buzilmasin
    if (l.questions?.length)
      out.push(
        `INSERT INTO lab_questions (lab_id, prompt_uz, prompt_ru, options_json, options_ru_json, correct_index, explanation, sort_order)
SELECT ${lab}, value ->> '$.uz', value ->> '$.ru', value ->> '$.options', value ->> '$.options_ru', value ->> '$.correct', value ->> '$.explanation', key
FROM json_each(${q(JSON.stringify(l.questions.map((x) => ({ uz: x.prompt_uz, ru: x.prompt_ru ?? null, options: x.options, options_ru: x.options_ru ?? null, correct: x.correct, explanation: x.explanation ?? null }))))})
WHERE NOT EXISTS (SELECT 1 FROM lab_questions WHERE lab_id = ${lab});`,
      )
  })
  return out.join('\n\n') + '\n'
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = new URL('../content/', import.meta.url)
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    const target = new URL(f.replace(/\.json$/, '.sql'), dir)
    writeFileSync(target, courseSql(JSON.parse(readFileSync(new URL(f, dir), 'utf8'))))
    console.log(`content/${f} -> ${fileURLToPath(target)}`)
  }
}
