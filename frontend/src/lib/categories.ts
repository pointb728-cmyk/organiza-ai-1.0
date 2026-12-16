import Ionicons from "@react-native-vector-icons/ionicons";
import type { TxType } from "@/src/db/schema";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export interface CategoryDef {
  name: string;
  icon: IconName;
  color: string;
  type: TxType;
}

export const INCOME_CATEGORIES: CategoryDef[] = [
  { name: "Salário", icon: "briefcase", color: "#10B981", type: "income" },
  { name: "Extra", icon: "sparkles", color: "#A7F3D0", type: "income" },
  { name: "Investimentos", icon: "trending-up", color: "#38BDF8", type: "income" },
  { name: "Outros", icon: "ellipsis-horizontal", color: "#94A3B8", type: "income" },
];

export const EXPENSE_CATEGORIES: CategoryDef[] = [
  { name: "Moradia", icon: "home", color: "#10B981", type: "expense" },
  { name: "Alimentação", icon: "fast-food", color: "#F59E0B", type: "expense" },
  { name: "Transporte", icon: "car", color: "#38BDF8", type: "expense" },
  { name: "Contas", icon: "receipt", color: "#A78BFA", type: "expense" },
  { name: "Lazer", icon: "game-controller", color: "#F472B6", type: "expense" },
  { name: "Saúde", icon: "medkit", color: "#2DD4BF", type: "expense" },
  { name: "Educação", icon: "school", color: "#60A5FA", type: "expense" },
  { name: "Compras", icon: "bag", color: "#FACC15", type: "expense" },
  { name: "Assinaturas", icon: "repeat", color: "#E879F9", type: "expense" },
  { name: "Outros", icon: "ellipsis-horizontal", color: "#94A3B8", type: "expense" },
];

export function categoriesFor(type: TxType): CategoryDef[] {
  return type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function categoryDef(name: string, type: TxType): CategoryDef {
  const list = categoriesFor(type);
  return list.find((c) => c.name === name) ?? { name, icon: "ellipsis-horizontal", color: "#94A3B8", type };
}
