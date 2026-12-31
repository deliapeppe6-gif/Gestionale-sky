import type { Col } from "../catalogo";
import type { Cella, Risultato } from "../esegui";

const numero = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });

export function mostra(v: Cella | undefined, col: Col): string {
  if (v === null || v === undefined || v === "") return "";
  if (col.tipo === "numero") return numero.format(Number(v));
  if (col.tipo === "si_no") return v ? "Sì" : "No";
  if (col.tipo === "data") return String(v).split("-").reverse().join("/");
  return col.valori ? String(v).replace(/_/g, " ") : String(v);
}

export function Tabella({ risultato }: { risultato: Risultato }) {
  const { colonne, righe } = risultato;
  return (
    <div className="max-h-[70dvh] overflow-auto overscroll-contain border border-linea bg-white">
      <table className="w-full whitespace-nowrap text-left text-sm">
        <thead className="sticky top-0 bg-inchiostro text-white">
          <tr>{colonne.map((c) => (
            <th key={c.chiave} scope="col" className={`px-3 py-3 ${c.col.tipo === "numero" ? "text-right" : ""}`}>{c.col.titolo}</th>
          ))}</tr>
        </thead>
        <tbody>
          {/* content-visibility: il browser non disegna le righe fuori schermo */}
          {righe.map((r, i) => (
            <tr key={String(r.id ?? i)} className="border-b border-linea even:bg-fondo [content-visibility:auto] [contain-intrinsic-size:auto_44px]">
              {colonne.map((c) => (
                <td key={c.chiave} className={`max-w-72 truncate px-3 py-3 ${c.col.tipo === "numero" ? "text-right" : ""} ${
                  c.col.tipo === "numero" && Number(r[c.chiave]) < 0 ? "font-semibold text-errore" : ""}`}>
                  {mostra(r[c.chiave], c.col)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
