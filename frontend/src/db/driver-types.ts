export type SQLParam = string | number | null;

/** Minimal SQLite API used by the app (matches expo-sqlite's async API). */
export interface DB {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: SQLParam[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params?: SQLParam[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: SQLParam[]): Promise<T | null>;
  withTransactionAsync(fn: () => Promise<void>): Promise<void>;
}
