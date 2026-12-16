import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import { useTabBottom } from "@/src/lib/layout";
import { formatBRL, formatDateBR, todayISO } from "@/src/lib/money";
import {
  useTransactions,
  useSetTransactionPaid,
  useDeleteTransaction,
  useStopRecurring,
} from "@/src/hooks/useFinance";
import { HomeHeader, Card, TxIcon, EmptyState, StatusPill, SectionHeader } from "@/src/components/chrome";
import { FilterChips } from "@/src/components/forms";
import { ActionSheet, ConfirmSheet } from "@/src/components/sheets";
import { useToast } from "@/src/components/toast";
import type { Tx } from "@/src/db/schema";

type Filter = "all" | "income" | "expense" | "pending";
const CHIPS: { value: Filter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "income", label: "Receitas" },
  { value: "expense", label: "Despesas" },
  { value: "pending", label: "Pendentes" },
];

export default function LancamentosScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBottom = useTabBottom();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<Filter>("all");
  const [sheetTx, setSheetTx] = useState<Tx | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Tx | null>(null);
  const [confirmStop, setConfirmStop] = useState<Tx | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const txs = useTransactions(
    filter === "pending"
      ? { status: "pending" }
      : filter === "all"
        ? {}
        : { type: filter === "income" ? "income" : "expense" },
  );
  const setPaid = useSetTransactionPaid();
  const deleteTx = useDeleteTransaction();
  const stopRecurring = useStopRecurring();

  const totals = useMemo(() => {
    const list = txs.data ?? [];
    const inc = list.filter((t) => t.type === "income").reduce((a, t) => a + t.amount, 0);
    const exp = list.filter((t) => t.type === "expense").reduce((a, t) => a + t.amount, 0);
    return { inc, exp };
  }, [txs.data]);

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries();
    setRefreshing(false);
  };

  const emptyForFilter: Record<Filter, { title: string; msg: string }> = {
    all: { title: "Nenhum lançamento", msg: "Registre sua primeira receita ou despesa." },
    income: { title: "Nenhuma receita", msg: "Registre salários, extras e outras entradas." },
    expense: { title: "Nenhuma despesa", msg: "Registre seus gastos para acompanhar o mês." },
    pending: { title: "Nada pendente", msg: "Todas as contas estão pagas. Muito bem!" },
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <HomeHeader subtitle="Cadastro de receitas e despesas" />

      <SectionHeader title="Meus lançamentos" actionLabel="+ Novo lançamento" onAction={() => router.push("/lancamento")} />
      <FilterChips items={CHIPS} value={filter} onChange={setFilter} testIDPrefix="filtro" />

      <View style={styles.totalsRow} testID="totais-filtro">
        <View style={styles.totalItem}>
          <Text style={styles.totalLabel}>Entradas</Text>
          <Text style={[styles.totalValue, { color: colors.income }]}>
            {formatBRL(totals.inc)}
          </Text>
        </View>
        <View style={styles.totalDivider} />
        <View style={styles.totalItem}>
          <Text style={styles.totalLabel}>Saídas</Text>
          <Text style={[styles.totalValue, { color: colors.expense }]}>
            {formatBRL(totals.exp)}
          </Text>
        </View>
      </View>

      <FlatList
        data={txs.data ?? []}
        keyExtractor={(t) => t.id}
        contentContainerStyle={{ paddingHorizontal: sp.lg, paddingBottom: tabBottom + sp.xl }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          txs.isLoading ? (
            <Card>
              <Text style={styles.emptyText}>Carregando...</Text>
            </Card>
          ) : (
            <Card>
              <EmptyState
                icon="list"
                title={emptyForFilter[filter].title}
                message={emptyForFilter[filter].msg}
                actionLabel="Novo lançamento"
                onAction={() => router.push("/lancamento")}
                testID="sem-lancamentos"
              />
            </Card>
          )
        }
        renderItem={({ item, index }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
            onPress={() => setSheetTx(item)}
            testID={`tx-row-${index}`}
          >
            <TxIcon category={item.category} type={item.type} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowDesc} numberOfLines={1}>
                {item.description}
              </Text>
              <Text style={styles.rowSub} numberOfLines={1}>
                {item.category} · {formatDateBR(item.date)}
              </Text>
              {item.recurring ? (
                <View style={styles.recurBadge} testID={`recorrente-${index}`}>
                  <Ionicons name="repeat" size={11} color={colors.brandSecondary} />
                  <Text style={styles.recurText}>Mensal</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: item.type === "income" ? colors.income : colors.onSurface }]}>
                {item.type === "income" ? "+" : "−"} {formatBRL(item.amount)}
              </Text>
              <StatusPill paid={item.paid} />
            </View>
          </Pressable>
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brand}
            colors={[colors.brand]}
            progressBackgroundColor={colors.surfaceSecondary}
          />
        }
      />

      <ActionSheet
        visible={!!sheetTx}
        onClose={() => setSheetTx(null)}
        title={sheetTx?.description ?? ""}
        subtitle={
          sheetTx
            ? `${sheetTx.type === "income" ? "Receita" : "Despesa"} · ${formatBRL(sheetTx.amount)} · ${formatDateBR(sheetTx.date)}`
            : undefined
        }
        actions={
          sheetTx
            ? [
                sheetTx.paid
                  ? {
                      key: "acao-estornar",
                      label: "Estornar pagamento",
                      icon: "refresh",
                      onPress: () =>
                        setPaid.mutate(
                          { id: sheetTx.id, paid: false },
                          { onSuccess: () => toast.show("Lançamento marcado como pendente") },
                        ),
                    }
                  : {
                      key: "acao-marcar-paga",
                      label: "Marcar como paga",
                      icon: "checkmark-circle",
                      onPress: () =>
                        setPaid.mutate(
                          { id: sheetTx.id, paid: true },
                          { onSuccess: () => toast.show("Lançamento marcado como pago") },
                        ),
                    },
                {
                  key: "acao-editar",
                  label: "Editar",
                  icon: "pencil",
                  onPress: () => router.push({ pathname: "/lancamento", params: { id: sheetTx.id } }),
                },
                ...(sheetTx.recurring && sheetTx.recurGroup
                  ? [
                      {
                        key: "acao-parar-repetir",
                        label: "Parar de repetir",
                        icon: "repeat" as const,
                        onPress: () => setConfirmStop(sheetTx),
                      },
                    ]
                  : []),
                {
                  key: "acao-excluir",
                  label: "Excluir",
                  icon: "trash",
                  destructive: true,
                  onPress: () => setConfirmDelete(sheetTx),
                },
              ]
            : []
        }
      />

      <ConfirmSheet
        visible={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Excluir lançamento?"
        message={`${confirmDelete?.description ?? ""} será removido permanentemente deste dispositivo.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          if (!confirmDelete) return;
          deleteTx.mutate(confirmDelete.id, {
            onSuccess: () => toast.show("Lançamento excluído"),
            onError: () => toast.show("Erro ao excluir", "error"),
          });
        }}
      />

      <ConfirmSheet
        visible={!!confirmStop}
        onClose={() => setConfirmStop(null)}
        title="Parar de repetir?"
        message={
          confirmStop && !confirmStop.paid && confirmStop.date > todayISO()
            ? `As pendências de ${formatDateBR(confirmStop.date)} em diante serão removidas, incluindo esta. O histórico permanece.`
            : `As ocorrências futuras pendentes de "${confirmStop?.description ?? ""}" serão removidas. O histórico já lançado permanece.`
        }
        confirmLabel="Parar de repetir"
        onConfirm={() => {
          if (!confirmStop) return;
          stopRecurring.mutate(
            {
              group: confirmStop.recurGroup!,
              fromDate: confirmStop.date,
              includeFromDate: !confirmStop.paid && confirmStop.date > todayISO(),
            },
            { onSuccess: () => toast.show("Repetição encerrada. Pendências futuras removidas") },
          );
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
  totalsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: sp.lg,
    marginTop: sp.md,
    marginBottom: sp.sm,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: rad.md,
    padding: sp.md,
  },
  totalItem: {
    flex: 1,
    alignItems: "center",
  },
  totalDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.divider,
  },
  totalLabel: {
    color: colors.muted,
    fontSize: 11,
    fontFamily: fonts.medium,
  },
  totalValue: {
    fontSize: 15,
    fontFamily: fonts.bold,
    marginTop: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: rad.md,
    padding: sp.md,
    marginTop: sp.sm,
  },
  rowDesc: {
    color: colors.onSurface,
    fontSize: 14,
    fontFamily: fonts.semiBold,
  },
  rowSub: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  rowRight: {
    alignItems: "flex-end",
    gap: 4,
  },
  recurBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    marginTop: 4,
    backgroundColor: alpha(colors.brand, 0.12),
    borderRadius: rad.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  recurText: {
    color: colors.brandSecondary,
    fontSize: 9.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.4,
  },
  rowValue: {
    fontSize: 14,
    fontFamily: fonts.bold,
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
