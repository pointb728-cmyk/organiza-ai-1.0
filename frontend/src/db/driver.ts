// Native (Android/iOS): real on-device SQLite via expo-sqlite.
import * as SQLite from "expo-sqlite";
import type { DB } from "./driver-types";

export async function openDb(): Promise<DB> {
  const db = await SQLite.openDatabaseAsync("organiza_ai.db");
  return {
    execAsync: (sql) => db.execAsync(sql),
    runAsync: (sql, params = []) => db.runAsync(sql, params),
    getAllAsync: (sql, params = []) => db.getAllAsync(sql, params),
    getFirstAsync: (sql, params = []) => db.getFirstAsync(sql, params),
    withTransactionAsync: (fn) => db.withTransactionAsync(fn),
  };
}
