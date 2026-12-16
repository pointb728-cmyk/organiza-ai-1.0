import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { View, Text } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@react-native-vector-icons/ionicons";
import { makeStyles, useTheme, alpha } from "@/src/theme";
import type { IconName } from "@/src/lib/categories";

type ToastKind = "success" | "error" | "info";

interface ToastState {
  msg: string;
  kind: ToastKind;
  id: number;
}

interface ToastCtx {
  show: (msg: string, kind?: ToastKind) => void;
}

const Ctx = createContext<ToastCtx>({ show: () => {} });

export function useToast(): ToastCtx {
  return useContext(Ctx);
}

const KIND_CONFIG: Record<ToastKind, { icon: IconName; bgKey: "brand" | "error" | "info"; }> = {
  success: { icon: "checkmark-circle", bgKey: "brand" },
  error: { icon: "alert-circle", bgKey: "error" },
  info: { icon: "information-circle", bgKey: "info" },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useStyles();

  const show = useCallback((msg: string, kind: ToastKind = "success") => {
    setToast({ msg, kind, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const h = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(h);
  }, [toast?.id]);

  const kind = toast?.kind ?? "success";
  const conf = KIND_CONFIG[kind];

  return (
    <View style={{ flex: 1 }}>
      <Ctx.Provider value={{ show }}>{children}</Ctx.Provider>
      {toast ? (
        <Animated.View
          key={toast.id}
          entering={FadeInDown.duration(220).springify().damping(16)}
          style={[styles.toast, { top: insets.top + 8, backgroundColor: alpha(colors[conf.bgKey], 0.16), borderColor: alpha(colors[conf.bgKey], 0.55) }]}
          testID="toast"
        >
          <Ionicons name={conf.icon} size={18} color={colors[conf.bgKey] === colors.brand ? colors.income : colors[conf.bgKey]} />
          <Text style={styles.toastText} numberOfLines={3}>
            {toast.msg}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  toast: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 999,
    elevation: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  toastText: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 13.5,
    fontWeight: "600",
    fontFamily: "PJS-600",
  },
}));
