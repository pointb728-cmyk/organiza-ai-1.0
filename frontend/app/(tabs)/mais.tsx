import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, spacing as sp, fonts } from "@/src/theme";
import { useTabBottom } from "@/src/lib/layout";
import { useDemoActive, useClearDemo, useImportBackup, useTransactions } from "@/src/hooks/useFinance";
import { HomeHeader, Card } from "@/src/components/chrome";
import { ConfirmSheet } from "@/src/components/sheets";
import { useToast } from "@/src/components/toast";
import { transactionsToCSV, shareOrDownload, pickTextFile } from "@/src/lib/export";
import { exportBackup, validateBackup } from "@/src/db/queries";
import { getDb } from "@/src/db/schema";
import { ReminderSettingsCard } from "@/src/components/reminder-settings";

export default function MaisScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBottom = useTabBottom();
  const toast = useToast();
  const queryClient = useQueryClient();

  const demoActive = useDemoActive();
  const clearDemo = useClearDemo();
  const importBackup = useImportBackup();
  const allTxs = useTransactions({});

  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState<{ name: string; content: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const handleExportCSV = async () => {
    setBusy("csv");
    try {
      const csv = transactionsToCSV(allTxs.data ?? []);
      const res = await shareOrDownload(`organiza-ai-lancamentos-${dayjs().format("YYYYMMDD")}.csv`, csv, "text/csv");
      toast.show(res === "downloaded" ? "CSV baixado" : "CSV gerado para compartilhamento");
    } catch {
      toast.show("Não foi possível exportar o CSV", "error");
    } finally {
      setBusy(null);
    }
  };

  const handleCreateBackup = async () => {
    setBusy("backup");
    try {
      const db = await getDb();
      const backup = await exportBackup(db);
      const res = await shareOrDownload(
        `organiza-ai-backup-${dayjs().format("YYYYMMDD-HHmm")}.json`,
        JSON.stringify(backup, null, 2),
        "application/json",
      );
      toast.show(res === "downloaded" ? "Backup baixado" : "Backup criado para compartilhamento");
    } catch {
      toast.show("Não foi possível criar o backup", "error");
    } finally {
      setBusy(null);
    }
  };

  const handlePickBackup = async () => {
    setBusy("restore");
    try {
      const picked = await pickTextFile();
      if (!picked) return;
      const data = validateBackup(JSON.parse(picked.content));
      setConfirmRestore({ name: picked.name, content: JSON.stringify(data) });
    } catch {
      toast.show("Arquivo de backup inválido", "error");
    } finally {
      setBusy(null);
    }
  };

  const handleRestore = () => {
    if (!confirmRestore) return;
    try {
      importBackup.mutate(JSON.parse(confirmRestore.content), {
        onSuccess: () => toast.show("Backup restaurado com sucesso"),
        onError: () => toast.show("Erro ao restaurar o backup", "error"),
      });
    } catch {
      toast.show("Arquivo de backup inválido", "error");
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries();
    setRefreshing(false);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: tabBottom + sp.xl }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor={colors.surfaceSecondary} />}
      >
        <HomeHeader subtitle="Configurações, backup e dados" />

        {/* Banner demo */}
        {demoActive.data ? (
          <Card style={[styles.section, { borderColor: alpha(colors.info, 0.35), backgroundColor: alpha(colors.info, 0.08) }]} testID="demo-banner-mais">
            <View style={styles.rowNoBorder}>
              <View style={[styles.rowIcon, { backgroundColor: alpha(colors.info, 0.14) }]}>
                <Ionicons name="flask" size={19} color={colors.info} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>Dados de demonstração ativos</Text>
                <Text style={styles.rowSub}>Criados para você explorar o app. Remova quando quiser começar com dados reais.</Text>
              </View>
            </View>
            <Pressable
              style={styles.demoClearBtn}
              onPress={() => setConfirmClearDemo(true)}
              testID="limpar-dados-demo"
            >
              <Text style={[styles.demoClearText, { color: colors.expense }]}>Limpar dados de demonstração</Text>
            </Pressable>
          </Card>
        ) : null}

        {/* Navegação */}
        <Text style={styles.sectionTitle}>Navegação</Text>
        <Card style={styles.section}>
          <Pressable style={styles.row} onPress={() => router.push("/dividas")} testID="menu-dividas">
            <View style={[styles.rowIcon, { backgroundColor: alpha(colors.brand, 0.13) }]}>
              <Ionicons name="shield-checkmark" size={19} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Dívidas e parcelas</Text>
              <Text style={styles.rowSub}>Progresso, parcelas pagas e valores restantes</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={colors.muted} />
          </Pressable>
        </Card>

        {/* Backup e exportação */}
        <Text style={styles.sectionTitle}>Lembretes</Text>
        <ReminderSettingsCard />

        <Text style={styles.sectionTitle}>Backup e exportação</Text>
        <Card style={styles.section} testID="card-backup">
          <Text style={styles.backupDesc}>
            Seus dados ficam apenas no seu celular. Faça um backup para não perder suas informações.
          </Text>
          <Pressable style={styles.row} onPress={handleCreateBackup} disabled={busy === "backup"} testID="criar-backup">
            <View style={[styles.rowIcon, { backgroundColor: alpha(colors.brand, 0.13) }]}>
              <Ionicons name="save" size={19} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Criar backup (arquivo local)</Text>
              <Text style={styles.rowSub}>Salva todos os dados em um arquivo JSON</Text>
            </View>
            {busy === "backup" ? <Text style={styles.busy}>...</Text> : <Ionicons name="chevron-forward" size={17} color={colors.muted} />}
          </Pressable>
          <Pressable style={styles.row} onPress={handlePickBackup} disabled={busy === "restore"} testID="restaurar-backup">
            <View style={[styles.rowIcon, { backgroundColor: alpha(colors.info, 0.13) }]}>
              <Ionicons name="folder-open" size={19} color={colors.info} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Restaurar backup</Text>
              <Text style={styles.rowSub}>Substitui os dados atuais por um arquivo de backup</Text>
            </View>
            {busy === "restore" ? <Text style={styles.busy}>...</Text> : <Ionicons name="chevron-forward" size={17} color={colors.muted} />}
          </Pressable>
          <Pressable style={styles.rowNoBorder} onPress={handleExportCSV} disabled={busy === "csv"} testID="exportar-csv">
            <View style={[styles.rowIcon, { backgroundColor: alpha(colors.warning, 0.13) }]}>
              <Ionicons name="document-text" size={19} color={colors.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Exportar (CSV)</Text>
              <Text style={styles.rowSub}>Planilha com todos os lançamentos</Text>
            </View>
            {busy === "csv" ? <Text style={styles.busy}>...</Text> : <Ionicons name="chevron-forward" size={17} color={colors.muted} />}
          </Pressable>
        </Card>

        {/* Sobre */}
        <Text style={styles.sectionTitle}>Sobre</Text>
        <Card style={styles.section}>
          <View style={styles.rowNoBorder}>
            <View style={[styles.rowIcon, { backgroundColor: alpha(colors.brand, 0.13) }]}>
              <Ionicons name="information-circle" size={19} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Versão 1.0.0</Text>
              <Text style={styles.rowSub}>Organiza AI · organização financeira pessoal</Text>
            </View>
          </View>
          <View style={styles.rowNoBorder}>
            <View style={[styles.rowIcon, { backgroundColor: alpha(colors.brand, 0.13) }]}>
              <Ionicons name="server" size={19} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Armazenamento local (SQLite)</Text>
              <Text style={styles.rowSub}>Nenhum dado sai do seu aparelho</Text>
            </View>
          </View>
        </Card>

        {/* Modo offline */}
        <Card style={[styles.section, { backgroundColor: alpha(colors.brand, 0.08), borderColor: alpha(colors.brand, 0.3) }]} testID="card-modo-offline">
          <View style={styles.rowNoBorder}>
            <View style={[styles.rowIcon, { backgroundColor: alpha(colors.brand, 0.14) }]}>
              <Ionicons name="cloud-done" size={20} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Modo offline</Text>
              <Text style={styles.rowSub}>
                O Organiza AI funciona sem internet. Seus dados são armazenados somente no seu aparelho.
              </Text>
            </View>
          </View>
        </Card>

        <View style={{ height: tabBottom + 24 }} />
      </ScrollView>

      <ConfirmSheet
        visible={confirmClearDemo}
        onClose={() => setConfirmClearDemo(false)}
        title="Remover dados de demonstração?"
        message="Todos os lançamentos e dívidas de exemplo serão removidos. Seus dados reais não são afetados."
        confirmLabel="Remover"
        onConfirm={() =>
          clearDemo.mutate(undefined, {
            onSuccess: () => toast.show("Dados de demonstração removidos"),
            onError: () => toast.show("Erro ao remover dados demo", "error"),
          })
        }
      />

      <ConfirmSheet
        visible={!!confirmRestore}
        onClose={() => setConfirmRestore(null)}
        title="Restaurar backup?"
        message="Isso substituirá todos os dados atuais pelos dados do arquivo selecionado."
        confirmLabel="Restaurar"
        destructive={false}
        onConfirm={handleRestore}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  section: {
    marginHorizontal: sp.lg,
    marginBottom: sp.lg,
    paddingHorizontal: sp.lg,
    paddingTop: sp.sm,
    paddingBottom: sp.sm,
  },
  sectionTitle: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.bold,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginLeft: sp.lg + 4,
    marginBottom: sp.sm,
    marginTop: sp.xs,
  },
  backupDesc: {
    color: colors.onSurfaceTertiary,
    fontSize: 12.5,
    fontFamily: fonts.regular,
    lineHeight: 18,
    paddingHorizontal: sp.xs,
    paddingTop: sp.sm,
    paddingBottom: sp.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    paddingVertical: sp.md,
    paddingHorizontal: sp.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowNoBorder: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    paddingVertical: sp.md,
    paddingHorizontal: sp.xs,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: {
    color: colors.onSurface,
    fontSize: 14,
    fontFamily: fonts.semiBold,
  },
  rowSub: {
    color: colors.muted,
    fontSize: 11.5,
    fontFamily: fonts.regular,
    marginTop: 2,
    lineHeight: 16,
  },
  busy: {
    color: colors.muted,
    fontFamily: fonts.bold,
  },
  demoClearBtn: {
    alignItems: "center",
    paddingVertical: sp.md,
    marginTop: sp.xs,
    borderTopWidth: 1,
    borderTopColor: alpha(colors.info, 0.2),
  },
  demoClearText: {
    fontSize: 13,
    fontFamily: fonts.bold,
  },
}));
