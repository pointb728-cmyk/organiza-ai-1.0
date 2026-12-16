import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import { useTabBottom } from "@/src/lib/layout";
import { formatBRL, currentMonth, shiftMonth, monthLabelLong, dueLabel, dayISO, todayISO } from "@/src/lib/money";
import {
  useMonthSummary,
  useTransactions,
  useDebts,
  useSetTransactionPaid,
  useDeleteTransaction,
  usePayInstallment,
} from "@/src/hooks/useFinance";
import { HomeHeader, Card, TxIcon, EmptyState, StatusPill } from "@/src/components/chrome";
import { ActionSheet, ConfirmSheet } from "@/src/components/sheets";
import { MonthGrid, type MarkKind } from "@/src/components/calendar-grid";import { useToast } from "@/src/components/toast";
import type { UpcomingItem } from "@/src/db/schema";

export default function CalendarioScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBottom = useTabBottom();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [month, setMonth] = useState(currentMonth());
  const [selected, setSelected] = useState<string | null>(null);
  const [sheetItem, setSheetItem] = useState<UpcomingItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<UpcomingItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const summary = useMonthSummary(month);
  const txs = useTransactions({ month });
  const debts = useDebts();
  const setPaid = useSetTransactionPaid();
  const deleteTx = useDeleteTransaction();
  const payInstallment = usePayInstallment();

  const marks = useMemo(() => {
    const m: Record<string, MarkKind[]> = {};
    for (const t of txs.data ?? []) {
      if (t.type !== "expense") continue;
      const kind: MarkKind = t.paid ? "paid" : "due";
      m[t.date] = [...(m[t.date] ?? []), kind];
    }
    return m;
  }, [txs.data]);

  const events = useMemo(() => {
    const list: UpcomingItem[] = (txs.data ?? [])
      .filter((t) => t.type === "expense")
      .map((t) => ({
        key: `tx-${t.id}`,
        kind: "tx" as const,
        id: t.id,
        name: t.description,
        amount: t.amount,
        date: t.date,
        category: t.category,
        isDemo: t.isDemo,
      }));
    for (const d of debts.data ?? []) {
      if (d.completed) continue;
      if (!d.nextDueDate.startsWith(month)) continue;
      list.push({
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
    list.sort((a, b) => a.date.localeCompare(b.date));
    return selected ? list.filter((e) => e.date === selected) : list;
  }, [txs.data, debts.data, month, selected]);

  const saldoMes = (summary.data?.income ?? 0) - (summary.data?.expense ?? 0);

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries();
    setRefreshing(false);
  };

  const markPaid = () => {
    if (!sheetItem) return;
    if (sheetItem.kind === "debt") {
      payInstallment.mutate(sheetItem.id, {
        onSuccess: (res) => toast.show(res.done ? "Dívida concluída!" : `Parcela ${res.n} registrada como paga`),
        onError: () => toast.show("Não foi possível registrar a parcela", "error"),
      });
    } else {
      setPaid.mutate(
        { id: sheetItem.id, paid: true },
        { onSuccess: () => toast.show("Conta marcada como paga"), onError: () => toast.show("Erro ao atualizar", "error") },
      );
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: tabBottom + sp.xl }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brand}
            colors={[colors.brand]}
            progressBackgroundColor={colors.surfaceSecondary}
          />
        }
      >
        <HomeHeader subtitle="Vencimentos, pagamentos e lembretes" />

        {/* Saldo do mês */}
        <Card style={{ marginHorizontal: sp.lg, marginBottom: sp.md }} testID="card-saldo-mes">
          <View style={styles.saldoRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.saldoLabel}>Saldo do mês</Text>
              <Text style={styles.saldoValue} testID="saldo-do-mes">
                {formatBRL(saldoMes)}
              </Text>
            </View>
            <View style={styles.saldoMini}>
              <View style={styles.miniRow}>
                <Ionicons name="arrow-up" size={13} color={colors.income} />
                <Text style={[styles.miniText, { color: colors.income }]}>{formatBRL(summary.data?.income ?? 0)}</Text>
              </View>
              <View style={styles.miniRow}>
                <Ionicons name="arrow-down" size={13} color={colors.expense} />
                <Text style={[styles.miniText, { color: colors.expense }]}>{formatBRL(summary.data?.expense ?? 0)}</Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Calendário */}
        <Card style={{ marginHorizontal: sp.lg }} testID="card-calendario">
          <View style={styles.monthNav}>
            <Pressable style={styles.monthBtn} onPress={() => setMonth((m) => shiftMonth(m, -1))} testID="cal-mes-anterior" hitSlop={8}>
              <Ionicons name="chevron-back" size={17} color={colors.onSurface} />
            </Pressable>
            <Text style={styles.monthLabel} testID="cal-mes-selecionado">
              {monthLabelLong(month)}
            </Text>
            <Pressable style={styles.monthBtn} onPress={() => setMonth((m) => shiftMonth(m, 1))} testID="cal-mes-seguinte" hitSlop={8}>
              <Ionicons name="chevron-forward" size={17} color={colors.onSurface} />
            </Pressable>
          </View>

          <MonthGrid
            month={month}
            selected={selected ?? undefined}
            onSelect={(iso) => setSelected(iso === selected ? null : iso)}
            marks={marks}
          />

          {/* Legenda */}
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.expense }]} />
              <Text style={styles.legendText}>Vencimento</Text>
            </View>
            <View style={styles.legendItem}>
              <Ionicons name="checkmark" size={12} color={colors.brand} />
              <Text style={styles.legendText}>Pago</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.today }]} />
              <Text style={styles.legendText}>Hoje</Text>
            </View>
          </View>

          {selected ? (
            <Pressable style={styles.clearSel} onPress={() => setSelected(null)} testID="limpar-selecao">
              <Text style={styles.clearSelText}>Mostrar mês inteiro</Text>
            </Pressable>
          ) : null}
        </Card>

        {/* Compromissos */}
        <View style={styles.eventsHeader}>
          <Text style={styles.eventsTitle} testID="compromissos-titulo">
            {selected ? `Compromissos de ${selected.split("-").reverse().slice(0, 2).join("/")}` : "Compromissos do mês"}
          </Text>
          <Text style={styles.eventsCount}>{events.length}</Text>
        </View>

        {events.length === 0 ? (
          <Card style={{ marginHorizontal: sp.lg }}>
            <EmptyState
              icon="calendar-clear"
              title="Nenhum compromisso"
              message={selected ? "Nenhuma conta ou lembrete neste dia." : "Nenhuma conta ou lembrete neste mês."}
              testID="sem-compromissos"
            />
          </Card>
        ) : (
          <Card style={{ marginHorizontal: sp.lg, paddingVertical: sp.xs }} testID="lista-compromissos">
            {events.map((e) => {
              const tx = e.kind === "tx" ? (txs.data ?? []).find((t) => t.id === e.id) : undefined;
              return (
                <Pressable key={e.key} style={styles.eventRow} onPress={() => setSheetItem(e)} testID={`compromisso-${e.name.split(" ")[0].toLowerCase()}`}>
                  <TxIcon category={e.category} type="expense" size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.eventName} numberOfLines={1}>
                      {e.name}
                    </Text>
                    <View style={styles.eventMeta}>
                      {tx ? <StatusPill paid={tx.paid} /> : null}
                      <Text style={[styles.eventDue, dueLabel(e.date).overdue && !tx?.paid && { color: colors.expense }]}>
                        {tx?.paid ? `Pago · ${e.date.split("-").reverse().slice(0, 2).join("/")}` : dueLabel(e.date).text}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.eventValue}>{formatBRL(e.amount)}</Text>
                </Pressable>
              );
            })}
          </Card>
        )}

        {/* Lembretes locais ativos (in-app) */}
        <Card style={{ marginHorizontal: sp.lg, marginTop: sp.lg }} testID="card-lembretes">
          <View style={styles.reminderRow}>
            <View style={[styles.reminderIcon, { backgroundColor: alpha(colors.brand, 0.13) }]}>
              <Ionicons name="notifications" size={18} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.reminderTitle}>Lembretes locais ativos</Text>
              <Text style={styles.reminderText}>Pendências aparecem aqui e no Início. Ative em Mais os avisos no celular um dia antes do vencimento.</Text>
            </View>
          </View>
        </Card>

        <View style={{ paddingHorizontal: sp.lg, marginTop: sp.lg }}>
          <Pressable
            style={styles.addBtn}
            onPress={() =>
              router.push({
                pathname: "/lancamento",
                params: {
                  type: "expense",
                  paid: "0",
                  date: selected ?? (month === currentMonth() ? todayISO() : dayISO(month, 1)),
                },
              })
            }
            testID="adicionar-compromisso"
          >
            <Ionicons name="add" size={19} color={colors.onBrandPrimary} />
            <Text style={styles.addBtnText}>Adicionar compromisso</Text>
          </Pressable>
        </View>

        <View style={{ height: tabBottom + 24 }} />
      </ScrollView>

      <ActionSheet
        visible={!!sheetItem}
        onClose={() => setSheetItem(null)}
        title={sheetItem?.kind === "debt" ? "Parcela de dívida" : sheetItem?.name ?? ""}
        subtitle={sheetItem ? `${formatBRL(sheetItem.amount)} · ${dueLabel(sheetItem.date).text}` : undefined}
        actions={
          sheetItem
            ? sheetItem.kind === "debt"
              ? [
                  { key: "acao-registrar-parcela", label: "Registrar parcela paga", icon: "checkmark-done", onPress: markPaid },
                  { key: "acao-ver-dividas", label: "Ver dívidas e parcelas", icon: "shield-checkmark", onPress: () => router.push("/dividas") },
                ]
              : [
                  { key: "acao-marcar-paga", label: "Marcar como paga", icon: "checkmark-circle", onPress: markPaid },
                  {
                    key: "acao-editar",
                    label: "Editar",
                    icon: "pencil",
                    onPress: () => router.push({ pathname: "/lancamento", params: { id: sheetItem.id } }),
                  },
                  {
                    key: "acao-excluir",
                    label: "Excluir",
                    icon: "trash",
                    destructive: true,
                    onPress: () => setConfirmDelete(sheetItem),
                  },
                ]
            : []
        }
      />

      <ConfirmSheet
        visible={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Excluir lançamento?"
        message={`${confirmDelete?.name ?? ""} será removido permanentemente deste dispositivo.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          if (!confirmDelete) return;
          deleteTx.mutate(confirmDelete.id, {
            onSuccess: () => toast.show("Lançamento excluído"),
            onError: () => toast.show("Erro ao excluir", "error"),
          });
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  saldoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
  },
  saldoLabel: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: fonts.semiBold,
  },
  saldoValue: {
    color: colors.onSurface,
    fontSize: 24,
    fontFamily: fonts.extraBold,
    marginTop: 2,
  },
  saldoMini: {
    alignItems: "flex-end",
    gap: 6,
  },
  miniRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  miniText: {
    fontSize: 12.5,
    fontFamily: fonts.bold,
  },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: sp.md,
  },
  monthBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  monthLabel: {
    color: colors.onSurface,
    fontSize: 14,
    fontFamily: fonts.bold,
    textTransform: "capitalize",
  },
  legend: {
    flexDirection: "row",
    justifyContent: "center",
    gap: sp.xl,
    marginTop: sp.md,
    paddingTop: sp.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    color: colors.muted,
    fontSize: 11,
    fontFamily: fonts.medium,
  },
  clearSel: {
    alignSelf: "center",
    marginTop: sp.sm,
    padding: 4,
  },
  clearSelText: {
    color: colors.brand,
    fontSize: 12,
    fontFamily: fonts.semiBold,
  },
  eventsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: sp.lg,
    marginTop: sp.xl,
    marginBottom: sp.md,
  },
  eventsTitle: {
    color: colors.onSurface,
    fontSize: 15.5,
    fontFamily: fonts.bold,
  },
  eventsCount: {
    color: colors.onSurfaceTertiary,
    fontSize: 12,
    fontFamily: fonts.bold,
    backgroundColor: colors.surfaceTertiary,
    borderRadius: rad.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    overflow: "hidden",
  },
  eventRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    paddingHorizontal: sp.md,
    paddingVertical: sp.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  eventName: {
    color: colors.onSurface,
    fontSize: 14,
    fontFamily: fonts.semiBold,
  },
  eventDue: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.regular,
  },
  eventMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  eventValue: {
    color: colors.onSurface,
    fontSize: 14,
    fontFamily: fonts.bold,
  },
  reminderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
  },
  reminderIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  reminderTitle: {
    color: colors.onSurface,
    fontSize: 14,
    fontFamily: fonts.bold,
  },
  reminderText: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: fonts.regular,
    marginTop: 2,
    lineHeight: 17,
  },
  addBtn: {
    height: 52,
    borderRadius: rad.md,
    backgroundColor: colors.brand,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: sp.sm,
  },
  addBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontFamily: fonts.bold,
  },
}));
