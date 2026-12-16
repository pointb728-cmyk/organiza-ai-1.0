import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@react-native-vector-icons/ionicons";
import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import { categoryDef } from "@/src/lib/categories";
import type { IconName } from "@/src/lib/categories";
import type { TxType } from "@/src/db/schema";

// ---------------------------------------------------------------- Card

export function Card({ children, style, testID }: { children: React.ReactNode; style?: any; testID?: string }) {
  const styles = useStyles();
  return (
    <View style={[styles.card, style]} testID={testID}>
      {children}
    </View>
  );
}

// ------------------------------------------------------- Header (home tabs)

export function HomeHeader({ subtitle }: { subtitle?: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.header} testID="app-header">
      <View style={styles.logoMark}>
        <Ionicons name="wallet" size={20} color={colors.onBrandPrimary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.logoTitle}>
          Organiza <Text style={{ color: colors.brand }}>AI</Text>
        </Text>
        <Text style={styles.tagline} numberOfLines={1}>
          {subtitle ?? "Sua vida financeira organizada com inteligência"}
        </Text>
      </View>
      <View style={styles.offlineBadge} testID="offline-badge">
        <Ionicons name="cloud-offline" size={11} color={colors.brandSecondary} />
        <Text style={styles.offlineText}>Offline</Text>
      </View>
    </View>
  );
}

// ---------------------------------------------------- Header (stack screens)

export function StackHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  right?: React.ReactNode;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View style={[styles.stackHeader, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={onBack} style={styles.headerBtn} testID="header-back-button" hitSlop={8}>
        <Ionicons name="chevron-back" size={22} color={colors.onSurface} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={styles.stackTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.stackSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function HeaderIconButton({ icon, onPress, testID }: { icon: IconName; onPress: () => void; testID: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.headerBtn} testID={testID} hitSlop={8}>
      <Ionicons name={icon} size={20} color={colors.brand} />
    </Pressable>
  );
}

// ------------------------------------------------------------ Section header

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={14} style={{ minHeight: 44, justifyContent: "center" }} testID={`section-action-${title.toLowerCase().replace(/\s+/g, "-")}`}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ------------------------------------------------------------- Progress bar

export function ProgressBar({ pct, color, height = 8 }: { pct: number; color?: string; height?: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const p = Math.max(0, Math.min(100, pct || 0));
  return (
    <View style={[styles.progressTrack, { height }]} testID="progress-bar">
      <View style={[styles.progressFill, { width: `${p}%`, backgroundColor: color ?? colors.brand }]} />
    </View>
  );
}

// -------------------------------------------------------------- Status pill

export function StatusPill({ paid }: { paid: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View
      style={[styles.pill, paid ? styles.pillPaid : styles.pillPending]}
      testID={paid ? "status-pill-pago" : "status-pill-pendente"}
    >
      <Text style={[styles.pillText, { color: paid ? colors.onBrandTertiary : colors.warning }]}>
        {paid ? "PAGO" : "PENDENTE"}
      </Text>
    </View>
  );
}

// ------------------------------------------------------------ Tx icon circle

export function TxIcon({ category, type, size = 40 }: { category: string; type: TxType; size?: number }) {
  const def = categoryDef(category, type);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2.4,
        backgroundColor: alpha(def.color, 0.16),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={def.icon} size={size * 0.48} color={def.color} />
    </View>
  );
}

// ---------------------------------------------------------------- Empty state

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  testID,
}: {
  icon: IconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.empty} testID={testID ?? "empty-state"}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={30} color={colors.brand} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMessage}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable style={styles.emptyBtn} onPress={onAction} testID="empty-state-action">
          <Text style={styles.emptyBtnText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: sp.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    paddingHorizontal: sp.lg,
    paddingTop: sp.sm,
    paddingBottom: sp.md,
  },
  logoMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  logoTitle: {
    color: colors.onSurface,
    fontSize: 19,
    fontFamily: fonts.extraBold,
    letterSpacing: 0.2,
  },
  tagline: {
    color: colors.muted,
    fontSize: 11,
    fontFamily: fonts.medium,
    marginTop: 2,
  },
  offlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: alpha(colors.brand, 0.14),
    borderColor: alpha(colors.brand, 0.4),
    borderWidth: 1,
    borderRadius: rad.pill,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  offlineText: {
    color: colors.brandSecondary,
    fontSize: 10.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.3,
  },
  stackHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    paddingHorizontal: sp.lg,
    paddingBottom: sp.md,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stackTitle: {
    color: colors.onSurface,
    fontSize: 17,
    fontFamily: fonts.bold,
  },
  stackSubtitle: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: sp.lg,
    marginTop: sp.xl,
    marginBottom: sp.md,
  },
  sectionTitle: {
    color: colors.onSurface,
    fontSize: 15.5,
    fontFamily: fonts.bold,
  },
  sectionAction: {
    color: colors.brand,
    fontSize: 12.5,
    fontFamily: fonts.semiBold,
  },
  progressTrack: {
    backgroundColor: colors.surfaceTertiary,
    borderRadius: rad.pill,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: rad.pill,
  },
  pill: {
    borderRadius: rad.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillPaid: {
    backgroundColor: alpha(colors.brand, 0.16),
  },
  pillPending: {
    backgroundColor: alpha(colors.warning, 0.14),
  },
  pillText: {
    fontSize: 9.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.6,
  },
  empty: {
    alignItems: "center",
    paddingVertical: sp.xxl,
    paddingHorizontal: sp.xl,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: alpha(colors.brand, 0.12),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: sp.md,
  },
  emptyTitle: {
    color: colors.onSurface,
    fontSize: 15.5,
    fontFamily: fonts.bold,
    textAlign: "center",
  },
  emptyMessage: {
    color: colors.muted,
    fontSize: 13,
    fontFamily: fonts.regular,
    textAlign: "center",
    marginTop: sp.xs,
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: sp.lg,
    backgroundColor: colors.brand,
    borderRadius: rad.pill,
    paddingHorizontal: sp.xl,
    paddingVertical: 12,
  },
  emptyBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 13.5,
    fontFamily: fonts.bold,
  },
}));
