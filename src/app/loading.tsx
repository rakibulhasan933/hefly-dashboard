export default function AdminDashboardLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading admin dashboard">
      <div className="h-8 w-52 animate-pulse bg-white border border-border" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse border border-border bg-white" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-64 animate-pulse border border-border bg-white" />
        <div className="h-64 animate-pulse border border-border bg-white" />
      </div>
    </div>
  );
}
