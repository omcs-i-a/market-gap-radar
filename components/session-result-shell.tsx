"use client";

import Link from "next/link";
import { ArrowLeft, Coins, FileText, Flag, Gauge, ScrollText } from "lucide-react";
import { useMemo, useState, useTransition } from "react";

import { GenerationModeSwitch } from "@/components/generation-mode-switch";
import { GenerationMode, ResearchSession } from "@/types/research-session";

function ResultSection({
  eyebrow,
  title,
  icon,
  children,
}: {
  eyebrow: string;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="surface panel">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div className="icon-badge">{icon}</div>
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h2 className="panel-title" style={{ marginTop: 6, fontSize: "1.55rem" }}>{title}</h2>
        </div>
      </div>
      <div style={{ marginTop: 24 }}>{children}</div>
    </section>
  );
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? "Request failed.");
  }

  return (await response.json()) as T;
}

export function SessionResultShell({ session: initialSession }: { session: ResearchSession }) {
  const [session, setSession] = useState(initialSession);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const scenarios = useMemo(() => session.lpHypothesis?.scenarios ?? [], [session.lpHypothesis?.scenarios]);

  function updateEconomics(field: "editablePrice" | "editableGrossMargin", value: number) {
    if (!session.lpHypothesis) return;
    setSession((current) =>
      current.lpHypothesis
        ? {
            ...current,
            lpHypothesis: {
              ...current.lpHypothesis,
              [field]: value,
            },
          }
        : current,
    );
  }

  function saveEconomics() {
    if (!session.lpHypothesis) return;
    startTransition(() => {
      setError(null);
      requestJson<ResearchSession>(`/api/sessions/${session.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          lpInputs: {
            editablePrice: session.lpHypothesis?.editablePrice,
            editableGrossMargin: session.lpHypothesis?.editableGrossMargin,
          },
        }),
      })
        .then((nextSession) => setSession(nextSession))
        .catch((requestError) => {
          setError(requestError instanceof Error ? requestError.message : "試算を更新できませんでした。");
        });
    });
  }

  function updateGenerationMode(nextMode: GenerationMode) {
    startTransition(() => {
      setError(null);
      requestJson<ResearchSession>(`/api/sessions/${session.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          generationMode: nextMode,
        }),
      })
        .then((nextSession) => setSession(nextSession))
        .catch((requestError) => {
          setError(requestError instanceof Error ? requestError.message : "生成モードを更新できませんでした。");
        });
    });
  }

  return (
    <main className="app-shell">
      <section className="surface hero-panel">
        <div className="hero-grid">
          <div>
            <div className="eyebrow">Result</div>
            <h1 className="hero-title" style={{ fontSize: "clamp(2.2rem, 5vw, 3.8rem)" }}>{session.theme?.label}</h1>
            <p className="copy-muted hero-copy">
              この session のテーマ、証拠、判断、LP 仮説を、ひとつの結果として読む。ここでは全体の整合を見る。
            </p>
            <div style={{ marginTop: 16 }}>
              <GenerationModeSwitch value={session.generationMode} onChange={updateGenerationMode} disabled={isPending} />
            </div>
          </div>
          <div className="button-row" style={{ justifyContent: "flex-end", alignSelf: "end" }}>
            <Link className="button-secondary" href={`/sessions/${session.id}`}>
              <ArrowLeft size={16} />
              プロセスへ戻る
            </Link>
            <Link className="button-secondary" href="/">ホーム</Link>
          </div>
        </div>
      </section>

      {error ? <div className="error-banner" style={{ marginTop: 20 }}>{error}</div> : null}

      <div className="result-stack" style={{ marginTop: 24 }}>
        <ResultSection eyebrow="Context" title="テーマと探索の入口" icon={<ScrollText size={20} />}>
          <div className="result-grid" style={{ gridTemplateColumns: "0.7fr 1.3fr" }}>
            <div className="surface-soft summary-card">
              <div className="summary-label">テーマ</div>
              <div className="summary-value" style={{ fontSize: 22 }}>{session.theme?.label}</div>
              <div className="summary-label" style={{ marginTop: 18 }}>選んだ方向</div>
              <div className="summary-value">
                {session.selectedThemeSuggestion?.label || "未選択"}
              </div>
              {session.selectedThemeSuggestion ? (
                <div className="copy-muted" style={{ marginTop: 8 }}>{session.selectedThemeSuggestion.reason}</div>
              ) : null}
              <div className="summary-label" style={{ marginTop: 18 }}>関連テーマ</div>
              <div className="chip-row" style={{ marginTop: 10 }}>
                {session.themeSuggestions.map((item, index) => (
                  <span className="chip" key={`${item.label}-${index}`}>{item.label}</span>
                ))}
              </div>
            </div>

            <div className="surface-soft summary-card">
              <div className="summary-label">検索クエリ</div>
              <div className="cards-grid cols-2" style={{ marginTop: 16 }}>
                {session.queries.map((item, index) => (
                  <div className="info-card" key={`${item.text}-${index}`}>
                    <div className="info-title">{item.text}</div>
                    <div className="copy-muted" style={{ marginTop: 8, fontSize: 14 }}>
                      {item.platform === "google" ? "Google" : "X"} の調べ方: {item.searchTactic}
                    </div>
                    <div className="chip-row" style={{ marginTop: 10 }}>
                      {item.supportTerms.map((term) => (
                        <span className="chip" key={term}>{term}</span>
                      ))}
                    </div>
                    <div className="info-copy" style={{ marginTop: 10 }}>{item.reason}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ResultSection>

        <ResultSection eyebrow="Evidence" title="証拠と問題整理" icon={<FileText size={20} />}>
          <div className="result-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div className="surface-soft summary-card">
              <div className="summary-label">集めた証拠</div>
              {session.cleansedEvidence ? (
                <div className="copy-muted" style={{ marginTop: 12 }}>
                  重複除外 {session.cleansedEvidence.duplicateSignalsRemoved} 件 / ノイズ除外 {session.cleansedEvidence.noiseSignalsRemoved} 件
                </div>
              ) : null}
              <div className="panel-stack" style={{ marginTop: 16 }}>
                {session.evidence.map((item) => (
                  <div className="info-card" key={item.id}>
                    <div className="info-title">{item.quote}</div>
                    <div className="info-copy">{item.sourceType}</div>
                    <div className="copy-muted" style={{ marginTop: 8, wordBreak: "break-all" }}>{item.url}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-soft summary-card">
              <div className="summary-label">構造化した問題</div>
              <div className="panel-stack" style={{ marginTop: 16 }}>
                {session.structuredFindings.map((item) => (
                  <div className="info-card" key={item.id}>
                    <div className="info-title">{item.problem}</div>
                    <div className="info-copy">{item.painSummary}</div>
                    <div className="copy-muted" style={{ marginTop: 10 }}>What: {item.what}</div>
                    <div className="copy-muted" style={{ marginTop: 8 }}>Where: {item.where}</div>
                    <div className="copy-muted" style={{ marginTop: 8 }}>Why: {item.why}</div>
                    <div className="copy-muted" style={{ marginTop: 10 }}>今のしのぎ方: {item.currentWorkaround}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ResultSection>

        <ResultSection eyebrow="JTBD" title="進めたい Job と因果仮説" icon={<ScrollText size={20} />}>
          <div className="result-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div className="surface-soft summary-card">
              <div className="summary-label">JTBD</div>
              <div className="panel-stack" style={{ marginTop: 16 }}>
                {session.jobsToBeDone.map((item) => (
                  <div className="info-card" key={item.id}>
                    <div className="info-title">{item.jobStatement}</div>
                    <div className="copy-muted" style={{ marginTop: 10 }}>Functional: {item.functionalJob}</div>
                    <div className="copy-muted" style={{ marginTop: 8 }}>Emotional: {item.emotionalJob}</div>
                    <div className="copy-muted" style={{ marginTop: 8 }}>Social: {item.socialJob}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="surface-soft summary-card">
              <div className="summary-label">因果仮説</div>
              <div className="panel-stack" style={{ marginTop: 16 }}>
                {session.causalHypotheses.map((item) => (
                  <div className="info-card" key={item.id}>
                    <div className="summary-label">{item.type}</div>
                    <div className="copy-muted" style={{ marginTop: 10 }}>{item.statement}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ResultSection>

        <ResultSection eyebrow="Decision" title="スコアと判定" icon={<Gauge size={20} />}>
          <div className="split-grid" style={{ gridTemplateColumns: "1.2fr 0.8fr" }}>
            <div className="stat-grid">
              {[
                ["Pain", session.scores?.painIntensity],
                ["Frequency", session.scores?.frequency],
                ["Underserved", session.scores?.underserved],
                ["WTP", session.scores?.willingnessToPay],
                ["Opportunity", session.scores?.opportunityScore],
              ].map(([label, value]) => (
                <div className="stat-card" key={label}>
                  <div className="stat-label">{label}</div>
                  <div className="stat-value">{value}</div>
                </div>
              ))}
            </div>

            <div className="surface-soft summary-card">
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--muted)", fontSize: 14 }}>
                <Flag size={16} />
                判定
              </div>
              <div className="status-badge" style={{ marginTop: 16 }}>{session.decision?.result}</div>
              <div className="copy-muted" style={{ marginTop: 16 }}>{session.decision?.reason}</div>
              <div className="copy-muted" style={{ marginTop: 16 }}>根拠: {session.scores?.rationale}</div>
              <div className="copy-muted" style={{ marginTop: 12 }}>{session.decision?.thresholdReason}</div>
            </div>
          </div>
          <div className="cards-grid cols-2" style={{ marginTop: 20 }}>
            {[
              ["Pain", "困りごとの強さ。放置したくない切実さを見る。", session.scores?.painReason],
              ["Frequency", "その痛みがどれくらい繰り返し起きるかを見る。", session.scores?.frequencyReason],
              ["Underserved", "既存手段で十分満たされていないかを見る。", session.scores?.underservedReason],
              ["WTP", "解決にお金を払う余地があるかを見る。", session.scores?.willingnessToPayReason],
              ["Opportunity", "Pain、Frequency、Underserved、WTP の平均値。", session.scores?.opportunityReason],
            ].map(([label, description, reason]) => (
              <div className="info-card" key={label}>
                <div className="summary-label">{label}</div>
                <div className="copy-muted" style={{ marginTop: 10 }}>{description}</div>
                <div className="copy-muted" style={{ marginTop: 12 }}>{reason}</div>
              </div>
            ))}
          </div>
        </ResultSection>

        <ResultSection eyebrow="Landing page" title="LP 仮説と簡易試算" icon={<Coins size={20} />}>
          <div className="split-grid" style={{ gridTemplateColumns: "0.9fr 1.1fr" }}>
            <div className="panel-stack">
              {session.valueProposition ? (
                <div className="surface-soft summary-card">
                  <div className="summary-label">Value Proposition</div>
                  <div className="copy-muted" style={{ marginTop: 12 }}>Pain Reliever: {session.valueProposition.painReliever}</div>
                  <div className="copy-muted" style={{ marginTop: 8 }}>Gain Creator: {session.valueProposition.gainCreator}</div>
                  <div className="copy-muted" style={{ marginTop: 8 }}>約束: {session.valueProposition.promise}</div>
                </div>
              ) : null}
              <div className="surface-soft summary-card">
                <div className="summary-label">ヒーローコピー</div>
                <div style={{ marginTop: 14, fontSize: 30, letterSpacing: "-0.04em", lineHeight: 1.3 }}>
                  {session.lpHypothesis?.heroCopy}
                </div>
                <p className="copy-muted" style={{ marginTop: 16 }}>{session.lpHypothesis?.valueProposition}</p>
                <p className="copy-muted" style={{ marginTop: 16 }}>想定ターゲット: {session.lpHypothesis?.assumedTargetUser}</p>
              </div>

              <div className="surface-soft summary-card">
                <div className="summary-label">試算の前提</div>
                <div className="field-grid" style={{ marginTop: 16 }}>
                  <div className="field">
                    <label>価格</label>
                    <input type="number" value={session.lpHypothesis?.editablePrice ?? 0} onChange={(event) => updateEconomics("editablePrice", Number(event.target.value))} />
                  </div>
                  <div className="field">
                    <label>粗利率</label>
                    <input type="number" step="0.01" value={session.lpHypothesis?.editableGrossMargin ?? 0} onChange={(event) => updateEconomics("editableGrossMargin", Number(event.target.value))} />
                  </div>
                </div>
                <div style={{ marginTop: 18 }}>
                  <button className="button-primary" disabled={isPending} onClick={saveEconomics}>
                    {isPending ? "更新中…" : "試算を更新"}
                  </button>
                </div>
              </div>
            </div>

            <div className="surface-soft summary-card">
              <div className="summary-label">CVR 別の見立て</div>
              <div style={{ marginTop: 16, overflowX: "auto" }}>
                <table className="result-table">
                  <thead>
                    <tr>
                      <th>CVR</th>
                      <th>必要クリック</th>
                      <th>許容CPC</th>
                      <th>CPA</th>
                      <th>月商</th>
                      <th>粗利</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scenarios.map((item) => (
                      <tr key={item.cvr}>
                        <td>{item.cvr}%</td>
                        <td>{item.requiredClicks}</td>
                        <td>{item.allowableCpc}円</td>
                        <td>{item.cpa}円</td>
                        <td>{item.monthlyRevenue}円</td>
                        <td>{item.grossProfit}円</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </ResultSection>

        {session.marketFeedback ? (
          <ResultSection eyebrow="Feedback" title="市場フィードバック" icon={<Flag size={20} />}>
            <div className="stat-grid">
              {[
                ["CTR", session.marketFeedback.ctr],
                ["CVR", session.marketFeedback.cvr],
                ["Scroll", session.marketFeedback.scrollDepth],
              ].map(([label, value]) => (
                <div className="stat-card" key={label}>
                  <div className="stat-label">{label}</div>
                  <div className="stat-value">{value ?? "-"}</div>
                </div>
              ))}
            </div>
            <div className="cards-grid cols-2" style={{ marginTop: 20 }}>
              <div className="info-card">
                <div className="summary-label">定性反応</div>
                <div className="copy-muted" style={{ marginTop: 12 }}>{session.marketFeedback.qualitativeResponse}</div>
              </div>
              <div className="info-card">
                <div className="summary-label">更新メモ</div>
                <div className="copy-muted" style={{ marginTop: 12 }}>{session.marketFeedback.bayesianUpdate}</div>
              </div>
            </div>
          </ResultSection>
        ) : null}
      </div>
    </main>
  );
}
