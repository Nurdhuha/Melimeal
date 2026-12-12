import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return val.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatInt(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return Math.round(val).toLocaleString("id-ID");
}

export const DBMP_GROUP_LABELS: Record<string, string> = {
  karbohidrat: "Karbohidrat",
  protein_hewani: "Protein Hewani",
  protein_nabati: "Protein Nabati",
  sayuran_a: "Sayuran A",
  sayuran_b: "Sayuran B",
  buah: "Buah",
  susu: "Susu",
  minyak: "Minyak / Lemak",
};
