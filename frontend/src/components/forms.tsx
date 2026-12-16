import { Pressable, ScrollView, Text, TextInput as RNTextInput, View, TextInputProps } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import type { IconName } from "@/src/lib/categories";

// ------------------------------------------------------------ Primary button

export function PrimaryButton({
  label,
  onPress,
  icon,
  variant = "primary",
  disabled,
  testID,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: "primary" | "ghost" | "danger";
  disabled?: boolean;
  testID?: string;
  style?: any;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const v = styles[variant === "primary" ? "btnPrimary" : variant === "danger" ? "btnDanger" : "btnGhost"];
  const textColor =
    variant === "primary" ? colors.onBrandPrimary : variant === "danger" ? colors.expense : colors.onSurface;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      style={({ pressed }) => [
        styles.btn,
        v,
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={17} color={textColor} /> : null}
      <Text style={[styles.btnText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

// ------------------------------------------------------------ Segmented tabs

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  activeBg?: string;
  activeFg?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  testIDPrefix: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.segmentWrap}>
      {options.map((o) => {
        const active = o.value === value;
        const bg = active ? o.activeBg ?? colors.brand : "transparent";
        const fg = active ? o.activeFg ?? colors.onBrandPrimary : colors.muted;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            testID={`${testIDPrefix}-${o.value}`}
            style={[styles.segment, active && { backgroundColor: bg }]}
          >
            <Text style={[styles.segmentText, { color: fg }, active && { fontFamily: fonts.bold }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// --------------------------------------------------------- Underline tabs

export function UnderlineTabs<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  testIDPrefix: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.underlineWrap}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            testID={`${testIDPrefix}-${o.value}`}
            style={styles.underlineTab}
          >
            <Text style={[styles.underlineText, active && { color: colors.brand, fontFamily: fonts.bold }]}>
              {o.label}
            </Text>
            {active ? <View style={styles.underlineBar} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// -------------------------------------------------------------- Filter chips

export interface ChipItem<T extends string> {
  value: T;
  label: string;
}

export function FilterChips<T extends string>({
  items,
  value,
  onChange,
  testIDPrefix,
}: {
  items: ChipItem<T>[];
  value: T;
  onChange: (v: T) => void;
  testIDPrefix: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ height: 56, minHeight: 56, flexGrow: 0, flexShrink: 0 }}
      contentContainerStyle={{ gap: sp.sm, paddingLeft: sp.lg, paddingRight: sp.xl, alignItems: "center" }}
    >
      {items.map((it) => {
        const active = it.value === value;
        return (
          <Pressable
            key={it.value}
            onPress={() => onChange(it.value)}
            testID={`${testIDPrefix}-${it.value}`}
            style={[styles.chip, active && { backgroundColor: colors.brandTertiary, borderColor: colors.brand }]}
          >
            <Text style={[styles.chipText, { color: active ? colors.brandSecondary : colors.onSurfaceTertiary }]}>
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// -------------------------------------------------------------------- Fields

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  const styles = useStyles();
  return (
    <View style={{ marginBottom: sp.lg }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export function Input({
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  multiline = false,
  autoCapitalize = "sentences",
  testID,
}: TextInputProps & { testID?: string }) {
  const styles = useStyles();
  return (
    <RNTextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={styles.inputPlaceholder.color}
      keyboardType={keyboardType}
      multiline={multiline}
      autoCapitalize={autoCapitalize}
      style={[styles.input, multiline && { height: 90, paddingTop: sp.md, textAlignVertical: "top" }]}
      testID={testID}
    />
  );
}

export function AmountInput({
  value,
  onChangeText,
  placeholder = "0,00",
  testID,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  testID?: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.amountWrap}>
      <Text style={styles.amountPrefix}>R$</Text>
      <RNTextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={styles.inputPlaceholder.color}
        keyboardType="decimal-pad"
        style={styles.amountInput}
        testID={testID}
      />
      <View style={styles.amountIcon}>
        <Ionicons name="calculator" size={18} color={colors.brand} />
      </View>
    </View>
  );
}

// -------------------------------------------------------------- Select row

export function SelectRow({
  label,
  value,
  icon,
  onPress,
  testID,
}: {
  label: string;
  value: string;
  icon?: IconName;
  onPress: () => void;
  testID: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.selectRow} testID={testID}>
      {icon ? <Ionicons name={icon} size={18} color={colors.brand} /> : null}
      <Text style={[styles.selectValue, !value && { color: colors.muted }]}>{value || label}</Text>
      <Ionicons name="chevron-down" size={18} color={colors.muted} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  btn: {
    height: 52,
    borderRadius: rad.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: sp.sm,
    paddingHorizontal: sp.xl,
  },
  btnPrimary: { backgroundColor: colors.brand },
  btnGhost: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnDanger: {
    backgroundColor: alpha(colors.error, 0.12),
    borderWidth: 1,
    borderColor: alpha(colors.error, 0.4),
  },
  btnText: {
    fontSize: 15,
    fontFamily: fonts.bold,
  },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: rad.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 44,
    borderRadius: rad.sm + 2,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentText: {
    fontSize: 13.5,
    fontFamily: fonts.semiBold,
  },
  underlineWrap: {
    flexDirection: "row",
    paddingHorizontal: sp.lg,
    gap: sp.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  underlineTab: {
    alignItems: "center",
    paddingBottom: sp.md,
  },
  underlineText: {
    color: colors.muted,
    fontSize: 14,
    fontFamily: fonts.semiBold,
  },
  underlineBar: {
    position: "absolute",
    bottom: -1,
    left: 0,
    right: 0,
    height: 2.5,
    borderRadius: rad.pill,
    backgroundColor: colors.brand,
  },
  chip: {
    height: 36,
    flexShrink: 0,
    borderRadius: rad.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: {
    fontSize: 12.5,
    fontFamily: fonts.semiBold,
  },
  fieldLabel: {
    color: colors.onSurfaceSecondary,
    fontSize: 12.5,
    fontFamily: fonts.semiBold,
    marginBottom: sp.sm,
    letterSpacing: 0.2,
  },
  fieldHint: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.regular,
    marginTop: sp.sm,
  },
  input: {
    backgroundColor: colors.surfaceTertiary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: rad.md,
    height: 52,
    paddingHorizontal: sp.lg,
    color: colors.onSurface,
    fontSize: 15,
    fontFamily: fonts.medium,
  },
  inputPlaceholder: { color: colors.muted },
  amountWrap: {
    backgroundColor: colors.surfaceTertiary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: rad.md,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: sp.lg,
    gap: sp.sm,
  },
  amountPrefix: {
    color: colors.brand,
    fontSize: 16,
    fontFamily: fonts.bold,
  },
  amountInput: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 17,
    fontFamily: fonts.bold,
    padding: 0,
  },
  amountIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: alpha(colors.brand, 0.13),
    alignItems: "center",
    justifyContent: "center",
  },
  selectRow: {
    backgroundColor: colors.surfaceTertiary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: rad.md,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: sp.lg,
    gap: sp.md,
  },
  selectValue: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 15,
    fontFamily: fonts.medium,
  },
}));
