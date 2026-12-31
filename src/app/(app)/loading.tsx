export default function Caricamento() {
  return (
    <div role="status" aria-label="Caricamento" className="space-y-4 motion-safe:animate-pulse">
      <div className="h-20 rounded-3xl bg-linea" />
      <div className="h-24 rounded-2xl bg-white" />
      <div className="h-12 rounded-2xl bg-white" />
      <div className="h-72 rounded-2xl bg-white" />
    </div>
  );
}
