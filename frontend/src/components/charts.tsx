import { Text, View } from "react-native";
import Svg, { Path, Circle, Defs, LinearGradient, Stop, Line } from "react-native-svg";
import { makeStyles, useTheme, spacing as sp, fonts } from "@/src/theme";

// ------------------------------------------------------------------- Donut

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function slicePath(cx: number, cy: number, ro: number, ri: number, a0: number, a1: number) {
  const p0 = polar(cx, cy, ro, a0);
  const p1 = polar(cx, cy, ro, a1);
  const q1 = polar(cx, cy, ri, a1);
  const q0 = polar(cx, cy, ri, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${p0.x} ${p0.y} A ${ro} ${ro} 0 ${large} 1 ${p1.x} ${p1.y} L ${q1.x} ${q1.y} A ${ri} ${ri} 0 ${large} 0 ${q0.x} ${q0.y} Z`;
}

export function DonutChart({
  slices,
  size = 210,
  centerTitle,
  centerValue,
}: {
  slices: DonutSlice[];
  size?: number;
  centerTitle: string;
  centerValue: string;
}) {
  const styles = useStyles();
  const total = slices.reduce((a, s) => a + s.value, 0);
  if (total <= 0) return null;
  const cx = size / 2;
  const cy = size / 2;
  const ro = size / 2 - 4;
  const ri = ro - 26;
  const gap = 2;
  let acc = 0;
  const paths = slices
    .filter((s) => s.value > 0)
    .map((s) => {
      const a0 = (acc / total) * 360 + gap / 2;
      acc += s.value;
      const a1 = (acc / total) * 360 - gap / 2;
      return { path: slicePath(cx, cy, ro, ri, a0, Math.max(a1, a0 + 1)), color: s.color };
    });
  return (
    <View style={{ width: size, height: size, alignSelf: "center" }} testID="donut-chart">
      <Svg width={size} height={size}>
        {paths.map((p, i) => (
          <Path key={i} d={p.path} fill={p.color} />
        ))}
        <Circle cx={cx} cy={cy} r={(ro + ri) / 2 - 2} fill="none" />
      </Svg>
      <View style={styles.donutCenter} pointerEvents="none">
        <Text style={styles.donutCenterTitle}>{centerTitle}</Text>
        <Text style={styles.donutCenterValue}>{centerValue}</Text>
      </View>
    </View>
  );
}

// ------------------------------------------------------------- Compare bars

export interface BarItem {
  label: string;
  value: number;
  formatted: string;
  color: string;
}

export function CompareBars({ items, height = 140 }: { items: BarItem[]; height?: number }) {
  const styles = useStyles();
  const max = Math.max(...items.map((i) => i.value), 0.01);
  return (
    <View style={styles.barsRow} testID="compare-bars">
      {items.map((it) => (
        <View key={it.label} style={styles.barCol}>
          <Text style={[styles.barValue, { color: it.color }]} numberOfLines={1}>
            {it.formatted}
          </Text>
          <View style={[styles.barTrack, { height }]}>
            <View
              style={{
                height: `${Math.max((it.value / max) * 100, 3)}%`,
                width: 46,
                borderRadius: 10,
                backgroundColor: it.color,
              }}
            />
          </View>
          <Text style={styles.barLabel}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

// --------------------------------------------------------------- Trend line

export interface TrendPoint {
  label: string;
  income: number;
  expense: number;
}

export function TrendChart({ points, width, height = 190 }: { points: TrendPoint[]; width: number; height?: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  if (points.length < 2 || width <= 0) return null;
  const padL = 10;
  const padR = 10;
  const padT = 14;
  const padB = 10;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const max = Math.max(...points.flatMap((p) => [p.income, p.expense]), 0.01);
  const px = (i: number) => padL + (i / (points.length - 1)) * innerW;
  const py = (v: number) => padT + (1 - v / max) * innerH;
  const line = (key: "income" | "expense") =>
    points.map((p, i) => `${i === 0 ? "M" : "L"} ${px(i).toFixed(1)} ${py(p[key]).toFixed(1)}`).join(" ");
  const area =
    line("expense") +
    ` L ${px(points.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${px(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  return (
    <View testID="trend-chart">
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="gradExpense" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.expense} stopOpacity="0.28" />
            <Stop offset="1" stopColor={colors.expense} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <Line
            key={f}
            x1={padL}
            x2={width - padR}
            y1={padT + innerH * f}
            y2={padT + innerH * f}
            stroke={colors.divider}
            strokeWidth="1"
            strokeDasharray="4 6"
          />
        ))}
        <Path d={area} fill="url(#gradExpense)" />
        <Path d={line("income")} fill="none" stroke={colors.income} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={line("expense")} fill="none" stroke={colors.expense} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <Circle key={`e${i}`} cx={px(i)} cy={py(p.expense)} r="3.5" fill={colors.expense} />
        ))}
        {points.map((p, i) => (
          <Circle key={`i${i}`} cx={px(i)} cy={py(p.income)} r="3.5" fill={colors.income} />
        ))}
      </Svg>
      <View style={styles.trendLabels}>
        {points.map((p) => (
          <Text key={p.label} style={styles.trendLabel}>
            {p.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function ChartLegend({ items }: { items: { label: string; color: string }[] }) {
  const styles = useStyles();
  return (
    <View style={styles.legendRow}>
      {items.map((i) => (
        <View key={i.label} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: i.color }]} />
          <Text style={styles.legendText}>{i.label}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  donutCenter: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  donutCenterTitle: {
    color: colors.muted,
    fontSize: 11,
    fontFamily: fonts.medium,
  },
  donutCenterValue: {
    color: colors.onSurface,
    fontSize: 17,
    fontFamily: fonts.extraBold,
    marginTop: 2,
  },
  barsRow: {
    flexDirection: "row",
    paddingHorizontal: sp.sm,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
  },
  barTrack: {
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  barValue: {
    fontSize: 13,
    fontFamily: fonts.bold,
    marginBottom: sp.sm,
  },
  barLabel: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: fonts.semiBold,
    marginTop: sp.sm,
  },
  trendLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    marginTop: -6,
  },
  trendLabel: {
    color: colors.muted,
    fontSize: 10.5,
    fontFamily: fonts.semiBold,
    width: `${100 / 6}%`,
    textAlign: "center",
  },
  legendRow: {
    flexDirection: "row",
    gap: sp.lg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: sp.md,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: colors.onSurfaceTertiary,
    fontSize: 12,
    fontFamily: fonts.medium,
  },
}));
