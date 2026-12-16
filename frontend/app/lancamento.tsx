import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import { formatBRLPlain, parseBRL, formatDateBR, todayISO } from "@/src/lib/money";
import { useSaveTransaction, useDeleteTransaction, useTransaction } from "@/src/hooks/useFinance";
import { StackHeader } from "@/src/components/chrome";
import { PrimaryButton, Segmented, Field, Input, AmountInput, SelectRow } from "@/src/components/forms";
import { CategorySheet, DateSheet, ConfirmSheet } from "@/src/components/sheets";
import { useToast } from "@/src/components/toast";
import type { TxType } from "@/src/db/schema";

export default function LancamentoFormScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string; type?: string; date?: string; paid?: string }>();
  const editId = params.id;

  const existing = useTransaction(editId ?? "");

  const [type, setType] = useState<TxType>(params.type === "income" ? "income" : "expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(params.date ?? todayISO());
  const [paid, setPaid] = useState(params.paid !== "0");
  const [notes, setNotes] = useState("");
  const [recurring, setRecurring] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    setErr("");
  }, [description, amount, category, date]);

  const [catSheet, setCatSheet] = useState(false);
  const [dateSheet, setDateSheet] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  const saveTx = useSaveTransaction();
  const deleteTx = useDeleteTransaction();

  // Preenche formulário no modo edição
  useEffect(() => {
    const t = existing.data;
    if (editId && t && !description && !amount) {
      setType(t.type);
      setDescription(t.description);
      setAmount(formatBRLPlain(t.amount));
      setCategory(t.category);
      setDate(t.date);
      setPaid(t.paid);
      setNotes(t.notes);
      setRecurring(t.recurring);
    }
  }, [existing.data, editId]);

  const handleSave = async () => {
    const value = parseBRL(amount);
    if (!description.trim()) return setErr("Informe a descrição.");
    if (value <= 0) return setErr("Informe um valor maior que zero.");
    if (!category) return setErr("Selecione uma categoria.");
    if (!date) return setErr("Selecione a data.");
    setErr("");
    setSaving(true);
    try {
      await saveTx.mutateAsync({
        id: editId,
        type,
        description: description.trim(),
        amount: value,
        category,
        date,
        paid,
        notes,
        recurring,
      });
      toast.show(editId ? "Lançamento atualizado" : "Lançamento salvo no dispositivo");
      if (router.canGoBack()) router.back();
      else router.replace("/");
    } catch {
      toast.show("Erro ao salvar o lançamento", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StackHeader title={editId ? "Editar Lançamento" : "Novo Lançamento"} subtitle={editId ? "Atualize os dados do lançamento" : "Receita ou despesa, salvo no seu celular"} onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />

      <KeyboardAwareScrollView bottomOffset={96} contentContainerStyle={{ paddingHorizontal: sp.lg, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
        {/* Tipo */}
        <Segmented
          options={[
            { value: "income" as TxType, label: "Receita", activeBg: colors.brand, activeFg: colors.onBrandPrimary },
            { value: "expense" as TxType, label: "Despesa", activeBg: alpha(colors.expense, 0.16), activeFg: colors.expense },
          ]}
          value={type}
          onChange={(v) => {
            setType(v);
            setCategory("");
          }}
          testIDPrefix="tipo"
        />

        <View style={{ height: sp.lg }} />

        <Field label="Descrição *">
          <Input
            value={description}
            onChangeText={setDescription}
            placeholder="Ex.: Salário, Aluguel, Mercado..."
            testID="campo-descricao"
          />
        </Field>

        <Field label="Valor *">
          <AmountInput value={amount} onChangeText={setAmount} testID="campo-valor" />
        </Field>

        <Field label="Categoria *">
          <SelectRow
            label="Selecione a categoria"
            value={category}
            icon="pricetag"
            onPress={() => setCatSheet(true)}
            testID="campo-categoria"
          />
        </Field>

        <Field label="Data *">
          <SelectRow label="Selecione a data" value={formatDateBR(date)} icon="calendar" onPress={() => setDateSheet(true)} testID="campo-data" />
        </Field>

        <Field label="Status">
          <Segmented
            options={[
              { value: "pago", label: "Pago", activeBg: colors.brand, activeFg: colors.onBrandPrimary },
              { value: "pendente", label: "Pendente", activeBg: alpha(colors.warning, 0.15), activeFg: colors.warning },
            ]}
            value={paid ? "pago" : "pendente"}
            onChange={(v) => setPaid(v === "pago")}
            testIDPrefix="status"
          />
        </Field>

        <Field
          label="Repetir todo mês"
          hint={
            recurring
              ? "Será criado automaticamente como pendente nos próximos meses, no mesmo dia."
              : "Ideal para aluguel, internet, salário e assinaturas."
          }
        >
          <Segmented
            options={[
              { value: "nao", label: "Não repetir" },
              { value: "mensal", label: "Mensal", activeBg: colors.brand, activeFg: colors.onBrandPrimary },
            ]}
            value={recurring ? "mensal" : "nao"}
            onChange={(v) => setRecurring(v === "mensal")}
            testIDPrefix="repetir"
          />
        </Field>

        <Field label="Observações" hint="Campo opcional">
          <Input value={notes} onChangeText={setNotes} placeholder="Alguma anotação sobre este lançamento" multiline testID="campo-observacoes" />
        </Field>

        {err ? (
          <Text style={styles.error} testID="erro-formulario">
            {err}
          </Text>
        ) : null}

        {/* Info offline */}
        <View style={styles.offlineInfo} testID="info-offline">
          <View style={styles.offlineIcon}>
            <Ionicons name="cloud-done" size={20} color={colors.brand} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.offlineTitle}>Funcionando offline</Text>
            <Text style={styles.offlineText}>Seus lançamentos são salvos apenas no seu dispositivo.</Text>
          </View>
        </View>

        <View style={{ height: 96 }} />
      </KeyboardAwareScrollView>

      <KeyboardStickyView style={{ paddingBottom: insets.bottom + sp.md }}>
        <View style={{ paddingHorizontal: sp.lg }}>
          <PrimaryButton
            label={editId ? "Salvar Alterações" : "Salvar Lançamento"}
            icon="checkmark"
            onPress={handleSave}
            disabled={saving}
            testID="salvar-lancamento"
          />
          {editId ? (
            <PrimaryButton
              label="Excluir lançamento"
              icon="trash"
              variant="danger"
              onPress={() => setConfirmDelete(true)}
              testID="excluir-lancamento"
              style={{ marginTop: sp.sm }}
            />
          ) : null}
        </View>
      </KeyboardStickyView>

      <CategorySheet
        visible={catSheet}
        type={type}
        value={category}
        onSelect={(c) => setCategory(c)}
        onClose={() => setCatSheet(false)}
      />
      <DateSheet visible={dateSheet} value={date} onSelect={(d) => setDate(d)} onClose={() => setDateSheet(false)} />
      <ConfirmSheet
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Excluir lançamento?"
        message={`${description || "Este lançamento"} será removido permanentemente deste dispositivo.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          if (!editId) return;
          deleteTx.mutate(editId, {
            onSuccess: () => {
              toast.show("Lançamento excluído");
              if (router.canGoBack()) router.back();
      else router.replace("/");
            },
            onError: () => toast.show("Erro ao excluir", "error"),
          });
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  error: {
    color: colors.expense,
    fontSize: 12.5,
    fontFamily: fonts.semiBold,
    marginBottom: sp.md,
  },
  offlineInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    backgroundColor: alpha(colors.brand, 0.08),
    borderWidth: 1,
    borderColor: alpha(colors.brand, 0.28),
    borderRadius: rad.md,
    padding: sp.lg,
    marginTop: sp.md,
  },
  offlineIcon: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: alpha(colors.brand, 0.13),
    alignItems: "center",
    justifyContent: "center",
  },
  offlineTitle: {
    color: colors.brandSecondary,
    fontSize: 13.5,
    fontFamily: fonts.bold,
  },
  offlineText: {
    color: colors.onSurfaceTertiary,
    fontSize: 12,
    fontFamily: fonts.regular,
    marginTop: 2,
    lineHeight: 17,
  },
}));
