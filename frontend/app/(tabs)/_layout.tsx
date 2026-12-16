import { Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, radius as rad, fonts, spacing as sp } from "@/src/theme";
import { TAB_BAR_CONTENT_H, TAB_BAR_GAP } from "@/src/lib/layout";
import type { IconName } from "@/src/lib/categories";

/** Minimal structural typing for expo-router's custom tabBar callback props (SDK 58). */
interface TabBarProps {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string } }>;
  navigateToTab: (routeKey: string) => void;
}

const TAB_ICONS: Record<string, [IconName, IconName]> = {
  index: ["home-outline", "home"],
  calendario: ["calendar-outline", "calendar"],
  lancamentos: ["add", "add"],
  relatorios: ["bar-chart-outline", "bar-chart"],
  mais: ["ellipsis-horizontal-circle-outline", "ellipsis-horizontal-circle"],
};

function TabBar({ state, descriptors, navigateToTab }: TabBarProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: insets.bottom + TAB_BAR_GAP }]}
      testID="tab-bar"
    >
      <View style={styles.bar}>
        {state.routes.map((route) => {
          const focused = state.index === state.routes.findIndex((r) => r.key === route.key);
          const { options } = descriptors[route.key];
          const label = typeof options.title === "string" ? options.title : route.name;
          const icons = TAB_ICONS[route.name] ?? ["ellipse-outline", "ellipse"];
          const isCenter = route.name === "lancamentos";

          const onPress = () => {
            if (!focused) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              onPress={onPress}
              style={styles.tab}
              testID={`tab-${route.name}`}
            >
              <View
                style={[
                  styles.iconWrap,
                  isCenter && styles.iconWrapCenter,
                  focused && !isCenter && styles.iconWrapFocused,
                ]}
              >
                <Ionicons
                  name={focused ? icons[1] : icons[0]}
                  size={isCenter ? 26 : 21}
                  color={
                    isCenter
                      ? colors.onBrandPrimary
                      : focused
                        ? colors.brand
                        : colors.muted
                  }
                />
              </View>
              <Text
                numberOfLines={1}
                style={[styles.label, { color: focused ? colors.brand : colors.muted }]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: "Início" }} />
      <Tabs.Screen name="calendario" options={{ title: "Calendário" }} />
      <Tabs.Screen name="lancamentos" options={{ title: "Lançamentos" }} />
      <Tabs.Screen name="relatorios" options={{ title: "Relatórios" }} />
      <Tabs.Screen name="mais" options={{ title: "Mais" }} />
    </Tabs>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    position: "absolute",
    left: sp.md,
    right: sp.md,
  },
  bar: {
    height: TAB_BAR_CONTENT_H,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: alpha(colors.surfaceSecondary, 0.97),
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    height: "100%",
  },
  iconWrap: {
    width: 40,
    height: 30,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapFocused: {
    backgroundColor: alpha(colors.brand, 0.14),
  },
  iconWrapCenter: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.brand,
  },
  label: {
    fontSize: 10,
    fontFamily: fonts.semiBold,
  },
}));
