import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import type { Tx } from "@/src/db/schema";
import { formatDateBR } from "./money";

/**
 * Writes content to a file and hands it to the user: share sheet on native,
 * direct browser download on web. 100% offline.
 */
export async function shareOrDownload(fileName: string, content: string, mime: string): Promise<"shared" | "downloaded"> {
  if (Platform.OS === "web") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return "downloaded";
  }
  const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(fileUri, content, { encoding: FileSystem.EncodingType.UTF8 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, { mimeType: mime, dialogTitle: fileName });
    return "shared";
  }
  throw new Error("Compartilhamento não disponível neste dispositivo");
}

/** Opens the system file picker and reads a picked text file. Returns null if canceled. */
export async function pickTextFile(): Promise<{ name: string; content: string } | null> {
  const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const content =
    Platform.OS === "web"
      ? await (asset.file ? asset.file.text() : (await fetch(asset.uri)).text())
      : await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.UTF8 });
  return { name: asset.name ?? "backup.json", content };
}

/** CSV of transactions (pt-BR Excel friendly: ";" separator + BOM). */
export function transactionsToCSV(txs: Tx[]): string {
  const head = "tipo;descricao;categoria;valor;data;status;observacoes";
  const rows = txs.map((t) => {
    const valor = t.amount.toFixed(2).replace(".", ",");
    const data = formatDateBR(t.date);
    const status = t.paid ? "Pago" : "Pendente";
    const desc = t.description.replace(/;/g, ",");
    const notes = (t.notes ?? "").replace(/;/g, ",").replace(/\n/g, " ");
    return `${t.type === "income" ? "Receita" : "Despesa"};${desc};${t.category};${valor};${data};${status};${notes}`;
  });
  return "\uFEFF" + [head, ...rows].join("\n");
}
