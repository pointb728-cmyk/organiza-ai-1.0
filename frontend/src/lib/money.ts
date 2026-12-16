import dayjs from "dayjs";
import "dayjs/locale/pt-br";

dayjs.locale("pt-br");

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBRL(v: number): string {
  return brl.format(v ?? 0);
}

/** "2.500,00" style value for inputs */
export function formatBRLPlain(v: number): string {
  return (v ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Parses BR money input ("R$ 1.234,56", "1234,56", "1234.56") → number */
export function parseBRL(input: string): number {
  if (!input) return 0;
  let s = String(input).replace(/[^\d.,-]/g, "");
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else {
    const parts = s.split(".");
    if (parts.length > 2) s = parts.join("");
  }
  const v = parseFloat(s);
  return Number.isNaN(v) ? 0 : v;
}

export function round2(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

export function currentMonth(): string {
  return dayjs().format("YYYY-MM");
}

export function shiftMonth(month: string, delta: number): string {
  return dayjs(`${month}-01`).add(delta, "month").format("YYYY-MM");
}

export function monthLabelLong(month: string): string {
  return dayjs(`${month}-01`).format("MMMM / YYYY");
}

export function monthLabelShort(month: string): string {
  return dayjs(`${month}-01`).format("MMM/YYYY");
}

export function todayISO(): string {
  return dayjs().format("YYYY-MM-DD");
}

export function formatDateBR(iso: string): string {
  return dayjs(iso).format("DD/MM/YYYY");
}

export function formatDayMonth(iso: string): string {
  return dayjs(iso).format("DD MMM").toLowerCase().replace(".", "");
}

export function weekdayShort(iso: string): string {
  return dayjs(iso).format("ddd").toLowerCase().replace(".", "");
}

export interface DueInfo {
  text: string;
  overdue: boolean;
  days: number;
}

/** "Vence em 3 dias (19/12)" / "Vence hoje" / "Venceu há 2 dias (13/12)" */
export function dueLabel(dateISO: string): DueInfo {
  const d = dayjs(dateISO).startOf("day");
  const t = dayjs().startOf("day");
  const days = d.diff(t, "day");
  const dm = d.format("DD/MM");
  if (days === 0) return { text: "Vence hoje", overdue: false, days: 0 };
  if (days === 1) return { text: `Vence amanhã (${dm})`, overdue: false, days };
  if (days > 1) return { text: `Vence em ${days} dias (${dm})`, overdue: false, days };
  const abs = Math.abs(days);
  return { text: `Venceu há ${abs} ${abs === 1 ? "dia" : "dias"} (${dm})`, overdue: true, days };
}

export function daysInMonth(month: string): number {
  return dayjs(`${month}-01`).daysInMonth();
}

export function firstWeekdayOfMonth(month: string): number {
  return dayjs(`${month}-01`).day(); // 0 = Sunday
}

export function dayISO(month: string, day: number): string {
  return `${month}-${String(day).padStart(2, "0")}`;
}

export { dayjs };
