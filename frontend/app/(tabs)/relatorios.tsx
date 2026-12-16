import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import { useTabBottom } from "@/src/lib/layout";
import { formatBRL, currentMonth, shiftMonth, monthLabelShort } from "@/src/lib/money";
import { useMonthSummary, useCategoryBreakdown, useMonthlySeries } from "@/src/hooks/useFinance";
import { HomeHeader, Card, EmptyState } from "@/src/components/chrome";
import { DonutChart, CompareBars, TrendChart, ChartLegend, type DonutSlice, type BarItem, type TrendPoint } from "@/src/components/charts";
import { categoryDef } from "@/src/lib/categories";

type Tab = "geral" | "categorias" | "evolucao";

export default function RelatoriosScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBottom = useTabBottom();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const chartWidth = Math.min(width - 64, 340);

  const [month, setMonth] = useState(currentMonth());
  const [tab, setTab] = useState<Tab>("geral");
  const [refreshing, setRefreshing] = useState(false);

  const summary = useMonthSummary(month);
  const cats = useCategoryBreakdown(month);
  const series = useMonthlySeries(6);

  const saldoMes = (summary.data?.income ?? 0) - (summary.data?.expense ?? 0);
  const hasData = (summary.data?.income ?? 0) > 0 || (summary.data?.expense ?? 0) > 0;

  const slices: DonutSlice[] = useMemo(() => {
    const list = cats.data ?? [];
    const top = list.slice(0, 5).map((c) => ({
      label: c.category,
      value: c.total,
      color: categoryDef(c.category, "expense").color,
    }));
    const rest = list.slice(5).reduce((a, c) => a + c.total, 0);
    if (rest > 0) top.push({ label: "Outros", value: rest, color: colors.muted });
    return top;
  }, [cats.data, colors.muted]);

  const prevMonth = series.data?.[series.data.length - 2];
  const curMonthPoint = series.data?.[series.data.length - 1];

  const insights = useMemo(() => {
    const out: { icon: "checkmark-circle" | "alert-circle" | "information-circle" | "bulb"; color: string; text: string }[] = [];
    const cur = curMonthPoint?.expense ?? 0;
    const prev = prevMonth?.expense ?? 0;
    if (prev > 0 && cur > 0) {
      const delta = ((cur - prev) / prev) * 100;
      if (delta <= 0) {
        out.push({ icon: "checkmark-circle", color: colors.income, text: `Você reduziu seus gastos em ${Math.abs(delta).toFixed(1).replace(".", ",")}% em relação ao mês anterior.` });
      } else {
        out.push({ icon: "alert-circle", color: colors.expense, text: `Seus gastos aumentaram ${delta.toFixed(1).replace(".", ",")}% em relação ao mês anterior.` });
      }
    }
    const top = (cats.data ?? [])[0];
    if (top && (summary.data?.expense ?? 0) > 0) {
      out.push({ icon: "information-circle", color: colors.info, text: `A categoria ${top.category} representa ${top.pct.toFixed(1).replace(".", ",")}% dos seus gastos.` });
    }
    if (saldoMes !== 0) {
      out.push({
        icon: saldoMes > 0 ? "checkmark-circle" : "alert-circle",
        color: saldoMes > 0 ? colors.income : colors.expense,
        text: saldoMes > 0 ? `Seu saldo do mês foi positivo em ${formatBRL(saldoMes)}.` : `Seu saldo do mês foi negativo em ${formatBRL(Math.abs(saldoMes))}.`,
      });
    }
    if (top && top.total > 0) {
      out.push({ icon: "bulb", color: colors.warning, text: `Dica: reduzir 20% dos gastos em ${top.category} liberaria ${formatBRL(top.total * 0.2)} por mês.` });
    }
    return out;
  }, [cats.data, summary.data, saldoMes, curMonthPoint, prevMonth, colors]);

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries();
    setRefreshing(false);
  };

  const trendPoints: TrendPoint[] = useMemo(
    () =>
      (series.data ?? []).map((p) => ({
        label: monthLabelShort(p.month).split("/")[0],
        income: p.income,
        expense: p.expense,
      })),
    [series.data],
  );

  const TABS: { value: Tab; label: string }[] = [
    { value: "geral", label: "Visão Geral" },
    { value: "categorias", label: "Categorias" },
    { value: "evolucao", label: "Evolução" },
  ];

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: tabBottom + sp.xl }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor={colors.surfaceSecondary} />
        }
      >
        <HomeHeader subtitle="Análises e resultados da sua vida financeira" />

        {/* Mês + abas */}
        <View style={styles.monthNav}>
          <Pressable style={styles.monthBtn} onPress={() => setMonth((m) => shiftMonth(m, -1))} testID="rel-mes-anterior" hitSlop={8}>
            <Ionicons name="chevron-back" size={16} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.monthLabel} testID="rel-mes-selecionado">
            {monthLabelShort(month)}
          </Text>
          <Pressable style={styles.monthBtn} onPress={() => setMonth((m) => shiftMonth(m, 1))} testID="rel-mes-seguinte" hitSlop={8}>
            <Ionicons name="chevron-forward" size={16} color={colors.onSurface} />
          </Pressable>
        </View>

        <View style={styles.tabsRow}>
          {TABS.map((t) => {
            const active = t.value === tab;
            return (
              <Pressable key={t.value} style={styles.tabItem} onPress={() => setTab(t.value)} testID={`aba-${t.value}`}>
                <Text style={[styles.tabText, active && { color: colors.brand, fontFamily: fonts.bold }]}>{t.label}</Text>
                {active ? <View style={styles.tabBar} /> : null}
              </Pressable>
            );
          })}
        </View>

        {!hasData && !cats.isLoading ? (
          <Card style={{ marginHorizontal: sp.lg }}>
            <EmptyState
              icon="stats-chart"
              title="Sem dados suficientes"
              message="Cadastre lançamentos para ver relatórios e gráficos deste mês."
              testID="sem-relatorios"
            />
          </Card>
        ) : null}

        {/* -------------------------------------------------- Visão geral */}
        {tab === "geral" && hasData ? (
          <>
            <Card style={styles.card} testID="card-comparativo">
              <Text style={styles.cardTitle}>Comparativo mensal</Text>
              {prevMonth ? (
                <>
                  <View style={styles.deltaRow}>
                    <Text style={styles.deltaLabel}>Despesas · mês anterior vs. atual</Text>
                    {(() => {
                      const delta = prevMonth.expense > 0 ? ((curMonthPoint!.expense - prevMonth.expense) / prevMonth.expense) * 100 : 0;
                      const good = delta <= 0;
                      return (
                        <View style={[styles.deltaPill, { backgroundColor: good ? alpha(colors.income, 0.14) : alpha(colors.expense, 0.14) }]} testID="delta-comparativo">
                          <Ionicons name={good ? "trending-down" : "trending-up"} size={13} color={good ? colors.income : colors.expense} />
                          <Text style={[styles.deltaText, { color: good ? colors.income : colors.expense }]}>
                            {delta > 0 ? "+" : ""}
                            {delta.toFixed(1).replace(".", ",")}%
                          </Text>
                        </View>
                      );
                    })()}
                  </View>
                  <CompareBars
                    items={
                      [
                        { label: monthLabelShort(prevMonth.month), value: prevMonth.expense, formatted: formatBRL(prevMonth.expense), color: alpha(colors.muted, 0.55) },
                        { label: monthLabelShort(curMonthPoint!.month), value: curMonthPoint!.expense, formatted: formatBRL(curMonthPoint!.expense), color: colors.brand },
                      ] as BarItem[]
                    }
                  />
                </>
              ) : null}
            </Card>

            <Card style={styles.card} testID="card-receitas-despesas">
              <Text style={styles.cardTitle}>Receitas x Despesas</Text>
              <CompareBars
                items={[
                  { label: "Receitas", value: summary.data?.income ?? 0, formatted: formatBRL(summary.data?.income ?? 0), color: colors.income },
                  { label: "Despesas", value: summary.data?.expense ?? 0, formatted: formatBRL(summary.data?.expense ?? 0), color: colors.expense },
                ]}
              />
              <View style={styles.saldoRow}>
                <Text style={styles.saldoLabel}>Saldo do mês</Text>
                <Text style={[styles.saldoValue, { color: saldoMes >= 0 ? colors.income : colors.expense }]} testID="rel-saldo-mes">
                  {saldoMes >= 0 ? "+" : "−"} {formatBRL(Math.abs(saldoMes))}
                </Text>
              </View>
            </Card>

            <Card style={styles.card} testID="card-insights">
              <Text style={styles.cardTitle}>Insights financeiros</Text>
              <View style={{ marginTop: sp.md, gap: sp.md }}>
                {insights.map((i, idx) => (
                  <View key={idx} style={styles.insightRow} testID={`insight-${idx}`}>
                    <View style={[styles.insightIcon, { backgroundColor: alpha(i.color, 0.13) }]}>
                      <Ionicons name={i.icon} size={15} color={i.color} />
                    </View>
                    <Text style={styles.insightText}>{i.text}</Text>
                  </View>
                ))}
              </View>
            </Card>
          </>
        ) : null}

        {/* -------------------------------------------------- Categorias */}
        {tab === "categorias" ? (
          <Card style={styles.card} testID="card-categorias">
            <Text style={styles.cardTitle}>Gastos por categoria</Text>
            {(cats.data ?? []).length === 0 ? (
              <EmptyState icon="pie-chart" title="Nenhuma despesa" message="Registre despesas neste mês para ver o gráfico." />
            ) : (
              <>
                <DonutChart slices={slices} centerTitle="Total do mês" centerValue={formatBRL(summary.data?.expense ?? 0)} />
                <View style={{ marginTop: sp.xl, gap: sp.md }}>
                  {(cats.data ?? []).map((c) => {
                    const def = categoryDef(c.category, "expense");
                    return (
                      <View key={c.category} style={styles.catRow} testID={`categoria-rel-${c.category.toLowerCase()}`}>
                        <View style={[styles.catDot, { backgroundColor: def.color }]} />
                        <Text style={styles.catName}>{c.category}</Text>
                        <Text style={styles.catPct}>{c.pct.toFixed(1).replace(".", ",")}%</Text>
                        <Text style={styles.catValue}>{formatBRL(c.total)}</Text>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </Card>
        ) : null}

        {/* -------------------------------------------------- Evolução */}
        {tab === "evolucao" ? (
          <Card style={styles.card} testID="card-evolucao">
            <Text style={styles.cardTitle}>Evolução (6 meses)</Text>
            <ChartLegend
              items={[
                { label: "Receitas", color: colors.income },
                { label: "Despesas", color: colors.expense },
              ]}
            />
            <TrendChart points={trendPoints} width={chartWidth} />
            <View style={{ marginTop: sp.lg, gap: sp.sm }}>
              {(series.data ?? []).slice().reverse().map((p) => (
                <View key={p.month} style={styles.evoRow} testID={`evo-${p.month}`}>
                  <Text style={styles.evoMonth}>{monthLabelShort(p.month)}</Text>
                  <Text style={[styles.evoValue, { color: colors.income }]}>{formatBRL(p.income)}</Text>
                  <Text style={[styles.evoValue, { color: colors.expense }]}>{formatBRL(p.expense)}</Text>
                  <Text style={[styles.evoValue, { color: p.income - p.expense >= 0 ? colors.onSurface : colors.expense }]}>
                    {formatBRL(p.income - p.expense)}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: sp.md,
    marginTop: sp.sm,
    marginBottom: sp.md,
  },
  monthBtn: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  monthLabel: {
    color: colors.onSurface,
    fontSize: 14,
    fontFamily: fonts.bold,
  },
  tabsRow: {
    flexDirection: "row",
    paddingHorizontal: sp.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    marginBottom: sp.lg,
    gap: sp.xl,
  },
  tabItem: {
    alignItems: "center",
    paddingBottom: sp.md,
  },
  tabText: {
    color: colors.muted,
    fontSize: 13.5,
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
  card: {
    marginHorizontal: sp.lg,
    marginBottom: sp.lg,
  },
  cardTitle: {
    color: colors.onSurface,
    fontSize: 15,
    fontFamily: fonts.bold,
  },
  deltaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: sp.sm,
    marginBottom: sp.md,
  },
  deltaLabel: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.medium,
    flex: 1,
  },
  deltaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: rad.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  deltaText: {
    fontSize: 12,
    fontFamily: fonts.bold,
  },
  saldoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: sp.lg,
    paddingTop: sp.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  saldoLabel: {
    color: colors.muted,
    fontSize: 12.5,
    fontFamily: fonts.medium,
  },
  saldoValue: {
    fontSize: 16,
    fontFamily: fonts.extraBold,
  },
  insightRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: sp.md,
  },
  insightIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  insightText: {
    flex: 1,
    color: colors.onSurfaceSecondary,
    fontSize: 12.5,
    fontFamily: fonts.medium,
    lineHeight: 18,
  },
  catRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
  },
  catDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  catName: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 13.5,
    fontFamily: fonts.semiBold,
  },
  catPct: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: fonts.semiBold,
    width: 52,
    textAlign: "right",
  },
  catValue: {
    color: colors.onSurface,
    fontSize: 13.5,
    fontFamily: fonts.bold,
    width: 96,
    textAlign: "right",
  },
  evoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  evoMonth: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: fonts.semiBold,
    width: 76,
  },
  evoValue: {
    fontSize: 12.5,
    fontFamily: fonts.semiBold,
    flex: 1,
    textAlign: "right",
  },
}));
