import "server-only";

/** Chiave dell'AI, letta solo sul server. Il secondo nome è quello inserito per errore su Vercel:
 *  le variabili protette non si possono rinominare, quindi si accetta anche quello. */
export const chiaveAI = () => (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEI || "").trim() || null;
