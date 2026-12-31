export default function Caricamento() {
  return (
    <div role="status" aria-label="Caricamento" className="space-y-4 motion-safe:animate-pulse">
      <div className="h-8 w-56 rounded bg-linea" />
      <div className="h-24 bg-white" />
      <div className="h-12 bg-white" />
      <div className="h-72 bg-white" />
    </div>
  );
}
