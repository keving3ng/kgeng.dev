/**
 * Test-only D1 stand-in backed by a real SQLite engine (sql.js), so tests exercise the real
 * migration SQL, UNIQUE constraints and ON CONFLICT clauses. Implements only the subset of the
 * D1 API that the Pages Functions use: prepare/bind/first/all/run and batch.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import initSqlJs, { type Database, type SqlValue } from 'sql.js'

const MIGRATIONS_DIR = fileURLToPath(new URL('../../../migrations', import.meta.url))

type BindValue = string | number | null

class SqliteStatement {
  constructor(
    private readonly db: Database,
    readonly sql: string,
    readonly params: BindValue[] = [],
  ) {}

  bind(...params: BindValue[]): SqliteStatement {
    return new SqliteStatement(this.db, this.sql, params)
  }

  private rows(): Record<string, SqlValue>[] {
    const stmt = this.db.prepare(this.sql)
    try {
      stmt.bind(this.params)
      const out: Record<string, SqlValue>[] = []
      while (stmt.step()) out.push(stmt.getAsObject())
      return out
    } finally {
      stmt.free()
    }
  }

  async first<T>(): Promise<T | null> {
    const [row] = this.rows()
    return (row as T | undefined) ?? null
  }

  async all<T>(): Promise<{ results: T[] }> {
    return { results: this.rows() as T[] }
  }

  async run(): Promise<{ meta: { changes: number } }> {
    return { meta: { changes: this.runSync() } }
  }

  runSync(): number {
    this.db.run(this.sql, this.params)
    return this.db.getRowsModified()
  }
}

export interface TestD1 {
  db: D1Database
  raw: Database
}

/** Fresh in-memory database with every migration in `migrations/` applied in order. */
export async function createTestD1(): Promise<TestD1> {
  const SQL = await initSqlJs()
  const raw = new SQL.Database()
  const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()
  for (const file of files) {
    raw.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'))
  }

  const db = {
    prepare: (sql: string) => new SqliteStatement(raw, sql),
    batch: async (statements: SqliteStatement[]) => {
      raw.exec('BEGIN')
      try {
        const results = statements.map((s) => ({ meta: { changes: s.runSync() } }))
        raw.exec('COMMIT')
        return results
      } catch (err) {
        raw.exec('ROLLBACK')
        throw err
      }
    },
  }

  return { db: db as unknown as D1Database, raw }
}
