import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Q from "@/src/db/queries";
import type { BackupFile, DebtInput, TxInput } from "@/src/db/schema";
import type { TxFilter } from "@/src/db/queries";
import { getDb } from "@/src/db/schema";
import { syncReminders } from "@/src/lib/reminders";

export const qk = {
  balance: ["balance"] as const,
  month: (m: string) => ["month", m] as const,
  upcoming: ["upcoming"] as const,
  txs: (f: string) => ["txs", f] as const,
  tx: (id: string) => ["tx", id] as const,
  cats: (m: string) => ["cats", m] as const,
  series: ["series"] as const,
  debts: ["debts"] as const,
  demo: ["demo"] as const,
};

function useInvalidateAll() {
  const qc = useQueryClient();
  return useCallback(() => {
    qc.invalidateQueries();
    syncReminders();
  }, [qc]);
}

export function useStopRecurring() {
  const inv = useInvalidateAll();
  return useMutation({
    mutationFn: async (p: { group: string; fromDate: string; includeFromDate?: boolean }) =>
      Q.stopRecurring(await getDb(), p.group, p.fromDate, p.includeFromDate ?? false),
    onSuccess: inv,
  });
}

export function useBalance() {
  return useQuery({ queryKey: qk.balance, queryFn: async () => Q.getBalance(await getDb()) });
}

export function useMonthSummary(month: string) {
  return useQuery({ queryKey: qk.month(month), queryFn: async () => Q.getMonthSummary(await getDb(), month) });
}

export function useUpcoming() {
  return useQuery({ queryKey: qk.upcoming, queryFn: async () => Q.getUpcoming(await getDb()) });
}

export function useTransactions(filter: TxFilter) {
  const key = JSON.stringify(filter);
  return useQuery({ queryKey: qk.txs(key), queryFn: async () => Q.getTransactions(await getDb(), filter) });
}

export function useTransaction(id: string) {
  return useQuery({
    queryKey: qk.tx(id),
    enabled: !!id,
    queryFn: async () => Q.getTransactionById(await getDb(), id),
  });
}

export function useCategoryBreakdown(month: string) {
  return useQuery({ queryKey: qk.cats(month), queryFn: async () => Q.getCategoryBreakdown(await getDb(), month) });
}

export function useMonthlySeries(months = 6) {
  return useQuery({ queryKey: qk.series, queryFn: async () => Q.getMonthlySeries(await getDb(), months) });
}

export function useDebts() {
  return useQuery({ queryKey: qk.debts, queryFn: async () => Q.getDebts(await getDb()) });
}

export function useDemoActive() {
  return useQuery({ queryKey: qk.demo, queryFn: async () => Q.hasDemoData(await getDb()) });
}

// ------------------------------ mutations ----------------------------------

export function useSaveTransaction() {
  const inv = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: TxInput & { id?: string }) => Q.saveTransaction(await getDb(), input),
    onSuccess: inv,
  });
}

export function useSetTransactionPaid() {
  const inv = useInvalidateAll();
  return useMutation({
    mutationFn: async (p: { id: string; paid: boolean }) => Q.setTransactionPaid(await getDb(), p.id, p.paid),
    onSuccess: inv,
  });
}

export function useDeleteTransaction() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: async (id: string) => Q.softDeleteTransaction(await getDb(), id), onSuccess: inv });
}

export function useSaveDebt() {
  const inv = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: DebtInput & { id?: string }) => Q.saveDebt(await getDb(), input),
    onSuccess: inv,
  });
}

export function usePayInstallment() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: async (debtId: string) => Q.payInstallment(await getDb(), debtId), onSuccess: inv });
}

export function useDeleteDebt() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: async (id: string) => Q.softDeleteDebt(await getDb(), id), onSuccess: inv });
}

export function useClearDemo() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: async () => Q.clearDemoData(await getDb()), onSuccess: inv });
}

export function useImportBackup() {
  const inv = useInvalidateAll();
  return useMutation({
    mutationFn: async (data: BackupFile) => {
      const db = await getDb();
      await Q.importBackup(db, data);
      await Q.generateRecurring(db);
    },
    onSuccess: inv,
  });
}
