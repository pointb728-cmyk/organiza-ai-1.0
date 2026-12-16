import { Pressable, Text, View } from "react-native";
import { makeStyles, useTheme, fonts } from "@/src/theme";
import { daysInMonth, firstWeekdayOfMonth, dayISO } from "@/src/lib/money";

export type MarkKind = "due" | "paid";

/** Marks: ISO day → list of marker kinds to render as dots. */
export function MonthGrid({
  month,
  selected,
  onSelect,
  marks,
}: {
  month: string;
  selected?: string;
  onSelect?: (iso: string) => void;
  marks?: Record<string, MarkKind[]>;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const n = daysInMonth(month);
  const start = firstWeekdayOfMonth(month);
  const today = new Date();
  const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const cells: (number | null)[] = [];
  for (let i = 0; i < start; i++) cells.push(null);
  for (let d = 1; d <= n; d++) cells.push(d);

  return (
    <View testID="month-grid">
      <View style={styles.weekRow}>
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
          <Text key={d} style={styles.weekLabel}>
            {d}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((d, i) => {
          if (d === null) return <View key={`e${i}`} style={styles.cell} />;
          const iso = dayISO(month, d);
          const dayMarks = marks?.[iso] ?? [];
          const isToday = iso === todayISO;
          const isSel = iso === selected;
          return (
            <Pressable key={iso} onPress={() => onSelect?.(iso)} style={styles.cell} testID={`calendario-dia-${d}`}>
              <View
                style={[
                  styles.dayCircle,
                  isSel && { backgroundColor: colors.brand },
                  isToday && !isSel && { borderWidth: 1.5, borderColor: colors.today },
                ]}
              >
                <Text style={[styles.dayText, isSel && { color: colors.onBrandPrimary, fontFamily: fonts.bold }]}>
                  {d}
                </Text>
              </View>
              <View style={styles.dotsRow}>
                {dayMarks.slice(0, 3).map((k, j) => (
                  <View key={j} style={[styles.dot, { backgroundColor: k === "due" ? colors.expense : colors.brand }]} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  weekRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  weekLabel: {
    width: `${100 / 7}%`,
    textAlign: "center",
    color: colors.muted,
    fontSize: 10.5,
    fontFamily: fonts.semiBold,
    letterSpacing: 0.4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: {
    color: colors.onSurface,
    fontSize: 13,
    fontFamily: fonts.medium,
  },
  dotsRow: {
    flexDirection: "row",
    gap: 2,
    height: 4,
    marginTop: 1,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
}));
