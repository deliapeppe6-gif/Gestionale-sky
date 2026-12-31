export function InArrivo({ titolo }: { titolo: string }) {
  return (
    <>
      <h1 className="text-2xl font-bold">{titolo}</h1>
      <p className="mt-2">Questa sezione arriva nel prossimo blocco. Per ora continua a usare il foglio.</p>
    </>
  );
}
