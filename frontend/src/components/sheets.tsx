import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import Ionicons from "@react-native-vector-icons/ionicons";
import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import type { IconName } from "@/src/lib/categories";
import { categoriesFor } from "@/src/lib/categories";
import { MonthGrid } from "./calendar-grid";
import { PrimaryButton } from "./forms";
import type { TxType } from "@/src/db/schema";

/** Opens/closes a BottomSheetModal from a boolean; never dismisses a sheet that was not presented. */
function usePresent(
  ref: React.RefObject<BottomSheetModal | null>,
  visible: boolean,
  onClose: () => void,
  onOpen?: () => void,
) {
  const shown = useRef(false);
  // Sheet already closed itself (backdrop / pan-down): mark it hidden so we never call dismiss() on a closed modal.
  const handleDismiss = () => {
    shown.current = false;
    onClose();
  };
  useEffect(() => {
    if (visible) {
      onOpen?.();
      ref.current?.present();
      shown.current = true;
    } else if (shown.current) {
      ref.current?.dismiss();
      shown.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  return handleDismiss;
}

// ------------------------------------------------------------ Action sheet

export interface SheetAction {
  key: string;
  label: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean;
}

export function ActionSheet({
  visible,
  onClose,
  title,
  subtitle,
  actions,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  actions: SheetAction[];
}) {
  const ref = useRef<BottomSheetModal>(null);
  const styles = useStyles();
  const { colors } = useTheme();

  const handleDismiss = usePresent(ref, visible, onClose);

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={handleDismiss}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: colors.surfaceSecondary }}
      handleIndicatorStyle={{ backgroundColor: colors.border }}
      backdropComponent={(p) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.55} pressBehavior="close" />}
    >
      <BottomSheetView style={styles.sheetPad}>
        <Text style={styles.sheetTitle} testID="sheet-title">
          {title}
        </Text>
        {subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}
        <View style={{ marginTop: sp.md }}>
          {actions.map((a) => (
            <Pressable
              key={a.key}
              testID={a.key}
              onPress={() => {
                onClose();
                a.onPress();
              }}
              style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: alpha(colors.onSurface, 0.05) }]}
            >
              <View style={[styles.actionIcon, a.destructive && { backgroundColor: alpha(colors.error, 0.13) }]}>
                <Ionicons name={a.icon} size={18} color={a.destructive ? colors.expense : colors.brand} />
              </View>
              <Text style={[styles.actionLabel, a.destructive && { color: colors.expense }]}>{a.label}</Text>
              <Ionicons name="chevron-forward" size={17} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      </BottomSheetView>
    </BottomSheetModal>
  );
}

// ------------------------------------------------------------ Confirm sheet

export function ConfirmSheet({
  visible,
  onClose,
  title,
  message,
  confirmLabel = "Excluir",
  destructive = true,
  onConfirm,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  const ref = useRef<BottomSheetModal>(null);
  const styles = useStyles();
  const { colors } = useTheme();

  const handleDismiss = usePresent(ref, visible, onClose);

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={handleDismiss}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: colors.surfaceSecondary }}
      handleIndicatorStyle={{ backgroundColor: colors.border }}
      backdropComponent={(p) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.55} pressBehavior="close" />}
    >
      <BottomSheetView style={styles.sheetPad}>
        <View style={styles.confirmIconWrap}>
          <Ionicons name={destructive ? "trash" : "alert-circle"} size={22} color={destructive ? colors.expense : colors.warning} />
        </View>
        <Text style={styles.sheetTitle}>{title}</Text>
        <Text style={styles.sheetSubtitle}>{message}</Text>
        <PrimaryButton
          label={confirmLabel}
          icon={destructive ? "trash" : "checkmark"}
          variant={destructive ? "danger" : "primary"}
          onPress={() => {
            onClose();
            onConfirm();
          }}
          testID="confirm-sheet-confirm"
          style={{ marginTop: sp.lg }}
        />
        <PrimaryButton label="Cancelar" variant="ghost" onPress={onClose} testID="confirm-sheet-cancel" style={{ marginTop: sp.sm }} />
      </BottomSheetView>
    </BottomSheetModal>
  );
}

// ---------------------------------------------------------- Category picker

