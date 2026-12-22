export default function AdminTableLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading list">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-44 animate-pulse border border-border bg-white" />
        <div className="h-10 w-32 animate-pulse border border-border bg-white" />
      </div>
      <div className="h-14 w-full animate-pulse border border-border bg-white" />
      <div className="border border-border bg-white divide-y divide-border">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse bg-white/80 px-4 py-3" />
        ))}
      </div>
    </div>
  );
}
