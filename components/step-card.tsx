export function StepCard({
  step,
  title,
  description,
  whatToDo,
  whyItMatters,
  children,
}: {
  step: number;
  title: string;
  description: string;
  whatToDo?: string;
  whyItMatters?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="step-card">
      <div className="step-head">
        <div>
          <div className="eyebrow">STEP {step}</div>
          <h2 className="step-title">{title}</h2>
          <p className="copy-muted" style={{ marginTop: 8 }}>{description}</p>
        </div>
        <div className="step-index">{step}</div>
      </div>
      {whatToDo || whyItMatters ? (
        <div className="step-meta">
          {whatToDo ? (
            <div className="step-meta-item">
              <div className="summary-label">ここでやること</div>
              <p className="copy-muted" style={{ marginTop: 8 }}>{whatToDo}</p>
            </div>
          ) : null}
          {whyItMatters ? (
            <div className="step-meta-item">
              <div className="summary-label">なぜやるか</div>
              <p className="copy-muted" style={{ marginTop: 8 }}>{whyItMatters}</p>
            </div>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
