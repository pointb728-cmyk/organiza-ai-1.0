import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import Ionicons from "@react-native-vector-icons/ionicons";

import { makeStyles, useTheme, alpha, spacing as sp, radius as rad, fonts } from "@/src/theme";
import { formatBRLPlain, parseBRL, formatDateBR, todayISO, formatBRL } from "@/src/lib/money";
import { useDebts, useSaveDebt, useDeleteDebt } from "@/src/hooks/useFinance";
import { StackHeader } from "@/src/components/chrome";
import { PrimaryButton, Field, Input, AmountInput, SelectRow } from "@/src/components/forms";
import { CategorySheet, DateSheet, ConfirmSheet } from "@/src/components/sheets";
import { useToast } from "@/src/components/toast";

export default function DividaFormScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string }>();
  const editId = params.id;

  const debts = useDebts();
  const existing = (debts.data ?? []).find((d) => d.id === editId);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Outros");
  const [value, setValue] = useState("");
  const [count, setCount] = useState("");
  const [dueDate, setDueDate] = useState(todayISO());
  const [err, setErr] = useState("");

  const [catSheet, setCatSheet] = useState(false);
  const [dateSheet, setDateSheet] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filled, setFilled] = useState(false);

  const saveDebt = useSaveDebt();
  const deleteDebt = useDeleteDebt();

  useEffect(() => {
    if (editId && existing && !filled) {
      setName(existing.name);
      setCategory(existing.category);
      setValue(formatBRLPlain(existing.installmentValue));
      setCount(String(existing.installmentCount));
      setDueDate(existing.nextDueDate);
      setFilled(true);
    }
  }, [existing, editId, filled]);

  const handleSave = async () => {
    const v = parseBRL(value);
    const c = parseInt(count, 10);
    if (!name.trim()) return setErr("Informe o nome da dívida ou parcelamento.");
    if (v <= 0) return setErr("Informe o valor da parcela.");
    if (!c || c <= 0) return setErr("Informe o número de parcelas.");
    if (!dueDate) return setErr("Selecione o vencimento.");
    setErr("");
    setSaving(true);
    try {
      await saveDebt.mutateAsync({
        id: editId,
        name: name.trim(),
        category,
        installmentValue: v,
        installmentCount: c,
        nextDueDate: dueDate,
      });
      toast.show(editId ? "Dívida atualizada" : "Dívida cadastrada");
      if (router.canGoBack()) router.back();
      else router.replace("/");
    } catch {
      toast.show("Erro ao salvar a dívida", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StackHeader
        title={editId ? "Editar Dívida" : "Nova Dívida"}
        subtitle={editId ? "Atualize os dados do parcelamento" : "Financiamentos e compras parceladas"}
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      />

      <KeyboardAwareScrollView bottomOffset={96} contentContainerStyle={{ paddingHorizontal: sp.lg, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
        <Field label="Nome *">
          <Input value={name} onChangeText={setName} placeholder="Ex.: Financiamento da Moto" testID="campo-divida-nome" />
        </Field>

        <Field label="Categoria">
          <SelectRow label="Selecione a categoria" value={category} icon="pricetag" onPress={() => setCatSheet(true)} testID="campo-divida-categoria" />
        </Field>

        <Field label="Valor da parcela *">
          <AmountInput value={value} onChangeText={setValue} testID="campo-divida-valor" />
        </Field>

        <Field label="Número de parcelas *" hint="Total de parcelas do contrato">
          <Input value={count} onChangeText={(t) => setCount(t.replace(/[^\d]/g, ""))} placeholder="Ex.: 24" keyboardType="number-pad" testID="campo-divida-parcelas" />
        </Field>

        <Field label="Próximo vencimento *">
          <SelectRow label="Selecione a data" value={formatDateBR(dueDate)} icon="calendar" onPress={() => setDateSheet(true)} testID="campo-divida-vencimento" />
        </Field>

        {err ? (
          <Text style={styles.error} testID="erro-divida">
            {err}
          </Text>
        ) : null}

        {/* Prévia */}
        {parseBRL(value) > 0 && parseInt(count, 10) > 0 ? (
          <View style={styles.preview} testID="previa-divida">
            <View style={styles.previewIcon}>
              <Ionicons name="calculator" size={18} color={colors.brand} />
            </View>
            <Text style={styles.previewText}>
              Total: {formatBRL(parseBRL(value) * parseInt(count, 10))} em {count}x de {formatBRL(parseBRL(value))}
            </Text>
          </View>
        ) : null}

        <View style={{ height: 96 }} />
      </KeyboardAwareScrollView>

      <KeyboardStickyView style={{ paddingBottom: insets.bottom + sp.md }}>
        <View style={{ paddingHorizontal: sp.lg }}>
          <PrimaryButton
            label={editId ? "Salvar Alterações" : "Cadastrar Dívida"}
            icon="checkmark"
            onPress={handleSave}
            disabled={saving}
            testID="salvar-divida"
          />
          {editId ? (
            <PrimaryButton
              label="Excluir dívida"
              icon="trash"
              variant="danger"
              onPress={() => setConfirmDelete(true)}
              testID="excluir-divida-form"
              style={{ marginTop: sp.sm }}
            />
          ) : null}
        </View>
      </KeyboardStickyView>

      <CategorySheet visible={catSheet} type="expense" value={category} onSelect={(c) => setCategory(c)} onClose={() => setCatSheet(false)} />
      <DateSheet visible={dateSheet} value={dueDate} onSelect={(d) => setDueDate(d)} onClose={() => setDateSheet(false)} />
      <ConfirmSheet
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Excluir dívida?"
        message={`${name || "Esta dívida"} será removida. Os lançamentos das parcelas já pagas continuam no histórico.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          if (!editId) return;
          deleteDebt.mutate(editId, {
            onSuccess: () => {
              toast.show("Dívida removida");
              if (router.canGoBack()) router.back();
      else router.replace("/");
            },
            onError: () => toast.show("Erro ao remover", "error"),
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
  preview: {
    flexDirection: "row",
    alignItems: "center",
    gap: sp.md,
    backgroundColor: alpha(colors.brand, 0.08),
    borderWidth: 1,
    borderColor: alpha(colors.brand, 0.28),
    borderRadius: rad.md,
    padding: sp.lg,
  },
  previewIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: alpha(colors.brand, 0.13),
    alignItems: "center",
    justifyContent: "center",
  },
  previewText: {
    flex: 1,
    color: colors.brandSecondary,
    fontSize: 13,
    fontFamily: fonts.semiBold,
    lineHeight: 18,
  },
}));
