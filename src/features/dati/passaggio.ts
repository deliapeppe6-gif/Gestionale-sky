/** Porta la domanda dalla barra globale alla pagina "Chiedi ai dati".
 *  Resta in memoria: nell'indirizzo finirebbe nei log, e può contenere dati personali. */
export const passaggio: { domanda: string; contesto: string | null } = { domanda: "", contesto: null };
