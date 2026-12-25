// Tayyor kurslarni (content/*.sql) bazaga qoralama qilib qo'shadi. Bor kurs va darslarga tegmaydi, qayta ishlatish xavfsiz.
//   npm run content:local                          hammasi, shu kompyuterdagi sinov bazasiga
//   npm run content:remote                         hammasi, saytning bazasiga
//   npm run content:remote -- klaviatura-ozbekcha  faqat ko'rsatilganlari
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [target, ...wanted] = process.argv.slice(2)
if (target !== '--local' && target !== '--remote') {
  console.error('Baza ko\'rsatilmagan: npm run content:local yoki npm run content:remote')
  process.exit(1)
}
const dir = fileURLToPath(new URL('../content/', import.meta.url))
const all = readdirSync(dir)
  .filter((f) => f.endsWith('.sql'))
  .map((f) => f.slice(0, -4))
const names = wanted.length ? wanted.map((n) => n.replace(/\.(sql|json)$/, '')) : all
const missing = names.filter((n) => !all.includes(n))
if (missing.length) {
  console.error(`Bunday kurs yo'q: ${missing.join(', ')}. Borlari: ${all.join(', ')}`)
  process.exit(1)
}

// Bitta fayl: wrangler bir marta so'raydi va hammasi birga qo'shiladi
const tmp = mkdtempSync(join(tmpdir(), 'content-'))
try {
  const file = join(tmp, 'content.sql')
  writeFileSync(file, names.map((n) => readFileSync(join(dir, `${n}.sql`), 'utf8')).join('\n'))
  console.log(`Qo'shiladi: ${names.join(', ')}`)
  const r = spawnSync(`npx wrangler d1 execute ixtidor-db ${target} --file "${file}"`, { stdio: 'inherit', shell: true })
  process.exitCode = r.status ?? 1
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
