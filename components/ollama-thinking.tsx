export function OllamaThinking({
  open,
  title,
  detail,
}: {
  open: boolean;
  title: string;
  detail: string;
}) {
  if (!open) {
    return null;
  }

  return (
    <div className="thinking-overlay" role="status" aria-live="polite">
      <div className="thinking-card">
        <div className="thinking-orbit" aria-hidden="true">
          <span className="thinking-dot dot-1" />
          <span className="thinking-dot dot-2" />
          <span className="thinking-dot dot-3" />
          <span className="thinking-core" />
        </div>
        <div className="eyebrow">AI</div>
        <div className="thinking-title">{title}</div>
        <p className="copy-muted" style={{ marginTop: 10, textAlign: "center" }}>
          {detail}
        </p>
      </div>
    </div>
  );
}
