export type Colonna<T> = { titolo: string; valore: (riga: T) => string | number | null | undefined };

/** Neutralizza i testi che Excel interpreterebbe come formule. */
const sicuro = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

const cella = (v: string | number | null | undefined) => {
  const t = typeof v === "number" ? String(v).replace(".", ",") : sicuro(v ?? "");
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** CSV per Excel italiano: separatore ";" e BOM UTF-8. */
export function toCsv<T>(colonne: Colonna<T>[], righe: T[]) {
  const linee = [colonne.map((c) => cella(c.titolo)), ...righe.map((r) => colonne.map((c) => cella(c.valore(r))))];
  return "\uFEFF" + linee.map((l) => l.join(";")).join("\r\n");
}

export async function toXlsx<T>(foglio: string, colonne: Colonna<T>[], righe: T[]) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(foglio);
  ws.columns = colonne.map((c) => ({ header: c.titolo, width: Math.max(14, c.titolo.length + 4) }));
  righe.forEach((r) => ws.addRow(colonne.map((c) => c.valore(r) ?? "")));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  return wb.xlsx.writeBuffer();
}
