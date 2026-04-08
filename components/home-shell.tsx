"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock3, FileSearch, Sparkles, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { GenerationModeSwitch } from "@/components/generation-mode-switch";
import { OllamaThinking } from "@/components/ollama-thinking";
import { GenerationMode, ResearchSession } from "@/types/research-session";

type HomeShellProps = {
  initialThemes: string[];
  initialCategories: string[];
  initialSelectedCategory: string;
  sessions: ResearchSession[];
};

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

function formatStatus(session: ResearchSession) {
  if (session.lpHypothesis) return "結果あり";
  if (session.decision) return "判定まで完了";
  if (session.scores) return "スコア済み";
  if (session.evidence.length > 0) return "調査中";
  return "開始直後";
}

export function HomeShell({ initialThemes, initialCategories, initialSelectedCategory, sessions }: HomeShellProps) {
  const router = useRouter();
  const [themes, setThemes] = useState(initialThemes);
  const [categories, setCategories] = useState(initialCategories);
  const [sessionList, setSessionList] = useState(sessions);
  const [selectedTheme, setSelectedTheme] = useState(initialThemes[0] ?? "");
  const [selectedCategory, setSelectedCategory] = useState(initialSelectedCategory);
  const [manualTheme, setManualTheme] = useState("");
  const [generationMode, setGenerationMode] = useState<GenerationMode>("thinking");
  const [error, setError] = useState<string | null>(null);
  const [thinkingVisible, setThinkingVisible] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function createSession(themeLabel: string) {
    startTransition(() => {
      requestJson<ResearchSession>("/api/sessions", {
        method: "POST",
        body: JSON.stringify({ themeLabel, generationMode }),
      })
        .then((session) => router.push(`/sessions/${session.id}`))
        .catch((requestError) => {
          setError(requestError instanceof Error ? requestError.message : "session を作れませんでした。");
        });
    });
  }

  function regenerateThemes(nextCategory = selectedCategory) {
    startTransition(() => {
      setError(null);
      setIsRegenerating(true);
      setThinkingVisible(true);

      Promise.all([
        requestJson<{ themes: string[]; suggestedCategory?: string | null }>("/api/home-themes", {
          method: "POST",
          body: JSON.stringify({ generationMode, category: nextCategory, currentCategories: categories }),
        }),
        new Promise((resolve) => setTimeout(resolve, 800)),
      ])
        .then(([payload]) => {
          setThemes(payload.themes);
          setSelectedTheme(payload.themes[0] ?? "");
          setSelectedCategory(nextCategory);
          if (payload.suggestedCategory) {
            setCategories((current) => {
              if (current.includes(payload.suggestedCategory as string)) {
                return current;
              }

              return [...current, payload.suggestedCategory as string].slice(-7);
            });
          }
          router.refresh();
        })
        .catch((requestError) => {
          setError(requestError instanceof Error ? requestError.message : "入口テーマを更新できませんでした。");
        })
        .finally(() => {
          setIsRegenerating(false);
          setThinkingVisible(false);
        });
    });
  }

  function removeSession(sessionId: string) {
    if (!window.confirm("この session を削除しますか？")) {
      return;
    }

    startTransition(() => {
      setError(null);
      setDeletingSessionId(sessionId);

      requestJson<{ ok: boolean }>(`/api/sessions/${sessionId}`, {
        method: "DELETE",
      })
        .then(() => {
          setSessionList((current) => current.filter((item) => item.id !== sessionId));
          router.refresh();
        })
        .catch((requestError) => {
          setError(requestError instanceof Error ? requestError.message : "session を削除できませんでした。");
        })
        .finally(() => {
          setDeletingSessionId(null);
        });
    });
  }

  return (
    <main className="app-shell">
      <OllamaThinking
        open={thinkingVisible}
        title="入口テーマを出しています"
        detail={`${selectedCategory} の中で、今日掘る価値がある入口を6つ出しています。`}
      />
      <section className="surface hero-panel hero-panel-centered">
        <div className="hero-center">
          <div className="eyebrow">Daily research workflow</div>
          <h1 className="hero-title hero-title-centered">
            痛みを拾って、
            <br />
            市場機会まで絞る。
          </h1>
          <p className="copy-muted hero-copy hero-copy-centered">
            毎日の調査を、迷わず進めるための作業面です。いまの STEP にだけ集中し、最後に結果をひとつの判断メモとして残します。
          </p>
          <div className="hero-approach-grid">
            <div className="hero-approach-card">
              <div className="hero-approach-title">痛みの声を集める</div>
              <p className="copy-muted">検索文を切りながら、同じ不満が何度も出る場所を拾います。</p>
            </div>
            <div className="hero-approach-card">
              <div className="hero-approach-title">問題をひとつに束ねる</div>
              <p className="copy-muted">散った証拠をまとめて、誰の何が面倒なのかを言い切ります。</p>
            </div>
            <div className="hero-approach-card">
              <div className="hero-approach-title">売れるかで切る</div>
              <p className="copy-muted">痛み、頻度、支払い意欲で見て、進むか止めるかを決めます。</p>
            </div>
          </div>
          <div className="chip-row chip-row-centered">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className={`chip ${selectedCategory === category ? "is-active" : ""}`}
                onClick={() => regenerateThemes(category)}
                disabled={isPending}
              >
                {category}
              </button>
            ))}
          </div>
          <div style={{ marginTop: 18, display: "flex", justifyContent: "center" }}>
            <GenerationModeSwitch value={generationMode} onChange={setGenerationMode} disabled={isPending} />
          </div>
        </div>

        <div className="surface-soft launcher-panel">
          <div className="launcher-head">
            <div className="icon-badge"><FileSearch size={20} /></div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 600 }}>今日の入り口を決める</div>
              <div className="copy-muted" style={{ marginTop: 4, fontSize: 14 }}>{selectedCategory} の中から入口を1つ選ぶ。必要なら出し直す。</div>
            </div>
          </div>

          <div className="theme-grid">
            {themes.map((theme, index) => (
              <button
                className={`theme-choice ${selectedTheme === theme ? "is-active" : ""}`}
                key={theme}
                onClick={() => setSelectedTheme(theme)}
                type="button"
              >
                <div className="theme-index">0{index + 1}</div>
                <div className="theme-label">{theme}</div>
              </button>
            ))}
          </div>

          <div className="surface evidence-queue-card" style={{ marginTop: 18 }}>
            <div className="summary-label">自分で入れる</div>
            <div className="field-grid" style={{ marginTop: 12, gridTemplateColumns: "minmax(0, 1fr) auto" }}>
              <div className="field">
                <label>手入力テーマ</label>
                <input
                  placeholder="例: フリーランスの見積もり管理"
                  value={manualTheme}
                  onChange={(event) => setManualTheme(event.target.value)}
                />
              </div>
              <div style={{ display: "flex", alignItems: "end" }}>
                <button
                  className="button-secondary"
                  type="button"
                  disabled={isPending || manualTheme.trim().length === 0}
                  onClick={() => createSession(manualTheme.trim())}
                >
                  この内容で始める
                </button>
              </div>
            </div>
          </div>

          <div className="launcher-footer">
            <div className="copy-muted" style={{ fontSize: 14 }}>カテゴリ: {selectedCategory} / 選択中: {selectedTheme}</div>
            <div className="button-row" style={{ justifyContent: "flex-end" }}>
              <button className="button-secondary" disabled={isPending} onClick={() => regenerateThemes()}>
                <Sparkles size={16} />
                {isRegenerating ? "更新中…" : "入り口を更新"}
              </button>
              <button className="button-primary" disabled={isPending || !selectedTheme} onClick={() => createSession(selectedTheme)}>
                {isPending && !isRegenerating ? "作成中…" : "このテーマで始める"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {error ? <div className="error-banner" style={{ marginTop: 20 }}>{error}</div> : null}

      <section className="surface panel" style={{ marginTop: 26 }}>
        <div className="resume-header">
          <div>
            <div className="eyebrow">Resume</div>
            <h2 className="panel-title">続きから開く</h2>
            <p className="copy-muted" style={{ marginTop: 12 }}>進行中は process 画面へ。完了済みは result 画面も開ける。</p>
          </div>
          <div className="feature-stack resume-cues">
            {[
              { title: "進行中は1STEPだけ出す", detail: "視線を散らさず判断を進める", icon: <Sparkles size={20} /> },
              { title: "最後に結果だけを見る", detail: "全体像は result 画面で確認", icon: <Clock3 size={20} /> },
            ].map((item) => (
              <div className="surface-soft feature-card" key={item.title}>
                <div className="icon-badge">{item.icon}</div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
                  <div className="copy-muted" style={{ marginTop: 4, fontSize: 14 }}>{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel-stack" style={{ marginTop: 20 }}>
          {sessionList.length === 0 ? (
            <div className="empty-box">
              まだ session はありません。
              <br />
              まずは今日のテーマをひとつ選ぶ。
            </div>
          ) : (
            sessionList.slice(0, 8).map((session) => (
              <div className="session-item" key={session.id}>
                <div className="session-head">
                  <div>
                    <div style={{ fontSize: 17, fontWeight: 600 }}>{session.theme?.label ?? "未選択"}</div>
                    <div className="copy-muted" style={{ marginTop: 4, fontSize: 14 }}>{session.updatedAt}</div>
                  </div>
                  <div className="button-row" style={{ justifyContent: "flex-end" }}>
                    <div className="status-badge">{session.generationMode === "fast" ? "高速" : "Thinking"}</div>
                    <div className="status-badge">{formatStatus(session)}</div>
                  </div>
                </div>
                <div className="button-row">
                  <Link className="button-secondary" href={`/sessions/${session.id}`}>
                    調査を開く
                  </Link>
                  {session.lpHypothesis ? (
                    <Link className="button-secondary" href={`/sessions/${session.id}/result`}>
                      結果を見る
                    </Link>
                  ) : null}
                  <button
                    className="button-secondary"
                    type="button"
                    disabled={isPending}
                    onClick={() => removeSession(session.id)}
                  >
                    <Trash2 size={16} />
                    {deletingSessionId === session.id ? "削除中…" : "削除"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
