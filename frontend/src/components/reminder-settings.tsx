import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, Pressable, Switch, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import { Card } from "./chrome";
import { ConfirmSheet } from "./sheets";
import { useToast } from "./toast";
import {
  NOTIFICATIONS_SUPPORTED,
  REMINDER_HOUR,
  getPermissionState,
  requestPermission,
  sendTestReminder,
  type PermissionState,
} from "@/src/lib/notifications";
import { getRemindersEnabled, setRemindersEnabled, syncReminders } from "@/src/lib/reminders";

/** "Avisos de vencimento" settings: opt-in, contextual permission request, settings fallback. */
export function ReminderSettingsCard() {
  const styles = useStyles();
  const { colors } = useTheme();
  const toast = useToast();

  const [enabled, setEnabled] = useState(false);
  const [perm, setPerm] = useState<PermissionState>({ granted: false, canAskAgain: true });
  const [explain, setExplain] = useState(false);

  const refresh = useCallback(async () => {
    if (!NOTIFICATIONS_SUPPORTED) return;
    setEnabled(await getRemindersEnabled());
    setPerm(await getPermissionState());
  }, []);

  useEffect(() => {
    refresh();
    // Re-check when the user comes back from the system settings
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh().then(() => syncReminders());
    });
    return () => sub.remove();
  }, [refresh]);

  const activate = async () => {
    await setRemindersEnabled(true);
    setEnabled(true);
    const n = await syncReminders();
    toast.show(n > 0 ? `Avisos ativados: ${n} ${n === 1 ? "conta agendada" : "contas agendadas"}` : "Avisos ativados");
  };

  const onToggle = async (v: boolean) => {
    if (!v) {
      await setRemindersEnabled(false);
      setEnabled(false);
      await syncReminders();
      toast.show("Avisos de vencimento desativados", "info");
      return;
    }
    const p = await getPermissionState();
    setPerm(p);
    if (p.granted) return activate();
    if (!p.canAskAgain) {
      toast.show("Permissão bloqueada. Libere em Configurações", "error");
      return;
    }
    setExplain(true);
  };

  const askPermission = async () => {
    const p = await requestPermission();
    setPerm(p);
    if (p.granted) return activate();
    toast.show(
      p.canAskAgain ? "Sem permissão, os avisos ficam só dentro do app" : "Permissão negada. Você pode liberar em Configurações",
      "error",
    );
  };

  const blocked = !perm.granted && !perm.canAskAgain;

  return (
    <>
      <Card style={styles.card} testID="card-avisos-vencimento">
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: alpha(colors.warning, 0.14) }]}>
            <Ionicons name="notifications" size={19} color={colors.warning} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Avisos de vencimento</Text>
            <Text style={styles.sub}>
              {NOTIFICATIONS_SUPPORTED
                ? `Notificação no celular às ${REMINDER_HOUR}h do dia anterior a cada conta pendente. Funciona sem internet.`
                : "Disponível no app instalado no celular. A prévia web não envia notificações."}
            </Text>
          </View>
          {NOTIFICATIONS_SUPPORTED ? (
            <Switch
              value={enabled && perm.granted}
              onValueChange={onToggle}
              trackColor={{ false: colors.surfaceTertiary, true: colors.brand }}
              thumbColor={colors.onSurface}
              testID="switch-avisos-vencimento"
            />
          ) : null}
        </View>

        {NOTIFICATIONS_SUPPORTED && blocked ? (
          <Pressable style={styles.settingsBtn} onPress={() => Linking.openSettings()} testID="abrir-configuracoes-notificacoes">
            <Ionicons name="settings" size={16} color={colors.onBrandPrimary} />
            <Text style={styles.settingsText}>Abrir configurações para permitir</Text>
          </Pressable>
        ) : null}

        {NOTIFICATIONS_SUPPORTED && enabled && perm.granted ? (
          <Pressable
            style={styles.testBtn}
            onPress={async () => {
              await sendTestReminder();
              toast.show("Aviso de teste chega em 5 segundos", "info");
            }}
            testID="enviar-aviso-teste"
          >
            <Text style={styles.testText}>Enviar aviso de teste</Text>
          </Pressable>
        ) : null}
      </Card>

      <ConfirmSheet
        visible={explain}
        onClose={() => setExplain(false)}
        title="Receber aviso antes de vencer?"
        message={`Vamos avisar no seu celular às ${REMINDER_HOUR}h do dia anterior a cada conta pendente, para você não pagar juros. Tudo acontece no aparelho, sem internet.`}
        confirmLabel="Permitir avisos"
        destructive={false}
        onConfirm={askPermission}
      />
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    marginHorizontal: sp.lg,
    marginBottom: sp.lg,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: colors.onSurface,
    fontSize: 14,
    fontFamily: fonts.semiBold,
  },
  sub: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.regular,
    marginTop: 2,
    lineHeight: 16,
  },
  settingsBtn: {
    marginTop: sp.md,
    height: 44,
    borderRadius: rad.md,
    backgroundColor: colors.brand,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: sp.sm,
  },
  settingsText: {
    color: colors.onBrandPrimary,
    fontSize: 13.5,
    fontFamily: fonts.bold,
  },
  testBtn: {
    marginTop: sp.md,
    height: 44,
    borderRadius: rad.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  testText: {
    color: colors.onSurface,
    fontSize: 13,
    fontFamily: fonts.semiBold,
  },
}));
