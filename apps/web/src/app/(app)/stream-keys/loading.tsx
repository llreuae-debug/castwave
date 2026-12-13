export default function StreamKeysLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-72 rounded-lg bg-muted" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-80 rounded-2xl bg-muted" />
        <div className="h-80 rounded-2xl bg-muted" />
      </div>
    </div>
  );
}
