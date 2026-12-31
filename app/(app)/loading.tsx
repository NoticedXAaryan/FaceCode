export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="grid animate-pulse gap-4">
      <div className="h-10 w-40 rounded-2xl bg-sunk" />
      <div className="h-32 rounded-3xl bg-sunk" />
      <div className="h-32 rounded-3xl bg-sunk" />
    </div>
  );
}
