import dayjs from "dayjs";
import type { DB } from "./schema";

interface SeedTx {
  type: "income" | "expense";
  description: string;
  amount: number;
  category: string;
  date: string;
  paid: boolean;
  debtId?: string;
  installmentNo?: number;
}

const nowISO = () => new Date().toISOString();
const ymd = (d: dayjs.Dayjs) => d.format("YYYY-MM-DD");

/**
 * Seeds clearly-identified DEMO data on first launch so every screen and chart
 * is alive. All rows carry is_demo = 1 and can be removed in "Mais".
 * Relative to "today", so the app always shows upcoming bills and a live month.
 */
export async function seedDemoIfEmpty(db: DB): Promise<void> {
  const seeded = await db.getFirstAsync<any>(`SELECT value FROM meta WHERE key = 'seeded'`);
  if (seeded) return;
  const count = await db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM transactions`);
  if ((count?.c ?? 0) > 0) {
    await db.runAsync(`INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', '1')`);
    return;
  }

  const today = dayjs().startOf("day");
  const txs: SeedTx[] = [];
  const add = (t: SeedTx) => txs.push(t);

  for (let i = 5; i >= 0; i--) {
    const m = today.subtract(i, "month");
    const at = (day: number) => ymd(m.date(day));
    const isPast = (day: number) => m.date(day).isBefore(today) || m.date(day).isSame(today, "day");

    // Receitas
    add({ type: "income", description: "Salário", amount: 4800, category: "Salário", date: at(5), paid: isPast(5) });
    if (i === 2 || i === 4) {
      add({ type: "income", description: "Freelance — Projeto", amount: 650, category: "Extra", date: at(18), paid: true });
    }

    // Despesas fixas do mês
    add({ type: "expense", description: "Aluguel", amount: 780, category: "Moradia", date: at(19), paid: isPast(19) });
    add({ type: "expense", description: "Internet fibra", amount: 109.9, category: "Contas", date: at(5), paid: isPast(5) });
    add({ type: "expense", description: "Supermercado", amount: 598.4 - i * 22.5, category: "Alimentação", date: at(12), paid: isPast(12) });
    add({ type: "expense", description: "Combustível", amount: 220 + (i % 3) * 15, category: "Transporte", date: at(10), paid: isPast(10) });
    add({ type: "expense", description: "Streaming e apps", amount: 39.9, category: "Assinaturas", date: at(8), paid: isPast(8) });
    add({ type: "expense", description: "Cinema e passeios", amount: 60 + (i % 2) * 25.5, category: "Lazer", date: at(14), paid: isPast(14) });
    add({ type: "expense", description: "Farmácia", amount: 85.6, category: "Saúde", date: at(15), paid: isPast(15) });
    if (i % 2 === 1) add({ type: "expense", description: "Curso online", amount: 129, category: "Educação", date: at(20), paid: isPast(20) });
    if (i === 1 || i === 3) add({ type: "expense", description: "Roupas", amount: 189.9, category: "Compras", date: at(22), paid: isPast(22) });
  }

  // Dívidas com parcelamento
  const motoId = `demo-debt-moto`;
  const celId = `demo-debt-celular`;
  const motoDueDay = Math.min(23, today.daysInMonth());
  const celDueDay = Math.min(26, today.daysInMonth());

  for (let p = 1; p <= 10; p++) {
    add({
      type: "expense",
      description: `Financiamento da Moto — Parcela ${p}/24`,
      amount: 900,
      category: "Transporte",
      date: ymd(today.subtract(11 - p, "month").date(motoDueDay)),
      paid: true,
      debtId: motoId,
      installmentNo: p,
    });
  }
  for (let p = 1; p <= 4; p++) {
    add({
      type: "expense",
      description: `Parcelamento do Celular — Parcela ${p}/12`,
      amount: 270,
      category: "Contas",
      date: ymd(today.subtract(5 - p, "month").date(celDueDay)),
      paid: true,
      debtId: celId,
      installmentNo: p,
    });
  }

  // Conta avulsa pendente no fim do mês
  add({ type: "expense", description: "Presente de aniversário", amount: 150, category: "Compras", date: ymd(today.date(Math.min(28, today.daysInMonth()))), paid: false });

  await db.withTransactionAsync(async () => {
    for (const t of txs) {
      await db.runAsync(
        `INSERT INTO transactions (id, type, description, amount, category, date, paid, reminder, debt_id, installment_no, is_demo, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 1, '', ?, ?)`,
        [
          `demo-${t.description}-${t.date}-${Math.random().toString(36).slice(2, 8)}`,
          t.type,
          t.description,
          Math.round(t.amount * 100) / 100,
          t.category,
          t.date,
          t.paid ? 1 : 0,
          t.debtId ?? null,
          t.installmentNo ?? null,
          nowISO(),
          nowISO(),
        ],
      );
    }
    await db.runAsync(
      `INSERT OR REPLACE INTO debts (id, name, category, installment_value, installment_count, paid_installments, next_due_date, is_demo, created_at, updated_at)
       VALUES (?, 'Financiamento da Moto', 'Transporte', 900, 24, 10, ?, 1, ?, ?)`,
      [motoId, ymd(today.date(motoDueDay)), nowISO(), nowISO()],
    );
    await db.runAsync(
      `INSERT OR REPLACE INTO debts (id, name, category, installment_value, installment_count, paid_installments, next_due_date, is_demo, created_at, updated_at)
       VALUES (?, 'Parcelamento do Celular', 'Contas', 270, 12, 4, ?, 1, ?, ?)`,
      [celId, ymd(today.date(celDueDay)), nowISO(), nowISO()],
    );
    // Contas fixas de exemplo se repetem todo mês
    for (const desc of ["Salário", "Aluguel", "Internet fibra", "Streaming e apps"]) {
      await db.runAsync(
        `UPDATE transactions SET recurring = 1, recur_group = ? WHERE is_demo = 1 AND description = ? AND debt_id IS NULL`,
        [`demo-rec-${desc}`, desc],
      );
    }
    await db.runAsync(`INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', '1')`);
    await db.runAsync(`INSERT OR REPLACE INTO meta (key, value) VALUES ('demo_active', '1')`);
  });
}
