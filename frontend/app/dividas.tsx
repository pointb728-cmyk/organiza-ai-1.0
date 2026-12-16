import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import { formatBRL, formatDateBR } from "@/src/lib/money";
import { useDebts, usePayInstallment, useDeleteDebt } from "@/src/hooks/useFinance";
import { StackHeader, HeaderIconButton, Card, EmptyState, ProgressBar } from "@/src/components/chrome";
import { ConfirmSheet } from "@/src/components/sheets";
import { useToast } from "@/src/components/toast";
import type { Debt } from "@/src/db/schema";

type Tab = "ativas" | "concluidas" | "todas";

export default function DividasScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();

  const [tab, setTab] = useState<Tab>("ativas");
  const [confirmDelete, setConfirmDelete] = useState<Debt | null>(null);

  const debts = useDebts();
  const payInstallment = usePayInstallment();
  const deleteDebt = useDeleteDebt();

  const all = useMemo(() => debts.data ?? [], [debts.data]);
  const ativas = useMemo(() => all.filter((d) => !d.completed), [all]);
  const concluidas = useMemo(() => all.filter((d) => d.completed), [all]);
  const list = tab === "ativas" ? ativas : tab === "concluidas" ? concluidas : all;

  const restanteTotal = ativas.reduce((a, d) => a + d.remaining, 0);
  const pagoTotal = ativas.reduce((a, d) => a + d.paidTotal, 0);
  const totalGeral = restanteTotal + pagoTotal;

  const TABS: { value: Tab; label: string }[] = [
    { value: "ativas", label: `Ativas (${ativas.length})` },
    { value: "concluidas", label: `Concluídas (${concluidas.length})` },
    { value: "todas", label: "Todas" },
  ];

  const handlePay = (d: Debt) => {
    payInstallment.mutate(d.id, {
      onSuccess: (res) => toast.show(res.done ? "Dívida concluída!" : `Parcela ${res.n} de ${d.installmentCount} registrada`),
      onError: () => toast.show("Não foi possível registrar a parcela", "error"),
    });
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StackHeader
        title="Dívidas e Parcelas"
        subtitle="Progresso, parcelas pagas e valores restantes"
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        right={<HeaderIconButton icon="add" onPress={() => router.push("/divida")} testID="nova-divida" />}
      />

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + sp.xl }} showsVerticalScrollIndicator={false}>
        {/* Resumo */}
        {ativas.length > 0 ? (
          <Card style={{ marginHorizontal: sp.lg }} testID="card-resumo-dividas">
            <View style={styles.resumoRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.resumoLabel}>Restante total</Text>
                <Text style={styles.resumoValue} testID="dividas-restante-total">
                  {formatBRL(restanteTotal)}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.resumoLabel}>Já pago</Text>
                <Text style={[styles.resumoPaid, { color: colors.income }]}>{formatBRL(pagoTotal)}</Text>
              </View>
            </View>
            <ProgressBar pct={totalGeral > 0 ? (pagoTotal / totalGeral) * 100 : 0} />
          </Card>
        ) : null}

        {/* Abas */}
        <View style={styles.tabsRow}>
          {TABS.map((t) => {
            const active = t.value === tab;
            return (
              <Pressable key={t.value} style={styles.tabItem} onPress={() => setTab(t.value)} testID={`aba-dividas-${t.value}`}>
                <Text style={[styles.tabText, active && { color: colors.brand, fontFamily: fonts.bold }]}>{t.label}</Text>
                {active ? <View style={styles.tabBar} /> : null}
              </Pressable>
            );
          })}
        </View>

        {list.length === 0 ? (
          <Card style={{ marginHorizontal: sp.lg }}>
            <EmptyState
              icon="shield-checkmark"
              title={tab === "concluidas" ? "Nenhuma dívida concluída" : "Nenhuma dívida ativa"}
              message="Cadastre financiamentos e parcelamentos para acompanhar o progresso."
              actionLabel="Adicionar dívida"
              onAction={() => router.push("/divida")}
              testID="sem-dividas"
            />
          </Card>
        ) : (
          list.map((d) => (
            <Card key={d.id} style={{ marginHorizontal: sp.lg, marginBottom: sp.lg }} testID={`divida-${d.name.split(" ")[0].toLowerCase()}`}>
              <View style={styles.debtHeader}>
                <View style={[styles.debtIcon, { backgroundColor: alpha(colors.expense, 0.13) }]}>
                  <Ionicons name="card" size={18} color={colors.expense} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.debtName}>{d.name}</Text>
                  <Text style={styles.debtSub}>
                    {d.installmentCount} parcelas · {formatBRL(d.installmentValue)}
                  </Text>
                </View>
                <View style={[styles.statusPill, { backgroundColor: d.completed ? alpha(colors.brand, 0.15) : alpha(colors.warning, 0.14) }]} testID={d.completed ? "divida-concluida" : "divida-andamento"}>
                  <Text style={[styles.statusText, { color: d.completed ? colors.brandSecondary : colors.warning }]}>
                    {d.completed ? "Concluída" : "Em andamento"}
                  </Text>
                </View>
              </View>

              <View style={styles.progressRow}>
                <Text style={styles.progressLabel}>
                  Parcela atual: {d.nextInstallmentNo > d.installmentCount ? d.installmentCount : d.nextInstallmentNo}/{d.installmentCount}
                </Text>
                <Text style={[styles.progressPct, { color: colors.brandSecondary }]}>{d.pct}%</Text>
              </View>
              <ProgressBar pct={d.pct} />

              <View style={styles.debtInfo}>
                <View style={styles.debtInfoItem}>
                  <Ionicons name="calendar-clear" size={14} color={colors.muted} />
                  <Text style={styles.debtInfoText}>
                    {d.completed ? "Tudo pago" : `Próximo vencimento: ${formatDateBR(d.nextDueDate)}`}
                  </Text>
                </View>
                <View style={styles.debtInfoItem}>
                  <Ionicons name="cash" size={14} color={colors.muted} />
                  <Text style={styles.debtInfoText}>
                    Restam: <Text style={{ color: colors.expense, fontFamily: fonts.bold }}>{formatBRL(d.remaining)}</Text>
                  </Text>
                </View>
              </View>

              {!d.completed ? (
                <View style={styles.actionsRow}>
                  <Pressable style={styles.payBtn} onPress={() => handlePay(d)} testID={`marcar-paga-${d.id}`}>
                    <Ionicons name="checkmark-circle" size={17} color={colors.onBrandPrimary} />
                    <Text style={styles.payBtnText}>Marcar como paga</Text>
                  </Pressable>
                  <Pressable
                    style={styles.iconBtn}
                    onPress={() => router.push({ pathname: "/divida", params: { id: d.id } })}
                    testID={`editar-divida-${d.id}`}
                  >
                    <Ionicons name="pencil" size={17} color={colors.onSurface} />
                  </Pressable>
                  <Pressable style={[styles.iconBtn, styles.iconBtnDanger]} onPress={() => setConfirmDelete(d)} testID={`excluir-divida-${d.id}`}>
                    <Ionicons name="trash" size={17} color={colors.expense} />
                  </Pressable>
                </View>
              ) : (
                <View style={[styles.actionsRow, { justifyContent: "flex-end" }]}>
                  <Pressable style={[styles.iconBtn, styles.iconBtnDanger]} onPress={() => setConfirmDelete(d)} testID={`excluir-divida-${d.id}`}>
                    <Ionicons name="trash" size={17} color={colors.expense} />
                  </Pressable>
                </View>
              )}
            </Card>
          ))
        )}
      </ScrollView>

      <ConfirmSheet
        visible={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Excluir dívida?"
        message={`${confirmDelete?.name ?? ""} será removida. Os lançamentos das parcelas já pagas continuam no histórico.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          if (!confirmDelete) return;
          deleteDebt.mutate(confirmDelete.id, {
            onSuccess: () => toast.show("Dívida removida"),
            onError: () => toast.show("Erro ao remover", "error"),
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
  resumoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: sp.md,
  },
  resumoLabel: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.semiBold,
  },
  resumoValue: {
    color: colors.onSurface,
    fontSize: 24,
    fontFamily: fonts.extraBold,
    marginTop: 2,
  },
  resumoPaid: {
    fontSize: 14,
    fontFamily: fonts.bold,
    marginTop: 2,
  },
  tabsRow: {
    flexDirection: "row",
    paddingHorizontal: sp.lg,
    marginTop: sp.lg,
    marginBottom: sp.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    gap: sp.xl,
  },
  tabItem: {
    alignItems: "center",
    paddingBottom: sp.md,
  },
  tabText: {
    color: colors.muted,
    fontSize: 13,
    fontFamily: fonts.semiBold,
  },
  tabBar: {
    position: "absolute",
    bottom: -1,
    left: 0,
    right: 0,
    height: 2.5,
    borderRadius: rad.pill,
    backgroundColor: colors.brand,
  },
  debtHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    marginBottom: sp.lg,
  },
  debtIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  debtName: {
    color: colors.onSurface,
    fontSize: 15,
    fontFamily: fonts.bold,
  },
  debtSub: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  statusPill: {
    borderRadius: rad.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 10.5,
    fontFamily: fonts.bold,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: sp.sm,
  },
  progressLabel: {
    color: colors.onSurfaceSecondary,
    fontSize: 12.5,
    fontFamily: fonts.semiBold,
  },
  progressPct: {
    fontSize: 13,
    fontFamily: fonts.extraBold,
  },
  debtInfo: {
    marginTop: sp.md,
    gap: sp.sm,
  },
  debtInfoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.sm,
  },
  debtInfoText: {
    color: colors.onSurfaceTertiary,
    fontSize: 12.5,
    fontFamily: fonts.medium,
  },
  actionsRow: {
    flexDirection: "row",
    gap: sp.sm,
    marginTop: sp.lg,
  },
  payBtn: {
    flex: 1,
    height: 46,
    borderRadius: rad.md,
    backgroundColor: colors.brand,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: sp.sm,
  },
  payBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 13.5,
    fontFamily: fonts.bold,
  },
  iconBtn: {
    width: 46,
    height: 46,
    borderRadius: rad.md,
    backgroundColor: colors.surfaceTertiary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnDanger: {
    backgroundColor: alpha(colors.error, 0.1),
    borderColor: alpha(colors.error, 0.35),
  },
}));
