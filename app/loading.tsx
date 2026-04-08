export default function Loading() {
  return (
    <main className="loading-shell">
      <div className="loading-block" />
      <div className="process-grid">
        <div className="loading-block" />
        <div className="loading-block" style={{ minHeight: 460 }} />
      </div>
    </main>
  );
}
