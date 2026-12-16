// Web preview only: the same SQL runs on sql.js (pure-JS SQLite build),
// persisted in the browser's localStorage. The Android app uses expo-sqlite.
// @ts-ignore - no bundled types for the asm build
import initSqlJs from "sql.js/dist/sql-asm.js";
import type { DB, SQLParam } from "./driver-types";

const KEY = "organiza_ai_sqlite_v1";

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromB64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function openDb(): Promise<DB> {
  const SQL = await initSqlJs();
  const saved = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
  const db = saved ? new SQL.Database(fromB64(saved)) : new SQL.Database();
  let inTx = false;

  const persist = () => {
    if (inTx) return;
    try {
      localStorage.setItem(KEY, toB64(db.export()));
    } catch {
      // storage full or unavailable: keep working in memory
    }
  };

  const all = <T>(sql: string, params: SQLParam[] = []): T[] => {
    const stmt = db.prepare(sql);
    try {
      stmt.bind(params);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      return rows;
    } finally {
      stmt.free();
    }
  };

  return {
    async execAsync(sql) {
      db.exec(sql);
      persist();
    },
    async runAsync(sql, params = []) {
      db.run(sql, params);
      persist();
      return { changes: db.getRowsModified() };
    },
    async getAllAsync<T>(sql: string, params?: SQLParam[]) {
      return all<T>(sql, params);
    },
    async getFirstAsync<T>(sql: string, params?: SQLParam[]) {
      return all<T>(sql, params)[0] ?? null;
    },
    async withTransactionAsync(fn) {
      db.exec("BEGIN");
      inTx = true;
      try {
        await fn();
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      } finally {
        inTx = false;
        persist();
      }
    },
  };
}
