import { chiaveAI } from "@/features/assistente/chiave";
import { rispondiConAI, rispondiSenzaAI } from "@/features/assistente/motore";
import { leggiConfig, type Evento } from "@/features/assistente/tipi";
import { requireStaff } from "@/lib/auth";

export const maxDuration = 120;

export async function POST(request: Request) {
  const { supabase, utente } = await requireStaff();
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Non consentito", { status: 403 });
  const corpo = await request.json().catch(() => null) as { domanda?: unknown; storia?: unknown; mappa?: unknown; pagina?: unknown } | null;
  const domanda = typeof corpo?.domanda === "string" ? corpo.domanda.trim().slice(0, 2000) : "";
  if (!domanda) return new Response("Domanda mancante", { status: 400 });

  // solo testo alternato utente/assistente, e solo gli ultimi scambi
  const storia = (Array.isArray(corpo?.storia) ? corpo.storia : []).filter((x): x is { ruolo: "utente" | "assistente"; testo: string } =>
    (x?.ruolo === "utente" || x?.ruolo === "assistente") && typeof x.testo === "string" && x.testo.trim() !== "").map((x) => ({ ruolo: x.ruolo, testo: x.testo.slice(0, 6000) })).slice(-12);
  while (storia.length && storia[0].ruolo !== "utente") storia.shift();
  const mappa = (Array.isArray(corpo?.mappa) ? corpo.mappa : []).filter((x): x is [string, string] => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "string");

  const [impostazioni, permesso, usate] = await Promise.all([
    supabase.from("impostazioni").select("chiave, valore").in("chiave", ["assistente", "negozio"]),
    supabase.from("permessi").select("concesso").eq("chiave", "assistente").maybeSingle(), supabase.rpc("richieste_del_mese"),
  ]);
  if (utente.ruolo !== "admin" && permesso.data?.concesso === false) return new Response("Non hai il permesso di usare l'assistente.", { status: 403 });
  const config = leggiConfig(impostazioni.data?.find((x) => x.chiave === "assistente")?.valore);
  const negozio = String((impostazioni.data?.find((x) => x.chiave === "negozio")?.valore as { nome?: string } | undefined)?.nome ?? "");
  const chiave = chiaveAI();
  const finite = Number(usate.data ?? 0) >= config.limite;

  const codifica = new TextEncoder();
  const flusso = new ReadableStream({
    async start(uscita) {
      let aperto = true;
      const manda = (e: Evento) => { if (aperto) try { uscita.enqueue(codifica.encode(JSON.stringify(e) + "\n")); } catch { aperto = false; } };
      const contesto = { db: supabase, ruolo: utente.ruolo, config, pagina: typeof corpo?.pagina === "string" ? corpo.pagina.slice(0, 60) : "/", manda };
      try {
        if (chiave && config.attivo && !finite) await rispondiConAI(domanda, storia, mappa, negozio, contesto, chiave);
        else {
          if (chiave && config.attivo && finite) manda({ t: "passo", testo: "Limite mensile dell'AI raggiunto: rispondo con le regole" });
          await rispondiSenzaAI(domanda, contesto);
        }
      } catch (e) {
        console.error("Assistente", e instanceof Error ? e.name : "errore");
        manda({ t: "errore", testo: e instanceof Error && e.name === "TimeoutError" ? "Ci sto mettendo troppo. Prova con una domanda più precisa." : "Qualcosa non ha funzionato. Riprova." });
      }
      aperto = false;
      try { uscita.close(); } catch { /* chiuso dall'utente */ }
    },
  });
  return new Response(flusso, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
