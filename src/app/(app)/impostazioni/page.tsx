import { InArrivo } from "@/components/InArrivo";
import { requireAdmin } from "@/lib/auth";

export default async function Pagina() {
  await requireAdmin();
  return <InArrivo titolo="Impostazioni" />;
}
