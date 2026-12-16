import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import { useTabBottom } from "@/src/lib/layout";
import { formatBRL, currentMonth, shiftMonth, monthLabelLong, dueLabel } from "@/src/lib/money";
import {
  useBalance,
  useMonthSummary,
  useUpcoming,
  useDebts,
  useDemoActive,
  useSetTransactionPaid,
  useDeleteTransaction,
  usePayInstallment,
} from "@/src/hooks/useFinance";
import { HomeHeader, Card, SectionHeader, ProgressBar, TxIcon, EmptyState } from "@/src/components/chrome";
import { ActionSheet, ConfirmSheet } from "@/src/components/sheets";
import { useToast } from "@/src/components/toast";
import type { UpcomingItem } from "@/src/db/schema";

export default function InicioScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBottom = useTabBottom();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [month, setMonth] = useState(currentMonth());
  const [sheetItem, setSheetItem] = useState<UpcomingItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<UpcomingItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const balance = useBalance();
  const summary = useMonthSummary(month);
  const upcoming = useUpcoming();
  const debts = useDebts();
  const demoActive = useDemoActive();

  const setPaid = useSetTransactionPaid();
  const deleteTx = useDeleteTransaction();
  const payInstallment = usePayInstallment();

  const saldoPrevisto = (summary.data?.income ?? 0) - (summary.data?.expense ?? 0);
  const pct = summary.data
    ? summary.data.income > 0
      ? Math.round((summary.data.expense / summary.data.income) * 100)
      : summary.data.expense > 0
        ? 100
        : 0
    : 0;

  const activeDebts = useMemo(() => (debts.data ?? []).filter((d) => !d.completed), [debts.data]);
  const debtsRemaining = activeDebts.reduce((a, d) => a + d.remaining, 0);
  const debtsTotal = activeDebts.reduce((a, d) => a + d.totalAmount, 0);
  const debtsPaid = debtsTotal - debtsRemaining;

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries();
    setRefreshing(false);
  };

  const openItem = (item: UpcomingItem) => {
    if (item.kind === "debt") {
      setSheetItem(item);
    } else {
      setSheetItem(item);
    }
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
        <HomeHeader />

        {demoActive.data ? (
          <Pressable style={styles.demoBanner} onPress={() => router.push("/mais")} testID="demo-banner">
            <Ionicons name="flask" size={14} color={colors.info} />
            <Text style={styles.demoText}>Dados de demonstração ativos</Text>
            <Text style={styles.demoAction}>Gerenciar</Text>
          </Pressable>
        ) : null}

        {/* Saldo atual */}
        <Card style={styles.saldoCard} testID="card-saldo">
          <Text style={styles.saldoLabel}>Saldo atual</Text>
          <Text style={styles.saldoValue} testID="saldo-atual">
            {balance.isLoading ? "..." : formatBRL(balance.data ?? 0)}
          </Text>
          <Text style={styles.saldoCaption}>Somando apenas lançamentos pagos</Text>
          <View style={styles.saldoRow}>
            <View style={styles.miniStat}>
              <View style={[styles.miniIcon, { backgroundColor: alpha(colors.income, 0.14) }]}>
                <Ionicons name="arrow-up" size={15} color={colors.income} />
              </View>
              <View>
                <Text style={styles.miniLabel}>Receitas (mês)</Text>
                <Text style={[styles.miniValue, { color: colors.income }]} testID="receitas-mes">
                  {formatBRL(summary.data?.income ?? 0)}
                </Text>
              </View>
            </View>
            <View style={styles.miniStat}>
              <View style={[styles.miniIcon, { backgroundColor: alpha(colors.expense, 0.14) }]}>
                <Ionicons name="arrow-down" size={15} color={colors.expense} />
              </View>
              <View>
                <Text style={styles.miniLabel}>Despesas (mês)</Text>
                <Text style={[styles.miniValue, { color: colors.expense }]} testID="despesas-mes">
                  {formatBRL(summary.data?.expense ?? 0)}
                </Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Navegação de mês */}
        <View style={styles.monthNav}>
          <Pressable style={styles.monthBtn} onPress={() => setMonth((m) => shiftMonth(m, -1))} testID="mes-anterior" hitSlop={8}>
            <Ionicons name="chevron-back" size={18} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.monthLabel} testID="mes-selecionado">
            {monthLabelLong(month)}
          </Text>
          <Pressable style={styles.monthBtn} onPress={() => setMonth((m) => shiftMonth(m, 1))} testID="mes-seguinte" hitSlop={8}>
            <Ionicons name="chevron-forward" size={18} color={colors.onSurface} />
          </Pressable>
        </View>

        {/* Resumo do mês */}
        <Card testID="card-resumo-mes" style={{ marginHorizontal: sp.lg }}>
          <View style={styles.resumoHeader}>
            <Text style={styles.cardTitle}>Resumo do mês</Text>
            <Text style={[styles.pctText, { color: pct > 85 ? colors.expense : colors.brand }]} testID="pct-comprometido">
              {pct}% das receitas comprometidas
            </Text>
          </View>
          <ProgressBar pct={pct} color={pct > 85 ? colors.expense : colors.brand} />
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.income }]} />
              <Text style={styles.legendLabel}>Receitas</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.expense }]} />
              <Text style={styles.legendLabel}>Despesas</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.onSurface }]} />
              <Text style={styles.legendLabel}>Saldo previsto</Text>
            </View>
          </View>
          <View style={styles.legendValues}>
            <Text style={[styles.legendValue, { color: colors.income }]}>{formatBRL(summary.data?.income ?? 0)}</Text>
            <Text style={[styles.legendValue, { color: colors.expense }]}>{formatBRL(summary.data?.expense ?? 0)}</Text>
            <Text style={[styles.legendValue, { color: colors.onSurface }]} testID="saldo-previsto">
              {formatBRL(saldoPrevisto)}
            </Text>
          </View>
        </Card>

        {/* Minhas dívidas */}
        {activeDebts.length > 0 ? (
          <Pressable
            style={{ marginTop: sp.lg, marginHorizontal: sp.lg }}
            onPress={() => router.push("/dividas")}
            testID="card-dividas-resumo"
          >
            <Card>
              <View style={styles.resumoHeader}>
                <Text style={styles.cardTitle}>Minhas dívidas</Text>
                <Text style={styles.seeAll}>Ver detalhes</Text>
              </View>
              <Text style={styles.debtRemaining} testID="dividas-restante">
                Restam {formatBRL(debtsRemaining)}
              </Text>
              <Text style={styles.debtSub}>
                {activeDebts.length} {activeDebts.length === 1 ? "dívida ativa" : "dívidas ativas"} · {activeDebts.length === 1 ? "1 parcela" : `${activeDebts.length} parcelas`} por mês
              </Text>
              <View style={{ marginTop: sp.md }}>
                <ProgressBar pct={debtsTotal > 0 ? (debtsPaid / debtsTotal) * 100 : 0} />
              </View>
            </Card>
          </Pressable>
        ) : null}

        {/* Próximas contas */}
        <SectionHeader
          title={`Próximas contas${upcoming.data?.length ? ` (${upcoming.data.length})` : ""}`}
          actionLabel="Ver todas"
          onAction={() => router.push("/lancamentos")}
        />
        {upcoming.isLoading ? (
          <Card>
            <Text style={styles.emptyText}>Carregando...</Text>
          </Card>
        ) : (upcoming.data ?? []).length === 0 ? (
          <Card style={{ marginHorizontal: sp.lg }}>
            <EmptyState
              icon="checkmark-done"
              title="Tudo em dia!"
              message="Nenhuma conta pendente para os próximos dias."
              testID="sem-proximas-contas"
            />
          </Card>
        ) : (
          <Card style={{ marginHorizontal: sp.lg, paddingVertical: sp.sm }} testID="lista-proximas-contas">
            {(upcoming.data ?? []).map((item) => {
              const due = dueLabel(item.date);
              return (
                <Pressable key={item.key} style={styles.upcomingRow} onPress={() => openItem(item)} testID={`conta-${item.name.split(" ")[0].toLowerCase()}`}>
                  <TxIcon category={item.category} type="expense" size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.upcomingName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.upcomingDue, due.overdue && { color: colors.expense }]}>{due.text}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.upcomingValue}>{formatBRL(item.amount)}</Text>
                    {item.isDemo ? <Text style={styles.demoTag}>demo</Text> : null}
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                </Pressable>
              );
            })}
          </Card>
        )}

        <View style={{ height: tabBottom + 40 }} />
      </ScrollView>

      {/* FAB */}
      <Pressable
        style={[styles.fab, { bottom: tabBottom + 16 }]}
        onPress={() => router.push("/lancamento")}
        testID="fab-novo-lancamento"
      >
        <Ionicons name="add" size={20} color={colors.onBrandPrimary} />
        <Text style={styles.fabText}>Lançamento</Text>
      </Pressable>

      {/* Ações da conta */}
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
  demoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.sm,
    marginHorizontal: sp.lg,
    marginBottom: sp.md,
    backgroundColor: alpha(colors.info, 0.1),
    borderWidth: 1,
    borderColor: alpha(colors.info, 0.35),
    borderRadius: rad.md,
    paddingHorizontal: sp.md,
    paddingVertical: sp.sm,
  },
  demoText: {
    flex: 1,
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    fontFamily: fonts.semiBold,
  },
  demoAction: {
    color: colors.info,
    fontSize: 12,
    fontFamily: fonts.bold,
  },
  saldoCard: {
    marginHorizontal: sp.lg,
    marginBottom: sp.md,
  },
  saldoLabel: {
    color: colors.muted,
    fontSize: 12.5,
    fontFamily: fonts.semiBold,
    letterSpacing: 0.3,
  },
  saldoValue: {
    color: colors.onSurface,
    fontSize: 34,
    fontFamily: fonts.extraBold,
    marginTop: sp.xs,
    letterSpacing: -0.5,
  },
  saldoCaption: {
    color: colors.muted,
    fontSize: 11,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  saldoRow: {
    flexDirection: "row",
    gap: sp.md,
    marginTop: sp.lg,
  },
  miniStat: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: sp.sm,
    backgroundColor: colors.surfaceTertiary,
    borderRadius: rad.md,
    padding: sp.md,
  },
  miniIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  miniLabel: {
    color: colors.muted,
    fontSize: 10.5,
    fontFamily: fonts.medium,
  },
  miniValue: {
    fontSize: 14.5,
    fontFamily: fonts.bold,
    marginTop: 1,
  },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: sp.md,
    marginVertical: sp.md,
  },
  monthBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  monthLabel: {
    color: colors.onSurface,
    fontSize: 14.5,
    fontFamily: fonts.bold,
    textTransform: "capitalize",
    minWidth: 150,
    textAlign: "center",
  },
  resumoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: sp.md,
  },
  cardTitle: {
    color: colors.onSurface,
    fontSize: 15,
    fontFamily: fonts.bold,
  },
  pctText: {
    fontSize: 11.5,
    fontFamily: fonts.bold,
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: sp.lg,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendLabel: {
    color: colors.muted,
    fontSize: 11,
    fontFamily: fonts.medium,
  },
  legendValues: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  legendValue: {
    fontSize: 13,
    fontFamily: fonts.bold,
  },
  seeAll: {
    color: colors.brand,
    fontSize: 12,
    fontFamily: fonts.semiBold,
  },
  debtRemaining: {
    color: colors.onSurface,
    fontSize: 20,
    fontFamily: fonts.extraBold,
  },
  debtSub: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  upcomingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    paddingHorizontal: sp.md,
    paddingVertical: sp.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  upcomingName: {
    color: colors.onSurface,
    fontSize: 14,
    fontFamily: fonts.semiBold,
  },
  upcomingDue: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  upcomingValue: {
    color: colors.onSurface,
    fontSize: 14.5,
    fontFamily: fonts.bold,
  },
  demoTag: {
    color: colors.muted,
    fontSize: 9,
    fontFamily: fonts.semiBold,
    letterSpacing: 0.5,
    marginTop: 2,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
    fontFamily: fonts.regular,
    textAlign: "center",
    paddingVertical: sp.lg,
  },
  fab: {
    position: "absolute",
    right: sp.lg,
    height: 52,
    borderRadius: rad.pill,
    backgroundColor: colors.brand,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: sp.xl,
    shadowColor: colors.brand,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  fabText: {
    color: colors.onBrandPrimary,
    fontSize: 14.5,
    fontFamily: fonts.bold,
  },
}));
