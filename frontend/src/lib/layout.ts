import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Height of the custom floating tab bar content (without bottom inset). */
export const TAB_BAR_CONTENT_H = 62;
/** Gap between the floating tab bar and the screen bottom edge. */
export const TAB_BAR_GAP = 8;

/**
 * How much bottom space the floating tab bar overlays in a tab screen.
 * Screens use this for scroll padding; floating FABs add 16 on top.
 */
export function useTabBottom(): number {
  const insets = useSafeAreaInsets();
  return insets.bottom + TAB_BAR_CONTENT_H + TAB_BAR_GAP;
}
