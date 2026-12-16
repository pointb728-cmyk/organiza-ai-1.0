// Design tokens for ORGANIZA AI — single dark premium theme.
// Values follow /app/design_guidelines.json (color block) + user's brand colors:
// bg #0B1426, primary green #10B981, light green #A7F3D0, dark petroleum cards, soft red expenses.
//
// Usage:
//   const styles = makeStyles((colors) => ({ card: { backgroundColor: colors.surfaceSecondary } }));
//   const { colors } = useTheme(); // for icon colors etc.

import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme } from "react-native";

export type ColorScheme = "light" | "dark";

const light = {
  // Surfaces: backgrounds, from the screen down to small fills.
  surface: "#0B1426", // primary canvas (deep navy, almost black)
  onSurface: "#F8FAFC", // primary text/icons on canvas
  surfaceSecondary: "#121E33", // cards (dark petroleum blue)
  onSurfaceSecondary: "#F1F5F9", // text on cards
  surfaceTertiary: "#1A2B47", // inputs, chips, deepest nesting
  onSurfaceTertiary: "#94A3B8", // muted text on inputs/chips
  surfaceInverse: "#FFFFFF", // anything popping against the dark theme
  onSurfaceInverse: "#0B1426",
  muted: "#7C8FA6", // subdued text: captions, timestamps, placeholders

  // Brand
  brand: "#10B981", // main green
  onBrand: "#070C11",
  brandPrimary: "#10B981", // primary CTA, active tab
  onBrandPrimary: "#070C11",
  brandSecondary: "#A7F3D0", // light green accents
  onBrandSecondary: "#064E3B",
  brandTertiary: "#064E3B", // subtle brand fills (badges, selected chips)
  onBrandTertiary: "#A7F3D0",

  // Status: semantic only.
  success: "#10B981",
  onSuccess: "#070C11",
  warning: "#F59E0B",
  onWarning: "#070C11",
  error: "#EF4444",
  onError: "#FFFFFF",
  info: "#38BDF8",
  onInfo: "#070C11",

  // Extra semantic colors for this app
  income: "#34D399", // soft emerald for receitas on dark
  expense: "#F87171", // soft red for despesas
  today: "#F59E0B", // today highlight in calendar

  // Lines
  border: "#1F3152",
  borderStrong: "#10B981",
  divider: "#162540",
};

export type ThemeColors = typeof light;

export const defaultScheme = "light" satisfies ColorScheme;

export const themes: { light: ThemeColors; dark?: ThemeColors } = { light };

export function setColorScheme(scheme: ColorScheme | null) {
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}

setColorScheme?.(themes.dark ? null : defaultScheme);

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const system = useColorScheme();
  const scheme: ColorScheme = (system === "light" || system === "dark") && themes[system] ? system : defaultScheme;
  return { scheme, colors: themes[scheme] ?? themes.light };
}

export function makeStyles<const T extends Record<string, object>>(
  factory: (colors: ThemeColors) => T,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors) as any) as T, [colors]);
  };
}

// ---------------------------------------------------------------------------
// Non-color tokens
// ---------------------------------------------------------------------------

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 6, md: 12, lg: 20, pill: 999 } as const;

export const fonts = {
  regular: "PJS-400",
  medium: "PJS-500",
  semiBold: "PJS-600",
  bold: "PJS-700",
  extraBold: "PJS-800",
} as const;

/** Add transparency to a hex color: alpha("#10B981", 0.15) → "rgba(16,185,129,0.15)" */
export function alpha(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