export function CategorySheet({
  visible,
  type,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  type: TxType;
  value: string;
  onSelect: (name: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<BottomSheetModal>(null);
  const styles = useStyles();
  const { colors } = useTheme();

  const handleDismiss = usePresent(ref, visible, onClose);

  const cats = categoriesFor(type);

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={handleDismiss}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: colors.surfaceSecondary }}
      handleIndicatorStyle={{ backgroundColor: colors.border }}
      backdropComponent={(p) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.55} pressBehavior="close" />}
    >
      <BottomSheetView style={styles.sheetPad}>
        <Text style={styles.sheetTitle}>Categoria</Text>
        <View style={styles.catGrid}>
          {cats.map((c) => {
            const active = c.name === value;
            return (
              <Pressable
                key={c.name}
                testID={`categoria-${c.name.toLowerCase().replace(/\s+/g, "-")}`}
                onPress={() => {
                  onSelect(c.name);
                  onClose();
                }}
                style={[styles.catItem, active && { borderColor: colors.brand, backgroundColor: alpha(c.color, 0.13) }]}
              >
                <View style={[styles.catIcon, { backgroundColor: alpha(c.color, 0.16) }]}>
                  <Ionicons name={c.icon} size={20} color={c.color} />
                </View>
                <Text style={[styles.catLabel, active && { color: colors.brandSecondary, fontFamily: fonts.bold }]}>
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </BottomSheetView>
    </BottomSheetModal>
  );
}

// -------------------------------------------------------------- Date picker

export function DateSheet({
  visible,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  value: string; // YYYY-MM-DD
  onSelect: (iso: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<BottomSheetModal>(null);
  const styles = useStyles();
  const { colors } = useTheme();
  const [month, setMonth] = useState(value.slice(0, 7) || dayjsMonth());

  const handleDismiss = usePresent(ref, visible, onClose, () => setMonth(value.slice(0, 7) || dayjsMonth()));

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={handleDismiss}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: colors.surfaceSecondary }}
      handleIndicatorStyle={{ backgroundColor: colors.border }}
      backdropComponent={(p) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.55} pressBehavior="close" />}
    >
      <BottomSheetView style={styles.sheetPad}>
        <View style={styles.monthNav}>
          <Pressable onPress={() => setMonth(shift(month, -1))} testID="date-sheet-prev-month" style={styles.monthNavBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={18} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.monthNavLabel}>{monthLabel(month)}</Text>
          <Pressable onPress={() => setMonth(shift(month, 1))} testID="date-sheet-next-month" style={styles.monthNavBtn} hitSlop={8}>
            <Ionicons name="chevron-forward" size={18} color={colors.onSurface} />
          </Pressable>
        </View>
        <MonthGrid
          month={month}
          selected={value}
          onSelect={(d) => {
            onSelect(d);
            onClose();
          }}
        />
      </BottomSheetView>
    </BottomSheetModal>
  );
}

// local helpers (no external import cycles)
function dayjsMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function shift(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const names = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  return `${names[m - 1]} de ${y}`;
}

const useStyles = makeStyles((colors) => ({
  sheetPad: { paddingHorizontal: sp.lg, paddingBottom: sp.xl },
  sheetTitle: {
    color: colors.onSurface,
    fontSize: 16.5,
    fontFamily: fonts.bold,
  },
  sheetSubtitle: {
    color: colors.muted,
    fontSize: 12.5,
    fontFamily: fonts.regular,
    marginTop: sp.xs,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    paddingVertical: sp.md,
    paddingHorizontal: sp.xs,
    borderRadius: rad.md,
  },
  actionIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: alpha(colors.brand, 0.13),
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 14.5,
    fontFamily: fonts.semiBold,
  },
  confirmIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 17,
    backgroundColor: alpha(colors.error, 0.12),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: sp.md,
  },
  catGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: sp.sm,
    marginTop: sp.md,
  },
  catItem: {
    width: "31%",
    borderRadius: rad.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceTertiary,
    paddingVertical: sp.md,
    alignItems: "center",
    gap: sp.sm,
  },
  catIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  catLabel: {
    color: colors.onSurfaceSecondary,
    fontSize: 11.5,
    fontFamily: fonts.semiBold,
    textAlign: "center",
  },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: sp.md,
  },
  monthNavBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  monthNavLabel: {
    color: colors.onSurface,
    fontSize: 15,
    fontFamily: fonts.bold,
  },
}));
