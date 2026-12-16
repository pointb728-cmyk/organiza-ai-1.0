import dayjs from "dayjs";
import type {
  BackupFile,
  CategorySlice,
  DB,
  Debt,
  DebtInput,
  MonthPoint,
  MonthSummary,
  Tx,
  TxInput,
  TxType,
  UpcomingItem,
} from "./schema";
import { randomId } from "./schema";
import { round2 } from "@/src/lib/money";

const nowISO = () => new Date().toISOString();
const ymd = (d: dayjs.Dayjs) => d.format("YYYY-MM-DD");

// ---------------------------------------------------------------------------
// Row mappers
// ---------------------------------------------------------------------------

function rowToTx(r: any): Tx {
  return {
    id: r.id,
    type: r.type as TxType,
    description: r.description,
    amount: r.amount,
    category: r.category,
    date: r.date,
    paid: !!r.paid,
    reminder: !!r.reminder,
    debtId: r.debt_id ?? null,
    installmentNo: r.installment_no ?? null,
    isDemo: !!r.is_demo,
    notes: r.notes ?? "",
    recurring: !!r.recurring,
    recurGroup: r.recur_group ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function rowToDebt(r: any): Debt {
  const totalAmount = round2(r.installment_value * r.installment_count);
  const paidTotal = round2(r.installment_value * r.paid_installments);
  const remaining = round2(totalAmount - paidTotal);
  const pct = totalAmount > 0 ? Math.round((paidTotal / totalAmount) * 100) : 0;
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    installmentValue: r.installment_value,
    installmentCount: r.installment_count,
    paidInstallments: r.paid_installments,
    nextDueDate: r.next_due_date,
    isDemo: !!r.is_demo,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    totalAmount,
    paidTotal,
    remaining,
    pct,
    completed: r.paid_installments >= r.installment_count,
    nextInstallmentNo: r.paid_installments + 1,
  };
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export async function getBalance(db: DB): Promise<number> {
  const rows = await db.getAllAsync<{ t: string; s: number | null }>(
    `SELECT type AS t, SUM(amount) AS s FROM transactions WHERE deleted_at IS NULL AND paid = 1 GROUP BY type`,
  );
  const inc = rows.find((r) => r.t === "income")?.s ?? 0;
  const exp = rows.find((r) => r.t === "expense")?.s ?? 0;
  return round2(inc - exp);
}

export async function getMonthSummary(db: DB, month: string): Promise<MonthSummary> {
  const rows = await db.getAllAsync<{ t: string; s: number | null; p: number | null }>(
    `SELECT type AS t, SUM(amount) AS s, SUM(CASE WHEN paid = 1 THEN amount ELSE 0 END) AS p
     FROM transactions WHERE deleted_at IS NULL AND substr(date, 1, 7) = ? GROUP BY type`,
    [month],
  );
  const inc = rows.find((r) => r.t === "income");
  const exp = rows.find((r) => r.t === "expense");
  return {
    income: round2(inc?.s ?? 0),
    expense: round2(exp?.s ?? 0),
    incomePaid: round2(inc?.p ?? 0),
    expensePaid: round2(exp?.p ?? 0),
  };
}

export interface TxFilter {
  month?: string;
  type?: TxType;
  status?: "all" | "paid" | "pending";
}

export async function getTransactions(db: DB, filter: TxFilter = {}): Promise<Tx[]> {
  const conds: string[] = ["deleted_at IS NULL"];
  const args: (string | number)[] = [];
  if (filter.month) {
    conds.push("substr(date, 1, 7) = ?");
    args.push(filter.month);
  }
  if (filter.type) {
    conds.push("type = ?");
    args.push(filter.type);
  }
  if (filter.status === "pending") conds.push("paid = 0");
  if (filter.status === "paid") conds.push("paid = 1");
  const rows = await db.getAllAsync<any>(
    `SELECT * FROM transactions WHERE ${conds.join(" AND ")} ORDER BY date DESC, created_at DESC`,
    args,
  );
  return rows.map(rowToTx);
}

export async function getTransactionById(db: DB, id: string): Promise<Tx | null> {
  const row = await db.getFirstAsync<any>(`SELECT * FROM transactions WHERE id = ? AND deleted_at IS NULL`, [id]);
  return row ? rowToTx(row) : null;
}

export async function saveTransaction(
  db: DB,
  input: TxInput & { id?: string },
): Promise<string> {
  if (input.id) {
    const prev = await db.getFirstAsync<any>(`SELECT recurring, recur_group FROM transactions WHERE id = ?`, [input.id]);
    await db.runAsync(
      `UPDATE transactions SET type = ?, description = ?, amount = ?, category = ?, date = ?, paid = ?, reminder = ?, notes = ?, updated_at = ? WHERE id = ?`,
      [
        input.type,
        input.description,
        input.amount,
        input.category,
        input.date,
        input.paid ? 1 : 0,
        input.reminder ? 1 : 0,
        input.notes ?? "",
        nowISO(),
        input.id,
      ],
    );
    if (input.recurring !== undefined) {
      const wasRecurring = !!prev?.recurring;
      if (input.recurring && !wasRecurring) {
        // Fresh series id so rows removed by an earlier stop don't block regeneration
        await db.runAsync(`UPDATE transactions SET recurring = 1, recur_group = id WHERE id = ?`, [input.id]);
        // Later months of the old series that still exist join the new series, so they are not generated twice
        if (prev?.recur_group) {
          await db.runAsync(
            `UPDATE transactions SET recur_group = ? WHERE recur_group = ? AND date > ? AND deleted_at IS NULL`,
            [input.id, prev.recur_group, input.date],
          );
        }
      } else if (!input.recurring && wasRecurring && prev?.recur_group) {
        await stopRecurring(db, prev.recur_group, input.date);
      } else if (input.recurring && wasRecurring && prev?.recur_group) {
        // Edits apply to the future pending months of the series too
        await db.runAsync(
          `UPDATE transactions SET description = ?, amount = ?, category = ?, type = ?, updated_at = ?
           WHERE recur_group = ? AND paid = 0 AND date > ? AND deleted_at IS NULL`,
          [input.description, input.amount, input.category, input.type, nowISO(), prev.recur_group, input.date],
        );
      }
    }
    if (input.recurring) await generateRecurring(db);
    return input.id;
  }
  const id = randomId();
  await db.runAsync(
    `INSERT INTO transactions (id, type, description, amount, category, date, paid, reminder, debt_id, installment_no, is_demo, notes, recurring, recur_group, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.type,
      input.description,
      input.amount,
      input.category,
      input.date,
      input.paid ? 1 : 0,
      input.reminder ? 1 : 0,
      input.debtId ?? null,
      input.installmentNo ?? null,
      input.isDemo ? 1 : 0,
      input.notes ?? "",
      input.recurring ? 1 : 0,
      input.recurring ? id : null,
      nowISO(),
      nowISO(),
    ],
  );
  if (input.recurring) await generateRecurring(db);
  return id;
}

// ---------------------------------------------------------------------------
// Recurring monthly transactions
// ---------------------------------------------------------------------------

/**
 * For every active recurring group, creates the missing monthly occurrences up to the
 * end of next month (as "pendente"). Keeps the original day of month (clamped to month length).
 * Deleted occurrences are not recreated: the latest date counts deleted rows too.
 */
export async function generateRecurring(db: DB): Promise<number> {
  const groups = await db.getAllAsync<{ g: string; first: string; last: string }>(
    `SELECT recur_group AS g, MIN(date) AS first, MAX(date) AS last FROM transactions
     WHERE recur_group IS NOT NULL GROUP BY recur_group
     HAVING SUM(CASE WHEN deleted_at IS NULL AND recurring = 1 THEN 1 ELSE 0 END) > 0`,
  );
  const limit = dayjs().add(1, "month").endOf("month");
  let created = 0;
  for (const grp of groups) {
    const tpl = await db.getFirstAsync<any>(
      `SELECT * FROM transactions WHERE recur_group = ? AND deleted_at IS NULL AND recurring = 1 ORDER BY date DESC LIMIT 1`,
      [grp.g],
    );
    if (!tpl) continue;
    const baseDay = dayjs(grp.first).date();
    let cursor = dayjs(grp.last).startOf("month").add(1, "month");
    while (!cursor.isAfter(limit, "day")) {
      const date = cursor.date(Math.min(baseDay, cursor.daysInMonth()));
      await db.runAsync(
        `INSERT INTO transactions (id, type, description, amount, category, date, paid, reminder, debt_id, installment_no, is_demo, notes, recurring, recur_group, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, NULL, NULL, ?, ?, 1, ?, ?, ?)`,
        [randomId(), tpl.type, tpl.description, tpl.amount, tpl.category, ymd(date), tpl.is_demo, tpl.notes ?? "", grp.g, nowISO(), nowISO()],
      );
      created++;
      cursor = cursor.add(1, "month");
    }
  }
  return created;
}

/**
 * Stops a recurrence: pending occurrences after `fromDate` are removed, history stays.
 * With includeFromDate, the pending occurrence ON `fromDate` is removed too (used when
 * stopping from a generated future row, which is itself a future pending bill).
 */
export async function stopRecurring(db: DB, group: string, fromDate: string, includeFromDate = false): Promise<void> {
  await db.runAsync(
    `UPDATE transactions SET deleted_at = ?, updated_at = ?
     WHERE recur_group = ? AND paid = 0 AND deleted_at IS NULL AND (date > ? OR (date = ? AND ? = 1))`,
    [nowISO(), nowISO(), group, fromDate, fromDate, includeFromDate ? 1 : 0],
  );
  await db.runAsync(`UPDATE transactions SET recurring = 0, updated_at = ? WHERE recur_group = ?`, [nowISO(), group]);
}

// ---------------------------------------------------------------------------
// Items that should get a local "vence amanhã" notification
// ---------------------------------------------------------------------------

export interface ReminderItem {
  id: string;
  name: string;
  amount: number;
  date: string;
}

export async function getReminderItems(db: DB): Promise<ReminderItem[]> {
  const today = ymd(dayjs());
  const until = ymd(dayjs().add(90, "day"));
  const rows = await db.getAllAsync<any>(
    `SELECT id, description, amount, date FROM transactions
     WHERE deleted_at IS NULL AND type = 'expense' AND paid = 0 AND date > ? AND date <= ? ORDER BY date ASC LIMIT 60`,
    [today, until],
  );
  const items: ReminderItem[] = rows.map((r) => ({ id: `tx-${r.id}`, name: r.description, amount: r.amount, date: r.date }));
  for (const d of await getDebts(db)) {
    if (!d.completed && d.nextDueDate > today && d.nextDueDate <= until) {
      items.push({
        id: `debt-${d.id}`,
        name: `${d.name} (parcela ${d.nextInstallmentNo}/${d.installmentCount})`,
        amount: d.installmentValue,
        date: d.nextDueDate,
      });
    }
  }
  return items;
}

export async function setTransactionPaid(db: DB, id: string, paid: boolean): Promise<void> {
  await db.runAsync(`UPDATE transactions SET paid = ?, updated_at = ? WHERE id = ?`, [paid ? 1 : 0, nowISO(), id]);
}

export async function softDeleteTransaction(db: DB, id: string): Promise<void> {
  await db.runAsync(`UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?`, [nowISO(), nowISO(), id]);
}

// ---------------------------------------------------------------------------
// Upcoming (contas a vencer + parcelas de dívidas)
// ---------------------------------------------------------------------------

export async function getUpcoming(db: DB, limit = 6): Promise<UpcomingItem[]> {
  const today = ymd(dayjs());
  const since = ymd(dayjs().subtract(45, "day"));
  const txRows = await db.getAllAsync<any>(
    `SELECT * FROM transactions WHERE deleted_at IS NULL AND type = 'expense' AND paid = 0 AND date >= ? AND date >= ?
     ORDER BY date ASC LIMIT ?`,
    [today, since, limit],
  );
  const items: UpcomingItem[] = txRows.map((r) => ({
    key: `tx-${r.id}`,
    kind: "tx" as const,
    id: r.id,
    name: r.description,
    amount: r.amount,
    date: r.date,
    category: r.category,
    isDemo: !!r.is_demo,
  }));
  const debts = (await getDebts(db)).filter((d) => !d.completed);
  for (const d of debts) {
    items.push({
      key: `debt-${d.id}`,
      kind: "debt",
      id: d.id,
      name: `${d.name} (parcela ${d.nextInstallmentNo}/${d.installmentCount})`,
      amount: d.installmentValue,
      date: d.nextDueDate,
      category: d.category,
      isDemo: d.isDemo,
    });
  }
  items.sort((a, b) => a.date.localeCompare(b.date));
  return items.slice(0, limit);
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export async function getCategoryBreakdown(db: DB, month: string): Promise<CategorySlice[]> {
  const rows = await db.getAllAsync<{ c: string; s: number | null }>(
    `SELECT category AS c, SUM(amount) AS s FROM transactions
     WHERE deleted_at IS NULL AND type = 'expense' AND substr(date, 1, 7) = ? GROUP BY category ORDER BY s DESC`,
    [month],
  );
  const total = rows.reduce((acc, r) => acc + (r.s ?? 0), 0);
  if (total <= 0) return [];
  return rows.map((r) => ({
    category: r.c,
    total: round2(r.s ?? 0),
    pct: Math.round(((r.s ?? 0) / total) * 1000) / 10,
  }));
}

export async function getMonthlySeries(db: DB, months = 6): Promise<MonthPoint[]> {
  const rows = await db.getAllAsync<{ m: string; t: string; s: number | null }>(
    `SELECT substr(date, 1, 7) AS m, type AS t, SUM(amount) AS s
     FROM transactions WHERE deleted_at IS NULL GROUP BY m, t`,
  );
  const out: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const m = dayjs().subtract(i, "month").format("YYYY-MM");
    const inc = rows.find((r) => r.m === m && r.t === "income")?.s ?? 0;
    const exp = rows.find((r) => r.m === m && r.t === "expense")?.s ?? 0;
    out.push({ month: m, income: round2(inc), expense: round2(exp) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Debts
// ---------------------------------------------------------------------------

export async function getDebts(db: DB): Promise<Debt[]> {
  const rows = await db.getAllAsync<any>(`SELECT * FROM debts WHERE deleted_at IS NULL ORDER BY created_at ASC`);
  return rows.map(rowToDebt);
}

export async function saveDebt(db: DB, input: DebtInput & { id?: string }): Promise<string> {
  if (input.id) {
    await db.runAsync(
      `UPDATE debts SET name = ?, category = ?, installment_value = ?, installment_count = ?, next_due_date = ?, updated_at = ? WHERE id = ?`,
      [input.name, input.category, input.installmentValue, input.installmentCount, input.nextDueDate, nowISO(), input.id],
    );
    return input.id;
  }
  const id = randomId();
  await db.runAsync(
    `INSERT INTO debts (id, name, category, installment_value, installment_count, paid_installments, next_due_date, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
    [id, input.name, input.category, input.installmentValue, input.installmentCount, input.nextDueDate, input.isDemo ? 1 : 0, nowISO(), nowISO()],
  );
  return id;
}

/** Registers the next installment as paid: creates the expense transaction and advances the debt. */
export async function payInstallment(db: DB, debtId: string): Promise<{ n: number; done: boolean }> {
  const row = await db.getFirstAsync<any>(`SELECT * FROM debts WHERE id = ? AND deleted_at IS NULL`, [debtId]);
  if (!row) throw new Error("Dívida não encontrada");
  const debt = rowToDebt(row);
  if (debt.completed) return { n: debt.paidInstallments, done: true };
  const n = debt.paidInstallments + 1;
  await db.runAsync(
    `INSERT INTO transactions (id, type, description, amount, category, date, paid, reminder, debt_id, installment_no, is_demo, notes, created_at, updated_at)
     VALUES (?, 'expense', ?, ?, ?, ?, 1, 0, ?, ?, ?, '', ?, ?)`,
    [
      randomId(),
      `${debt.name} — Parcela ${n}/${debt.installmentCount}`,
      debt.installmentValue,
      debt.category,
      debt.nextDueDate,
      debt.id,
      n,
      debt.isDemo ? 1 : 0,
      nowISO(),
      nowISO(),
    ],
  );
  const nextDue = dayjs(debt.nextDueDate).add(1, "month").format("YYYY-MM-DD");
  await db.runAsync(`UPDATE debts SET paid_installments = ?, next_due_date = ?, updated_at = ? WHERE id = ?`, [
    n,
    nextDue,
    nowISO(),
    debtId,
  ]);
  return { n, done: n >= debt.installmentCount };
}

export async function softDeleteDebt(db: DB, id: string): Promise<void> {
  await db.runAsync(`UPDATE debts SET deleted_at = ?, updated_at = ? WHERE id = ?`, [nowISO(), nowISO(), id]);
}

// ---------------------------------------------------------------------------
// Demo data
// ---------------------------------------------------------------------------

export async function hasDemoData(db: DB): Promise<boolean> {
  const a = await db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM transactions WHERE is_demo = 1 AND deleted_at IS NULL`);
  const b = await db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM debts WHERE is_demo = 1 AND deleted_at IS NULL`);
  return (a?.c ?? 0) > 0 || (b?.c ?? 0) > 0;
}

export async function clearDemoData(db: DB): Promise<void> {
  await db.runAsync(`UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE is_demo = 1 AND deleted_at IS NULL`, [nowISO(), nowISO()]);
  await db.runAsync(`UPDATE debts SET deleted_at = ?, updated_at = ? WHERE is_demo = 1 AND deleted_at IS NULL`, [nowISO(), nowISO()]);
}

// ---------------------------------------------------------------------------
// Backup / restore (local files, 100% offline)
// ---------------------------------------------------------------------------

export async function exportBackup(db: DB): Promise<BackupFile> {
  const transactions = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM transactions`);
  const debts = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM debts`);
  return { app: "organiza-ai-backup", version: 1, exported_at: nowISO(), transactions, debts };
}

export function validateBackup(data: unknown): BackupFile {
  const d = data as BackupFile;
  if (!d || d.app !== "organiza-ai-backup" || !Array.isArray(d.transactions) || !Array.isArray(d.debts)) {
    throw new Error("Arquivo de backup inválido");
  }
  return d;
}

export async function importBackup(db: DB, data: BackupFile): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM transactions`);
    await db.runAsync(`DELETE FROM debts`);
    for (const t of data.transactions) {
      await db.runAsync(
        `INSERT OR REPLACE INTO transactions (id, type, description, amount, category, date, paid, reminder, debt_id, installment_no, is_demo, notes, deleted_at, created_at, updated_at, recurring, recur_group)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(t.id ?? randomId()),
          String(t.type ?? "expense"),
          String(t.description ?? ""),
          Number(t.amount ?? 0),
          String(t.category ?? "Outros"),
          String(t.date ?? ymd(dayjs())),
          Number(t.paid ?? 1) ? 1 : 0,
          Number(t.reminder ?? 0) ? 1 : 0,
          t.debt_id ? String(t.debt_id) : null,
          t.installment_no != null ? Number(t.installment_no) : null,
          Number(t.is_demo ?? 0) ? 1 : 0,
          String(t.notes ?? ""),
          t.deleted_at ? String(t.deleted_at) : null,
          String(t.created_at ?? nowISO()),
          String(t.updated_at ?? nowISO()),
          Number(t.recurring ?? 0) ? 1 : 0,
          t.recur_group ? String(t.recur_group) : null,
        ],
      );
    }
    for (const d of data.debts) {
      await db.runAsync(
        `INSERT OR REPLACE INTO debts (id, name, category, installment_value, installment_count, paid_installments, next_due_date, is_demo, deleted_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(d.id ?? randomId()),
          String(d.name ?? ""),
          String(d.category ?? "Outros"),
          Number(d.installment_value ?? 0),
          Number(d.installment_count ?? 1),
          Number(d.paid_installments ?? 0),
          String(d.next_due_date ?? ymd(dayjs())),
          Number(d.is_demo ?? 0) ? 1 : 0,
          d.deleted_at ? String(d.deleted_at) : null,
          String(d.created_at ?? nowISO()),
          String(d.updated_at ?? nowISO()),
        ],
      );
    }
  });
}
