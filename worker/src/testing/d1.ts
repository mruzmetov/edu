/**
 * Testlar uchun D1 o'rnini bosuvchi: Node'ning o'rnatilgan SQLite'i (node:sqlite) ustida.
 * Barcha migratsiyalar qo'llanadi, shuning uchun SQL so'rovlar haqiqiy sxemada tekshiriladi.
 * node:sqlite bo'lmasa (eski Node), null qaytadi va testlar o'tkazib yuboriladi.
 */
type Row = Record<string, unknown>

export async function createTestD1(): Promise<D1Database | null> {
  const mod = 'node:sqlite'
  const sqlite = await import(/* @vite-ignore */ mod).catch(() => null)
  if (!sqlite?.DatabaseSync) return null
  const fs = await import(/* @vite-ignore */ 'node:fs' as string)
  const path = await import(/* @vite-ignore */ 'node:path' as string)
  const db = new sqlite.DatabaseSync(':memory:')
  const dir = path.resolve((globalThis as unknown as { process: { cwd(): string } }).process.cwd(), 'migrations')
  for (const f of (fs.readdirSync(dir) as string[]).filter((n) => n.endsWith('.sql')).sort()) {
    db.exec(fs.readFileSync(path.join(dir, f), 'utf8'))
  }
  const statement = (sql: string, params: unknown[] = []) => ({
    bind: (...p: unknown[]) => statement(sql, p),
    async all<T = Row>() {
      return { results: db.prepare(sql).all(...params) as T[], success: true, meta: {} }
    },
    async first<T = Row>() {
      return (db.prepare(sql).get(...params) ?? null) as T | null
    },
    async run() {
      // Haqiqiy D1 da run() va batch() SELECT qatorlarini ham qaytaradi (kabinet va kalendar statistikasi batch orqali o'qiydi)
      if (/^\s*(SELECT|WITH)\b/i.test(sql)) return { success: true, results: db.prepare(sql).all(...params) as Row[], meta: {} }
      const r = db.prepare(sql).run(...params)
      return { success: true, results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }
    },
  })
  return {
    prepare: (sql: string) => statement(sql),
    // D1 batch'i tranzaksiya; testda ketma-ket bajarish yetarli
    batch: async (stmts: { run(): Promise<unknown> }[]) => {
      const out: unknown[] = []
      for (const s of stmts) out.push(await s.run())
      return out
    },
    exec: async (sql: string) => {
      db.exec(sql)
      return { count: 0, duration: 0 }
    },
  } as unknown as D1Database
}
