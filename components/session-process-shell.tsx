"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Radar, Sparkles, Target } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";

import { GenerationModeSwitch } from "@/components/generation-mode-switch";
import { OllamaThinking } from "@/components/ollama-thinking";
import { StepCard } from "@/components/step-card";
import { EvidenceItem, EvidenceSourceType, GenerationMode, ResearchSession } from "@/types/research-session";

type SessionProcessShellProps = {
  initialSession: ResearchSession;
};

type EvidenceDraft = Omit<EvidenceItem, "id">;
type StepKey =
  | "theme"
  | "related-themes"
  | "voc"
  | "cleansing"
  | "pain-structure"
  | "jtbd"
  | "causal-hypothesis"
  | "opportunity"
  | "value-proposition"
  | "pretotype-lp"
  | "feedback"
  | "done";

const EMPTY_EVIDENCE: EvidenceDraft = {
  url: "",
  quote: "",
  sourceType: "forum",
  author: "",
  discoveredAt: "",
  publishedAt: "",
  notes: "",
};

const STEP_ORDER: Array<{ key: Exclude<StepKey, "done">; title: string }> = [
  { key: "theme", title: "テーマ" },
  { key: "related-themes", title: "関連テーマ" },
  { key: "voc", title: "VoC 収集" },
  { key: "cleansing", title: "クレンジング" },
  { key: "pain-structure", title: "痛点構造化" },
  { key: "jtbd", title: "JTBD" },
  { key: "causal-hypothesis", title: "因果仮説" },
  { key: "opportunity", title: "Opportunity" },
  { key: "value-proposition", title: "Value Proposition" },
  { key: "pretotype-lp", title: "Pretotype LP" },
  { key: "feedback", title: "市場フィードバック" },
];

const STEP_GUIDE: Record<Exclude<StepKey, "done">, { what: string; why: string; aiTitle?: string; aiDetail?: string }> = {
  theme: {
    what: "この session の起点となるテーマを確認する。",
    why: "入口の粒度がズレると、後半の比較と判定がぶれるため。",
  },
  "related-themes": {
    what: "周辺テーマを広げて、次に追う痛みの方向を1つに絞る。",
    why: "最初に探索角度を決めないと、VoC が散って比較できなくなるため。",
    aiTitle: "関連テーマを出しています",
    aiDetail: "今のテーマの周辺にある痛みの切り口を洗い出しています。",
  },
  voc: {
    what: "生の不満、状況、感情が見える声を集める。",
    why: "解釈より先に raw signal を持たないと、構造化が思い込みになるため。",
    aiTitle: "検索クエリを出しています",
    aiDetail: "選んだ方向に沿って、痛みの声が見つかる検索文を作っています。",
  },
  cleansing: {
    what: "重複とノイズを外し、意味が近い声を同じ束に寄せる。",
    why: "同じ信号を別物として数えると、頻度も痛みも過大評価しやすいため。",
  },
  "pain-structure": {
    what: "What、Where、Why の3レイヤーで痛点を言い切る。",
    why: "不満の表層だけでなく、詰まりの場面と発生構造まで見ないと打ち手が浅くなるため。",
    aiTitle: "痛点を構造化しています",
    aiDetail: "集めた声をまとめて、What、Where、Why に分けています。",
  },
  jtbd: {
    what: "ユーザーが進めたい Progress を JTBD として定義する。",
    why: "不満の解消ではなく、前に進みたい仕事で捉えた方が提案価値を作りやすいため。",
  },
  "causal-hypothesis": {
    what: "有力仮説、別原因、反実仮想の3本で原因を置く。",
    why: "単一の説明に固定すると、間違った原因に合わせて価値提案を作るため。",
  },
  opportunity: {
    what: "頻度、強度、未充足度、支払い意欲で Opportunity を評価する。",
    why: "良さそうという印象ではなく、進むべき機会かを同じ物差しで切るため。",
    aiTitle: "Opportunity を評価しています",
    aiDetail: "痛みの強さ、頻度、未充足度、支払い意欲を見積もっています。",
  },
  "value-proposition": {
    what: "Pain Reliever、Gain Creator、検証する約束を言葉にする。",
    why: "何を作るかより先に、どんな進歩を約束するかを定めるため。",
  },
  "pretotype-lp": {
    what: "Job + Pain + Outcome を軸に Pretotype LP の仮説を作る。",
    why: "Solution の前に約束の強さを検証した方が、学習コストが小さいため。",
    aiTitle: "Pretotype LP を作っています",
    aiDetail: "約束が伝わる見出し、ターゲット、価格仮説をまとめています。",
  },
  feedback: {
    what: "CTR、CVR、Scroll、定性反応を見て仮説を更新する。",
    why: "最初の仮説は粗いので、市場反応で確率を更新して次のループに繋ぐため。",
  },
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

function getCurrentStep(session: ResearchSession): StepKey {
  if (!session.theme) return "theme";
  if (session.themeSuggestions.length === 0 || !session.selectedThemeSuggestion) return "related-themes";
  if (session.evidence.length === 0) return "voc";
  if (!session.cleansedEvidence) return "cleansing";
  if (session.structuredFindings.length === 0) return "pain-structure";
  if (session.jobsToBeDone.length === 0) return "jtbd";
  if (session.causalHypotheses.length === 0) return "causal-hypothesis";
  if (!session.scores || !session.decision) return "opportunity";
  if (!session.valueProposition) return "value-proposition";
  if (!session.lpHypothesis) return "pretotype-lp";
  if (!session.marketFeedback) return "feedback";
  return "done";
}

function getStepIndex(step: StepKey) {
  if (step === "done") return STEP_ORDER.length;
  return STEP_ORDER.findIndex((item) => item.key === step);
}

function compactSummary(session: ResearchSession) {
  return [
    session.theme ? { label: "テーマ", value: session.theme.label } : null,
    session.selectedThemeSuggestion ? { label: "調査方向", value: session.selectedThemeSuggestion.label } : null,
    session.structuredFindings[0] ? { label: "中心課題", value: session.structuredFindings[0].problem } : null,
    session.jobsToBeDone[0] ? { label: "JTBD", value: session.jobsToBeDone[0].jobStatement } : null,
    session.valueProposition ? { label: "約束", value: session.valueProposition.promise } : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));
}

function formatThresholdLabel(key: keyof NonNullable<ResearchSession["decision"]>["thresholdCheck"]) {
  if (key === "opportunityScore") return "Opportunity 7.0+";
  if (key === "pain") return "Pain 7+";
  if (key === "frequency") return "Frequency 6+";
  return "WTP 6+";
}

function formatMetricDescription(label: "Pain" | "Frequency" | "Underserved" | "WTP" | "Opportunity") {
  if (label === "Pain") return "その困りごとがどれだけ強いか。放置しにくさを見る。";
  if (label === "Frequency") return "同じ痛みがどれだけ反復するかを見る。";
  if (label === "Underserved") return "既存の回避策で十分満たされていないかを見る。";
  if (label === "WTP") return "解決のためにお金を払う余地があるかを見る。";
  return "Pain、Frequency、Underserved、WTP の平均値。";
}

export function SessionProcessShell({ initialSession }: SessionProcessShellProps) {
  const router = useRouter();
  const [session, setSession] = useState(initialSession);
  const [themeNote, setThemeNote] = useState(initialSession.theme?.note ?? "");
  const [queryNote, setQueryNote] = useState(initialSession.queryNote ?? "");
  const [manualRelatedTheme, setManualRelatedTheme] = useState("");
  const [evidenceDraft, setEvidenceDraft] = useState<EvidenceDraft>(EMPTY_EVIDENCE);
  const [error, setError] = useState<string | null>(null);
  const [selectedSuggestionLabel, setSelectedSuggestionLabel] = useState(initialSession.selectedThemeSuggestion?.label ?? "");
  const [selectedStepKey, setSelectedStepKey] = useState<Exclude<StepKey, "done"> | null>(null);
  const [thinkingVisible, setThinkingVisible] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [cleansingForm, setCleansingForm] = useState({
    duplicateSignalsRemoved: initialSession.cleansedEvidence?.duplicateSignalsRemoved ?? 0,
    noiseSignalsRemoved: initialSession.cleansedEvidence?.noiseSignalsRemoved ?? 0,
    normalizedTopics: initialSession.cleansedEvidence?.normalizedTopics.join("\n") ?? "",
    semanticNotes: initialSession.cleansedEvidence?.semanticNotes ?? "",
  });
  const [jtbdForm, setJtbdForm] = useState({
    actor: initialSession.jobsToBeDone[0]?.actor ?? "",
    jobStatement: initialSession.jobsToBeDone[0]?.jobStatement ?? "",
    functionalJob: initialSession.jobsToBeDone[0]?.functionalJob ?? "",
    emotionalJob: initialSession.jobsToBeDone[0]?.emotionalJob ?? "",
    socialJob: initialSession.jobsToBeDone[0]?.socialJob ?? "",
  });
  const [hypothesisForm, setHypothesisForm] = useState({
    firstOrder: initialSession.causalHypotheses.find((item) => item.type === "first-order")?.statement ?? "",
    alternative: initialSession.causalHypotheses.find((item) => item.type === "alternative")?.statement ?? "",
    counterfactual: initialSession.causalHypotheses.find((item) => item.type === "counterfactual")?.statement ?? "",
  });
  const [valuePropositionForm, setValuePropositionForm] = useState({
    targetSegment: initialSession.valueProposition?.targetSegment ?? "",
    jobToAdvance: initialSession.valueProposition?.jobToAdvance ?? "",
    painReliever: initialSession.valueProposition?.painReliever ?? "",
    gainCreator: initialSession.valueProposition?.gainCreator ?? "",
    promise: initialSession.valueProposition?.promise ?? "",
  });
  const [feedbackForm, setFeedbackForm] = useState({
    ctr: initialSession.marketFeedback?.ctr?.toString() ?? "",
    cvr: initialSession.marketFeedback?.cvr?.toString() ?? "",
    scrollDepth: initialSession.marketFeedback?.scrollDepth?.toString() ?? "",
    qualitativeResponse: initialSession.marketFeedback?.qualitativeResponse ?? "",
    bayesianUpdate: initialSession.marketFeedback?.bayesianUpdate ?? "",
  });

  const currentStep = useMemo(() => getCurrentStep(session), [session]);
  const currentStepIndex = useMemo(() => getStepIndex(currentStep), [currentStep]);
  const activeStep = useMemo<StepKey>(() => {
    if (selectedStepKey === null) return currentStep;
    const selectedIndex = STEP_ORDER.findIndex((item) => item.key === selectedStepKey);
    return selectedIndex <= currentStepIndex ? selectedStepKey : currentStep;
  }, [currentStep, currentStepIndex, selectedStepKey]);
  const summary = useMemo(() => compactSummary(session), [session]);
  const thinkingCopy = activeStep !== "done" ? STEP_GUIDE[activeStep] : null;
  const showThinking = thinkingVisible && ["related-themes", "voc", "pain-structure", "opportunity", "pretotype-lp"].includes(activeStep);

  useEffect(() => {
    if (selectedStepKey === null) return;
    const selectedIndex = STEP_ORDER.findIndex((item) => item.key === selectedStepKey);
    if (selectedIndex > currentStepIndex) {
      setSelectedStepKey(null);
    }
  }, [currentStepIndex, selectedStepKey]);

  async function patchSession(payload: Record<string, unknown>) {
    const nextSession = await requestJson<ResearchSession>(`/api/sessions/${session.id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    setSession(nextSession);
    if ("theme" in payload) {
      setThemeNote(nextSession.theme?.note ?? "");
    }
    if ("queryNote" in payload) {
      setQueryNote(nextSession.queryNote ?? "");
    }
    return nextSession;
  }

  function updateGenerationMode(nextMode: GenerationMode) {
    startTransition(() => {
      setError(null);
      patchSession({ generationMode: nextMode }).catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "生成モードを更新できませんでした。");
      });
    });
  }

  function runTask(task: () => Promise<void>) {
    startTransition(() => {
      setError(null);
      const usesOllama = ["related-themes", "voc", "pain-structure", "opportunity", "pretotype-lp"].includes(activeStep);

      if (usesOllama) {
        setThinkingVisible(true);
      }

      Promise.all([
        task(),
        usesOllama ? new Promise((resolve) => setTimeout(resolve, 800)) : Promise.resolve(),
      ])
        .catch((taskError) => {
          setError(taskError instanceof Error ? taskError.message : "処理に失敗しました。");
        })
        .finally(() => {
          if (usesOllama) {
            setThinkingVisible(false);
          }
        });
    });
  }

  function hasValidEvidenceDraft(draft: EvidenceDraft) {
    return Boolean(draft.url && draft.quote);
  }

  function clearEvidenceDraft() {
    setEvidenceDraft(EMPTY_EVIDENCE);
  }

  function buildEvidenceFromDraft(draft: EvidenceDraft): EvidenceDraft {
    const now = new Date().toISOString();
    return {
      ...draft,
      author: draft.author || "",
      discoveredAt: draft.discoveredAt || now,
      publishedAt: draft.publishedAt || now,
    };
  }

  function saveEvidenceDraft() {
    if (!hasValidEvidenceDraft(evidenceDraft)) {
      setError("URL と引用文を入れてから追加してください。");
      return;
    }

    runTask(async () => {
      const nextEvidence = [...session.evidence, buildEvidenceFromDraft(evidenceDraft)];
      await patchSession({ evidence: nextEvidence });
      clearEvidenceDraft();
    });
  }

  function proceedFromVoc() {
    runTask(async () => {
      const stagedEvidence = hasValidEvidenceDraft(evidenceDraft)
        ? [buildEvidenceFromDraft(evidenceDraft)]
        : [];

      if (stagedEvidence.length === 0 && session.evidence.length === 0) {
        throw new Error("少なくとも1件は声を追加してください。");
      }

      if (stagedEvidence.length > 0) {
        const nextEvidence = [...session.evidence, ...stagedEvidence];
        await patchSession({ evidence: nextEvidence });
        clearEvidenceDraft();
      }

      setSelectedStepKey(null);
    });
  }

  function stepAction(label: string, onClick?: () => void) {
    return (
      <button className="button-primary" disabled={isPending} onClick={onClick} type="button">
        {isPending ? <Sparkles size={16} /> : <ArrowRight size={16} />}
        {isPending ? "進行中…" : label}
      </button>
    );
  }

  function canOpenStep(stepKey: Exclude<StepKey, "done">) {
    return STEP_ORDER.findIndex((item) => item.key === stepKey) <= currentStepIndex;
  }

  function goToStep(stepKey: Exclude<StepKey, "done">) {
    if (!canOpenStep(stepKey)) return;
    setSelectedStepKey(stepKey === currentStep ? null : stepKey);
  }

  function renderStepBackButton() {
    if (activeStep === "done" || activeStep === "theme") {
      return null;
    }

    const activeIndex = getStepIndex(activeStep);
    const previousStep = STEP_ORDER[activeIndex - 1];
    if (!previousStep) {
      return null;
    }

    return (
      <button
        className="button-secondary"
        type="button"
        onClick={() => goToStep(previousStep.key)}
      >
        {`STEP ${activeIndex} に戻る`}
      </button>
    );
  }

  function renderStep() {
    if (activeStep === "related-themes") {
      return (
        <StepCard
          step={2}
          title="関連テーマを広げる"
          description="近い痛みをいくつか出し、次に掘る方向を決める。"
          whatToDo={STEP_GUIDE["related-themes"].what}
          whyItMatters={STEP_GUIDE["related-themes"].why}
        >
          {session.themeSuggestions.length === 0 ? (
            <div className="split-grid" style={{ gridTemplateColumns: "1fr 280px" }}>
              <div className="info-card">
                <div className="eyebrow">起点</div>
                <div style={{ marginTop: 12, fontSize: 32, letterSpacing: "-0.04em" }}>{session.theme?.label}</div>
                <p className="copy-muted" style={{ marginTop: 12 }}>
                  保存済みのテーマ履歴も踏まえて、次に掘る価値がある周辺テーマを出す。
                </p>
                <div className="field is-wide" style={{ marginTop: 18 }}>
                  <label>補足メモ</label>
                  <textarea
                    placeholder="例: 小規模チーム寄りで見たい、連絡の混線を重めに見たい"
                    value={themeNote}
                    onChange={(event) => setThemeNote(event.target.value)}
                  />
                </div>
              </div>
              <div className="surface-soft summary-card">
                <div className="eyebrow">この STEP で決めること</div>
                <p className="copy-muted" style={{ marginTop: 12 }}>どの方向に調査を広げるか。まだ深掘りしない。</p>
                <div style={{ marginTop: 22 }}>
                  {stepAction("候補を出す", () =>
                    runTask(async () => {
                      const nextTheme = session.theme
                        ? {
                            ...session.theme,
                            note: themeNote.trim() || undefined,
                          }
                        : null;

                      if (nextTheme) {
                        await patchSession({ theme: nextTheme });
                      }

                      const nextSession = await requestJson<ResearchSession>("/api/themes", {
                        method: "POST",
                        body: JSON.stringify({ sessionId: session.id }),
                      });
                      setSession(nextSession);
                      setSelectedSuggestionLabel("");
                    }),
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="info-card" style={{ marginBottom: 18 }}>
                <div className="eyebrow">選ぶ観点</div>
                <div style={{ marginTop: 10, fontSize: 18, fontWeight: 600 }}>次に掘る切り口を 1 つ選ぶ</div>
                <p className="copy-muted" style={{ marginTop: 8 }}>
                  ここで決めるのは「どの痛みを追いにいくか」。VoC 収集の土台になる。
                </p>
              </div>
              <div className="cards-grid cols-2">
                {session.themeSuggestions.map((item, index) => {
                  const active = selectedSuggestionLabel === item.label;
                  return (
                    <button
                      key={`${item.label}-${index}`}
                      type="button"
                      className={`theme-choice ${active ? "is-active" : ""}`}
                      onClick={() => setSelectedSuggestionLabel(item.label)}
                      style={{ minHeight: 0, padding: 20 }}
                    >
                      <div className="theme-index">{item.category}</div>
                      <div className="theme-label" style={{ marginTop: 16 }}>{item.label}</div>
                      <div className="copy-muted" style={{ marginTop: 10, fontSize: 14 }}>{item.reason}</div>
                    </button>
                  );
                })}
              </div>
              <div className="surface-soft summary-card" style={{ marginTop: 18 }}>
                <div className="eyebrow">自分で決める</div>
                <div style={{ marginTop: 10, fontSize: 18, fontWeight: 600 }}>切り口を手入力する</div>
                <p className="copy-muted" style={{ marginTop: 8 }}>
                  候補にない切り口で進めたい場合は、ここでそのまま決める。
                </p>
                <div className="field is-wide" style={{ marginTop: 16 }}>
                  <label>次に掘る切り口</label>
                  <input
                    placeholder="例: 見積もり確認の往復"
                    value={manualRelatedTheme}
                    onChange={(event) => setManualRelatedTheme(event.target.value)}
                  />
                </div>
                <div className="button-row" style={{ marginTop: 16, justifyContent: "flex-end" }}>
                  <button
                    className="button-secondary"
                    type="button"
                    disabled={isPending || manualRelatedTheme.trim().length === 0}
                    onClick={() => {
                      setSelectedSuggestionLabel(manualRelatedTheme.trim());
                    }}
                  >
                    この切り口を選ぶ
                  </button>
                </div>
              </div>
              <div className="row-between" style={{ marginTop: 22 }}>
                <div className="copy-muted" style={{ fontSize: 14 }}>
                  選択中: {selectedSuggestionLabel || "まだ未選択"}
                </div>
                <div className="button-row">
                  <button
                    className="button-secondary"
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      runTask(async () => {
                        const nextSession = await requestJson<ResearchSession>("/api/themes", {
                          method: "POST",
                          body: JSON.stringify({ sessionId: session.id }),
                        });
                        setSession(nextSession);
                        setSelectedSuggestionLabel("");
                      })
                    }
                  >
                    候補を出し直す
                  </button>
                  <button
                    className="button-primary"
                    type="button"
                    disabled={isPending || !selectedSuggestionLabel}
                    onClick={() =>
                      runTask(async () => {
                        const selected =
                          session.themeSuggestions.find((item) => item.label === selectedSuggestionLabel) ?? {
                            label: selectedSuggestionLabel,
                            category: "related" as const,
                            reason: "手入力で指定した切り口",
                          };
                        await patchSession({ selectedThemeSuggestion: selected });
                      })
                    }
                  >
                    この方向で進む
                  </button>
                </div>
              </div>
            </>
          )}
        </StepCard>
      );
    }

    if (activeStep === "voc") {
      return (
        <StepCard
          step={3}
          title="VoC を集める"
          description="Reddit、YouTube、Reviews などから、生の不満と文脈を拾う。"
          whatToDo={STEP_GUIDE.voc.what}
          whyItMatters={STEP_GUIDE.voc.why}
        >
          <div className="split-grid" style={{ gridTemplateColumns: "0.92fr 1.08fr" }}>
            <div className="panel-stack">
              <div className="surface-soft summary-card">
                <div className="eyebrow">収集先</div>
                <div className="panel-stack" style={{ marginTop: 14 }}>
                  {[
                    ["Reddit", "長文で背景が出やすい。状況説明と代替行動が拾える。"],
                    ["YouTube", "コメント欄で躓きと感情の熱量が見える。"],
                    ["Reviews", "継続的な不満、解約理由、改善要求がまとまって出る。"],
                  ].map(([label, copy]) => (
                    <div className="source-help-item" key={label}>
                      <div className="source-help-title">{label}</div>
                      <div className="copy-muted">{copy}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="surface-soft summary-card">
                <div className="row-between" style={{ alignItems: "center" }}>
                  <div>
                    <div className="eyebrow">検索クエリ</div>
                    <div className="copy-muted" style={{ marginTop: 8 }}>必要ならここで作る。VoC 収集の補助として使う。</div>
                  </div>
                  <button
                    className="button-secondary"
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      runTask(async () => {
                        await patchSession({ queryNote: queryNote.trim() });
                        const nextSession = await requestJson<ResearchSession>("/api/queries", {
                          method: "POST",
                          body: JSON.stringify({ sessionId: session.id }),
                        });
                        setSession(nextSession);
                      })
                    }
                  >
                    クエリを出す
                  </button>
                </div>
                <div className="field is-wide" style={{ marginTop: 16 }}>
                  <label>補足メモ</label>
                  <textarea
                    placeholder="例: レビューを優先、初心者ではなく実務利用の声を拾いたい"
                    value={queryNote}
                    onChange={(event) => setQueryNote(event.target.value)}
                  />
                </div>
                {session.queries.length > 0 ? (
                  <div className="panel-stack" style={{ marginTop: 16 }}>
                    {session.queries.map((item, index) => (
                      <div className="info-card" key={`${item.text}-${index}`}>
                        <div className="info-title">{item.text}</div>
                        <div className="copy-muted" style={{ marginTop: 8, fontSize: 14 }}>
                          {item.platform === "google" ? "Google" : "X"} の調べ方: {item.searchTactic}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-box" style={{ marginTop: 16 }}>まだありません。必要なら生成する。</div>
                )}
              </div>
            </div>

            <div className="surface-soft summary-card evidence-form-card">
              <div>
                <div className="eyebrow">VoC を追加</div>
                <div style={{ marginTop: 10, fontSize: 24, fontWeight: 600, letterSpacing: "-0.04em" }}>見つけた声を残す</div>
                <p className="copy-muted" style={{ marginTop: 8 }}>
                  1件ずつそのまま保存する。解釈や統合は次の STEP で行う。
                </p>
              </div>

              <div className="field-grid" style={{ marginTop: 18 }}>
                <div className="field is-wide">
                  <label>URL</label>
                  <input required value={evidenceDraft.url} onChange={(event) => setEvidenceDraft((current) => ({ ...current, url: event.target.value }))} />
                </div>
                <div className="field is-wide">
                  <label>引用文</label>
                  <textarea required value={evidenceDraft.quote} onChange={(event) => setEvidenceDraft((current) => ({ ...current, quote: event.target.value }))} />
                </div>
                <div className="field">
                  <label>出典タイプ</label>
                  <select value={evidenceDraft.sourceType} onChange={(event) => setEvidenceDraft((current) => ({ ...current, sourceType: event.target.value as EvidenceSourceType }))}>
                    {["forum", "review", "video", "blog", "x", "news", "other"].map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </div>
                <div className="field is-wide">
                  <label>メモ</label>
                  <textarea value={evidenceDraft.notes} onChange={(event) => setEvidenceDraft((current) => ({ ...current, notes: event.target.value }))} />
                </div>
              </div>

              <div className="surface evidence-queue-card" style={{ marginTop: 16 }}>
                <div className="row-between" style={{ alignItems: "center" }}>
                  <div>
                    <div className="summary-label">保存済み</div>
                    <div className="copy-muted" style={{ marginTop: 6, fontSize: 14 }}>{session.evidence.length} 件</div>
                  </div>
                  <div className="button-row" style={{ justifyContent: "flex-end" }}>
                    <button
                      className="button-primary"
                      type="button"
                      disabled={isPending || !hasValidEvidenceDraft(evidenceDraft)}
                      onClick={saveEvidenceDraft}
                    >
                      追加する
                    </button>
                    <button
                      className="button-secondary"
                      type="button"
                      disabled={isPending || (session.evidence.length === 0 && !hasValidEvidenceDraft(evidenceDraft))}
                      onClick={proceedFromVoc}
                    >
                      この件数で進む
                    </button>
                  </div>
                </div>
                <div className="copy-muted" style={{ marginTop: 12, fontSize: 14 }}>
                  入力中の1件は `追加する` で即保存される。未保存のままでも `この件数で進む` を押せば保存して進む。
                </div>
                {session.evidence.length > 0 ? (
                  <div className="panel-stack" style={{ marginTop: 14 }}>
                    {session.evidence.slice(-3).reverse().map((item) => (
                      <div className="evidence-preview-card is-saved" key={item.id}>
                        <div className="info-title">{item.quote}</div>
                        <div className="copy-muted" style={{ marginTop: 8, fontSize: 14 }}>
                          {item.sourceType}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-box" style={{ marginTop: 14 }}>まだ保存された声はありません。</div>
                )}
              </div>
            </div>
          </div>
        </StepCard>
      );
    }

    if (activeStep === "cleansing") {
      return (
        <StepCard
          step={4}
          title="声を整理する"
          description="同じ声と関係ない声を外し、同じ問題としてまとめ直す。"
          whatToDo={STEP_GUIDE.cleansing.what}
          whyItMatters={STEP_GUIDE.cleansing.why}
        >
          <div className="split-grid" style={{ gridTemplateColumns: "0.9fr 1.1fr" }}>
            <div className="surface-soft summary-card">
              <div className="summary-label">raw VoC</div>
              <div className="copy-muted" style={{ marginTop: 10 }}>
                いまある声は {session.evidence.length} 件。ここでは消さずに、どう整理したかだけを残す。
              </div>
              <div className="panel-stack" style={{ marginTop: 14 }}>
                {session.evidence.slice(0, 4).map((item) => (
                  <div className="info-card" key={item.id}>
                    <div className="info-title">{item.quote}</div>
                    <div className="copy-muted" style={{ marginTop: 8 }}>{item.sourceType}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="surface-soft summary-card">
              <div className="field-grid">
                <div className="field">
                  <label>同じ声だった件数</label>
                  <input
                    type="number"
                    value={cleansingForm.duplicateSignalsRemoved}
                    onChange={(event) => setCleansingForm((current) => ({ ...current, duplicateSignalsRemoved: Number(event.target.value) }))}
                  />
                </div>
                <div className="field">
                  <label>関係ない声を外した件数</label>
                  <input
                    type="number"
                    value={cleansingForm.noiseSignalsRemoved}
                    onChange={(event) => setCleansingForm((current) => ({ ...current, noiseSignalsRemoved: Number(event.target.value) }))}
                  />
                </div>
                <div className="field is-wide">
                  <label>同じ問題としてまとめた項目</label>
                  <textarea
                    placeholder="1行に1つ。例: 確認漏れ、進捗が追えない、連絡が散らばる"
                    value={cleansingForm.normalizedTopics}
                    onChange={(event) => setCleansingForm((current) => ({ ...current, normalizedTopics: event.target.value }))}
                  />
                </div>
                <div className="field is-wide">
                  <label>どうまとめたかのメモ</label>
                  <textarea
                    placeholder="例: 『見落とす』『抜ける』『追いきれない』は同じ問題としてまとめた"
                    value={cleansingForm.semanticNotes}
                    onChange={(event) => setCleansingForm((current) => ({ ...current, semanticNotes: event.target.value }))}
                  />
                </div>
              </div>
              <div className="button-row" style={{ marginTop: 24, justifyContent: "flex-end" }}>
                {stepAction("整えた内容を保存", () =>
                  runTask(async () => {
                    await patchSession({
                      cleansedEvidence: {
                        duplicateSignalsRemoved: cleansingForm.duplicateSignalsRemoved,
                        noiseSignalsRemoved: cleansingForm.noiseSignalsRemoved,
                        normalizedTopics: cleansingForm.normalizedTopics
                          .split("\n")
                          .map((item) => item.trim())
                          .filter(Boolean),
                        semanticNotes: cleansingForm.semanticNotes.trim(),
                      },
                    });
                  }),
                )}
              </div>
            </div>
          </div>
        </StepCard>
      );
    }

    if (activeStep === "pain-structure") {
      return (
        <StepCard
          step={5}
          title="痛点を 3 レイヤーで構造化する"
          description="What、Where、Why の順に、痛みを言い切る。"
          whatToDo={STEP_GUIDE["pain-structure"].what}
          whyItMatters={STEP_GUIDE["pain-structure"].why}
        >
          {session.structuredFindings.length > 0 ? (
            <>
              <div className="panel-stack">
                {session.structuredFindings.map((item) => (
                  <div className="info-card" key={item.id}>
                    <div className="info-title" style={{ fontSize: 18 }}>{item.problem}</div>
                    <div className="copy-muted" style={{ marginTop: 10 }}>What: {item.what}</div>
                    <div className="copy-muted" style={{ marginTop: 8 }}>Where: {item.where}</div>
                    <div className="copy-muted" style={{ marginTop: 8 }}>Why: {item.why}</div>
                    <div className="copy-muted" style={{ marginTop: 10 }}>今のしのぎ方: {item.currentWorkaround}</div>
                  </div>
                ))}
              </div>
              <div className="button-row" style={{ marginTop: 24, justifyContent: "flex-end" }}>
                <button
                  className="button-secondary"
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    runTask(async () => {
                      const nextSession = await requestJson<ResearchSession>("/api/findings", {
                        method: "POST",
                        body: JSON.stringify({ sessionId: session.id }),
                      });
                      setSession(nextSession);
                    })
                  }
                >
                  再構造化する
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="panel-stack">
                {session.evidence.map((item) => (
                  <div className="info-card" key={item.id}>
                    <div className="info-title">{item.quote}</div>
                    <div className="copy-muted" style={{ marginTop: 10 }}>{item.sourceType}</div>
                    {item.notes ? <div className="copy-muted" style={{ marginTop: 10 }}>メモ: {item.notes}</div> : null}
                  </div>
                ))}
              </div>
              <div className="button-row" style={{ marginTop: 28, justifyContent: "flex-end" }}>
                {stepAction("痛点を構造化する", () =>
                  runTask(async () => {
                    const nextSession = await requestJson<ResearchSession>("/api/findings", {
                      method: "POST",
                      body: JSON.stringify({ sessionId: session.id }),
                    });
                    setSession(nextSession);
                  }),
                )}
              </div>
            </>
          )}
        </StepCard>
      );
    }

    if (activeStep === "jtbd") {
      return (
        <StepCard
          step={6}
          title="JTBD に変換する"
          description="不満そのものではなく、進めたい Progress を言葉にする。"
          whatToDo={STEP_GUIDE.jtbd.what}
          whyItMatters={STEP_GUIDE.jtbd.why}
        >
          <div className="split-grid" style={{ gridTemplateColumns: "0.92fr 1.08fr" }}>
            <div className="surface-soft summary-card">
              <div className="summary-label">元の痛点</div>
              <div className="panel-stack" style={{ marginTop: 16 }}>
                {session.structuredFindings.map((item) => (
                  <div className="info-card" key={item.id}>
                    <div className="info-title">{item.problem}</div>
                    <div className="copy-muted" style={{ marginTop: 8 }}>Why: {item.why}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="surface-soft summary-card">
              <div className="field-grid">
                <div className="field">
                  <label>誰の Job か</label>
                  <input value={jtbdForm.actor} onChange={(event) => setJtbdForm((current) => ({ ...current, actor: event.target.value }))} />
                </div>
                <div className="field is-wide">
                  <label>Job Statement</label>
                  <textarea
                    placeholder="例: 見積もりと進行状況をひと目で把握し、確認待ちを減らしたい"
                    value={jtbdForm.jobStatement}
                    onChange={(event) => setJtbdForm((current) => ({ ...current, jobStatement: event.target.value }))}
                  />
                </div>
                <div className="field is-wide">
                  <label>Functional Job</label>
                  <textarea value={jtbdForm.functionalJob} onChange={(event) => setJtbdForm((current) => ({ ...current, functionalJob: event.target.value }))} />
                </div>
                <div className="field is-wide">
                  <label>Emotional Job</label>
                  <textarea value={jtbdForm.emotionalJob} onChange={(event) => setJtbdForm((current) => ({ ...current, emotionalJob: event.target.value }))} />
                </div>
                <div className="field is-wide">
                  <label>Social Job</label>
                  <textarea value={jtbdForm.socialJob} onChange={(event) => setJtbdForm((current) => ({ ...current, socialJob: event.target.value }))} />
                </div>
              </div>
              <div className="button-row" style={{ marginTop: 24, justifyContent: "flex-end" }}>
                {stepAction("JTBD を保存", () =>
                  runTask(async () => {
                    await patchSession({
                      jobsToBeDone: [
                        {
                          actor: jtbdForm.actor.trim(),
                          jobStatement: jtbdForm.jobStatement.trim(),
                          functionalJob: jtbdForm.functionalJob.trim(),
                          emotionalJob: jtbdForm.emotionalJob.trim(),
                          socialJob: jtbdForm.socialJob.trim(),
                        },
                      ],
                    });
                  }),
                )}
              </div>
            </div>
          </div>
        </StepCard>
      );
    }

    if (activeStep === "causal-hypothesis") {
      return (
        <StepCard
          step={7}
          title="因果仮説を置く"
          description="First-order、Alternative、Counterfactual の 3 本で考える。"
          whatToDo={STEP_GUIDE["causal-hypothesis"].what}
          whyItMatters={STEP_GUIDE["causal-hypothesis"].why}
        >
          <div className="field-grid">
            <div className="field is-wide">
              <label>First-order</label>
              <textarea
                placeholder="いまの痛みが起きる最有力の説明"
                value={hypothesisForm.firstOrder}
                onChange={(event) => setHypothesisForm((current) => ({ ...current, firstOrder: event.target.value }))}
              />
            </div>
            <div className="field is-wide">
              <label>Alternative</label>
              <textarea
                placeholder="別の原因仮説"
                value={hypothesisForm.alternative}
                onChange={(event) => setHypothesisForm((current) => ({ ...current, alternative: event.target.value }))}
              />
            </div>
            <div className="field is-wide">
              <label>Counterfactual</label>
              <textarea
                placeholder="もしこの条件が変われば痛みは弱まるか"
                value={hypothesisForm.counterfactual}
                onChange={(event) => setHypothesisForm((current) => ({ ...current, counterfactual: event.target.value }))}
              />
            </div>
          </div>
          <div className="button-row" style={{ marginTop: 24, justifyContent: "flex-end" }}>
            {stepAction("仮説を保存", () =>
              runTask(async () => {
                await patchSession({
                  causalHypotheses: [
                    { type: "first-order", statement: hypothesisForm.firstOrder.trim(), confidence: "medium" },
                    { type: "alternative", statement: hypothesisForm.alternative.trim(), confidence: "medium" },
                    { type: "counterfactual", statement: hypothesisForm.counterfactual.trim(), confidence: "medium" },
                  ].filter((item) => item.statement),
                });
              }),
            )}
          </div>
        </StepCard>
      );
    }

    if (activeStep === "opportunity") {
      return (
        <StepCard
          step={8}
          title="Opportunity を評価する"
          description="頻度、強度、未充足度、支払い意欲で切る。内部では GO / NO-GO も出す。"
          whatToDo={STEP_GUIDE.opportunity.what}
          whyItMatters={STEP_GUIDE.opportunity.why}
        >
          <div className="panel-stack">
            {session.causalHypotheses.map((item) => (
              <div className="info-card" key={item.id}>
                <div className="summary-label">{item.type}</div>
                <div className="copy-muted" style={{ marginTop: 10 }}>{item.statement}</div>
              </div>
            ))}
          </div>
          {session.scores ? (
            <div className="panel-stack" style={{ marginTop: 20 }}>
              {[
                ["Pain", session.scores.painIntensity, session.scores.painReason],
                ["Frequency", session.scores.frequency, session.scores.frequencyReason],
                ["Underserved", session.scores.underserved, session.scores.underservedReason],
                ["WTP", session.scores.willingnessToPay, session.scores.willingnessToPayReason],
                ["Opportunity", session.scores.opportunityScore, session.scores.opportunityReason],
              ].map(([label, value, reason]) => (
                <div className="surface-soft summary-card" key={label}>
                  <div className="summary-label">{label}</div>
                  <div className="copy-muted" style={{ marginTop: 10 }}>{formatMetricDescription(label as "Pain" | "Frequency" | "Underserved" | "WTP" | "Opportunity")}</div>
                  <div style={{ marginTop: 12, fontSize: 26, fontWeight: 600, letterSpacing: "-0.04em" }}>{value}</div>
                  <div className="copy-muted" style={{ marginTop: 12 }}>{reason}</div>
                </div>
              ))}
              <div className="split-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
                <div className="surface-soft summary-card">
                  <div className="summary-label">全体の見立て</div>
                  <div className="copy-muted" style={{ marginTop: 12 }}>{session.scores.rationale}</div>
                  <div className="copy-muted" style={{ marginTop: 12 }}>Opportunity = 4 指標の平均 = {session.scores.opportunityScore}</div>
                  <div className="copy-muted" style={{ marginTop: 8 }}>Signal Density = {session.scores.signalDensity}</div>
                </div>
                <div className="surface-soft summary-card">
                  <div className="summary-label">暫定判定</div>
                  <div className="status-badge" style={{ marginTop: 14 }}>{session.decision?.result}</div>
                  <div className="copy-muted" style={{ marginTop: 12 }}>{session.decision?.reason}</div>
                  <div className="copy-muted" style={{ marginTop: 12 }}>{session.decision?.thresholdReason}</div>
                  <div className="panel-stack" style={{ marginTop: 14 }}>
                    {Object.entries(session.decision?.thresholdCheck ?? {}).map(([key, passed]) => (
                      <div className="row-between" key={key}>
                        <span className="copy-muted">{formatThresholdLabel(key as keyof NonNullable<ResearchSession["decision"]>["thresholdCheck"])}</span>
                        <span className={`status-badge ${passed ? "is-pass" : "is-fail"}`}>{passed ? "pass" : "fail"}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
          <div className="button-row" style={{ marginTop: 28, justifyContent: "flex-end" }}>
            {stepAction("評価する", () =>
              runTask(async () => {
                const scoredSession = await requestJson<ResearchSession>("/api/scoring", {
                  method: "POST",
                  body: JSON.stringify({ sessionId: session.id }),
                });
                setSession(scoredSession);
                const decidedSession = await requestJson<ResearchSession>("/api/decision", {
                  method: "POST",
                  body: JSON.stringify({ sessionId: session.id }),
                });
                setSession(decidedSession);
              }),
            )}
          </div>
        </StepCard>
      );
    }

    if (activeStep === "value-proposition") {
      return (
        <StepCard
          step={9}
          title="Value Proposition を定義する"
          description="Pain Reliever と Gain Creator を分けて書く。"
          whatToDo={STEP_GUIDE["value-proposition"].what}
          whyItMatters={STEP_GUIDE["value-proposition"].why}
        >
          <div className="field-grid">
            <div className="field">
              <label>Target Segment</label>
              <input value={valuePropositionForm.targetSegment} onChange={(event) => setValuePropositionForm((current) => ({ ...current, targetSegment: event.target.value }))} />
            </div>
            <div className="field is-wide">
              <label>進めたい Job</label>
              <textarea value={valuePropositionForm.jobToAdvance} onChange={(event) => setValuePropositionForm((current) => ({ ...current, jobToAdvance: event.target.value }))} />
            </div>
            <div className="field is-wide">
              <label>Pain Reliever</label>
              <textarea value={valuePropositionForm.painReliever} onChange={(event) => setValuePropositionForm((current) => ({ ...current, painReliever: event.target.value }))} />
            </div>
            <div className="field is-wide">
              <label>Gain Creator</label>
              <textarea value={valuePropositionForm.gainCreator} onChange={(event) => setValuePropositionForm((current) => ({ ...current, gainCreator: event.target.value }))} />
            </div>
            <div className="field is-wide">
              <label>検証する約束</label>
              <textarea value={valuePropositionForm.promise} onChange={(event) => setValuePropositionForm((current) => ({ ...current, promise: event.target.value }))} />
            </div>
          </div>
          <div className="button-row" style={{ marginTop: 24, justifyContent: "flex-end" }}>
            {stepAction("Value Proposition を保存", () =>
              runTask(async () => {
                await patchSession({
                  valueProposition: {
                    targetSegment: valuePropositionForm.targetSegment.trim(),
                    jobToAdvance: valuePropositionForm.jobToAdvance.trim(),
                    painReliever: valuePropositionForm.painReliever.trim(),
                    gainCreator: valuePropositionForm.gainCreator.trim(),
                    promise: valuePropositionForm.promise.trim(),
                  },
                });
              }),
            )}
          </div>
        </StepCard>
      );
    }

    if (activeStep === "pretotype-lp") {
      return (
        <StepCard
          step={10}
          title="Pretotype LP を作る"
          description="Solution ではなく、まず約束を検証する。"
          whatToDo={STEP_GUIDE["pretotype-lp"].what}
          whyItMatters={STEP_GUIDE["pretotype-lp"].why}
        >
          <div className="split-grid" style={{ gridTemplateColumns: "1fr 320px" }}>
            <div className="info-card">
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--muted)", fontSize: 14 }}>
                <Target size={16} />
                判定: {session.decision?.result}
              </div>
              <div style={{ marginTop: 18, fontSize: 32, letterSpacing: "-0.04em" }}>
                約束を先に検証する。
              </div>
              <p className="copy-muted" style={{ marginTop: 16 }}>
                Headline は Job + Pain + Outcome を軸に作る。中身は後で詰める。
              </p>
              {session.valueProposition ? (
                <div className="surface-soft summary-card" style={{ marginTop: 18 }}>
                  <div className="summary-label">いまの約束</div>
                  <div className="copy-muted" style={{ marginTop: 12 }}>{session.valueProposition.promise}</div>
                </div>
              ) : null}
            </div>
            <div className="surface-soft summary-card">
              <div className="eyebrow">次に出るもの</div>
              <div className="panel-stack" style={{ marginTop: 16 }}>
                {["Headline", "想定ターゲット", "価格仮説", "簡易試算"].map((item) => (
                  <div key={item} style={{ color: "var(--muted)" }}>{item}</div>
                ))}
              </div>
            </div>
          </div>
          {session.lpHypothesis ? (
            <div className="surface-soft summary-card" style={{ marginTop: 20 }}>
              <div className="summary-label">生成済み</div>
              <div style={{ marginTop: 14, fontSize: 28, letterSpacing: "-0.04em" }}>{session.lpHypothesis.heroCopy}</div>
              <div className="copy-muted" style={{ marginTop: 12 }}>{session.lpHypothesis.valueProposition}</div>
            </div>
          ) : null}
          <div className="button-row" style={{ marginTop: 28, justifyContent: "flex-end" }}>
            {stepAction("Pretotype LP を作る", () =>
              runTask(async () => {
                const nextSession = await requestJson<ResearchSession>("/api/lp-hypothesis", {
                  method: "POST",
                  body: JSON.stringify({ sessionId: session.id }),
                });
                setSession(nextSession);
              }),
            )}
          </div>
        </StepCard>
      );
    }

    if (activeStep === "feedback") {
      return (
        <StepCard
          step={11}
          title="市場フィードバックで更新する"
          description="CTR、CVR、Scroll、定性反応を見て、仮説を更新する。"
          whatToDo={STEP_GUIDE.feedback.what}
          whyItMatters={STEP_GUIDE.feedback.why}
        >
          <div className="field-grid">
            <div className="field">
              <label>CTR</label>
              <input value={feedbackForm.ctr} onChange={(event) => setFeedbackForm((current) => ({ ...current, ctr: event.target.value }))} />
            </div>
            <div className="field">
              <label>CVR</label>
              <input value={feedbackForm.cvr} onChange={(event) => setFeedbackForm((current) => ({ ...current, cvr: event.target.value }))} />
            </div>
            <div className="field">
              <label>Scroll</label>
              <input value={feedbackForm.scrollDepth} onChange={(event) => setFeedbackForm((current) => ({ ...current, scrollDepth: event.target.value }))} />
            </div>
            <div className="field is-wide">
              <label>Qualitative Response</label>
              <textarea value={feedbackForm.qualitativeResponse} onChange={(event) => setFeedbackForm((current) => ({ ...current, qualitativeResponse: event.target.value }))} />
            </div>
            <div className="field is-wide">
              <label>Bayesian Update</label>
              <textarea
                placeholder="例: 支払い意欲は維持、ターゲットはさらに絞る"
                value={feedbackForm.bayesianUpdate}
                onChange={(event) => setFeedbackForm((current) => ({ ...current, bayesianUpdate: event.target.value }))}
              />
            </div>
          </div>
          <div className="button-row" style={{ marginTop: 24, justifyContent: "flex-end" }}>
            {stepAction("フィードバックを保存", () =>
              runTask(async () => {
                await patchSession({
                  marketFeedback: {
                    ctr: feedbackForm.ctr ? Number(feedbackForm.ctr) : null,
                    cvr: feedbackForm.cvr ? Number(feedbackForm.cvr) : null,
                    scrollDepth: feedbackForm.scrollDepth ? Number(feedbackForm.scrollDepth) : null,
                    qualitativeResponse: feedbackForm.qualitativeResponse.trim(),
                    bayesianUpdate: feedbackForm.bayesianUpdate.trim(),
                  },
                });
              }),
            )}
          </div>
        </StepCard>
      );
    }

    if (activeStep === "done") {
      return (
        <div className="surface panel">
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--muted)", fontSize: 14 }}>
            <Sparkles size={16} />
            仮説はひと巡りしました
          </div>
          <h2 className="panel-title" style={{ fontSize: "2.4rem" }}>
            次は結果を見て、
            <br />
            もう一周する。
          </h2>
          <p className="copy-muted" style={{ marginTop: 16, maxWidth: 720 }}>
            ここで終わりではなく、結果とフィードバックを見て次のループに入る。必要ならテーマや JTBD を狭めてもう一度回す。
          </p>
          <div className="button-row" style={{ marginTop: 30 }}>
            <Link className="button-primary" href={`/sessions/${session.id}/result`}>
              結果を開く
            </Link>
            <button className="button-secondary" type="button" onClick={() => router.push(`/sessions/${session.id}`)}>
              process を見直す
            </button>
          </div>
        </div>
      );
    }

    return (
      <StepCard
        step={1}
        title="テーマを確認する"
        description="この session の起点を見直す。"
        whatToDo={STEP_GUIDE.theme.what}
        whyItMatters={STEP_GUIDE.theme.why}
      >
        <div className="empty-box">テーマ情報が見つかりません。ホームから作り直す。</div>
      </StepCard>
    );
  }

  return (
    <main className="app-shell">
      <OllamaThinking
        open={showThinking}
        title={thinkingCopy?.aiTitle ?? "AI が材料を整えています"}
        detail={thinkingCopy?.aiDetail ?? "いま必要な判断材料だけをまとめています。"}
      />

      <header className="surface process-header process-header-refined">
        <div className="process-head-row">
          <div>
            <div className="eyebrow">Research process</div>
            <h1 className="process-title">{session.theme?.label}</h1>
            <p className="copy-muted" style={{ marginTop: 14, maxWidth: 760 }}>
              関連テーマを決めたら、VoC から Pretotype までを順に詰める。必要な STEP だけ進める。
            </p>
            <div style={{ marginTop: 16 }}>
              <GenerationModeSwitch value={session.generationMode} onChange={updateGenerationMode} disabled={isPending} />
            </div>
          </div>
          <div className="button-row">
            <Link className="button-secondary" href="/">ホーム</Link>
            {session.lpHypothesis ? <Link className="button-secondary" href={`/sessions/${session.id}/result`}>結果へ</Link> : null}
          </div>
        </div>

        <div className="status-rail">
          {STEP_ORDER.map((step, index) => {
            const done = index < currentStepIndex;
            const active = index === currentStepIndex && currentStep !== "done";
            const viewing = step.key === activeStep;
            const canOpen = canOpenStep(step.key);

            return (
              <button
                className={`rail-step ${active ? "is-active" : ""} ${done ? "is-done" : ""} ${viewing ? "is-viewing" : ""}`}
                key={step.key}
                type="button"
                disabled={!canOpen}
                onClick={() => goToStep(step.key)}
              >
                <div className="rail-top">
                  <span className="rail-number">{String(index + 1).padStart(2, "0")}</span>
                  {done ? <Check size={16} /> : active ? <Radar size={16} /> : null}
                </div>
                <div className="rail-title">{step.title}</div>
              </button>
            );
          })}
        </div>
      </header>

      {error ? <div className="error-banner" style={{ marginTop: 20 }}>{error}</div> : null}

      <section className="process-grid process-grid-refined">
        <aside className="panel-stack">
          <div className="surface-soft sidebar-card">
            <div className="eyebrow">今の位置</div>
            <div style={{ marginTop: 12, fontSize: 28, letterSpacing: "-0.04em" }}>
              {activeStep === "done" ? "次のループへ" : STEP_ORDER[getStepIndex(activeStep)]?.title}
            </div>
            <p className="copy-muted" style={{ marginTop: 12 }}>
              {activeStep === "done"
                ? "フィードバックまでまとまりました。"
                : selectedStepKey && activeStep !== currentStep
                  ? "完了済みの STEP を見直しています。"
                  : "この STEP が終わるまで、他は広げない。"}
            </p>
          </div>

          <div className="surface-soft summary-card">
            <div className="eyebrow">材料</div>
            <div className="summary-list">
              {summary.length === 0 ? (
                <div className="empty-box">まだ材料はありません。</div>
              ) : (
                summary.map((item) => (
                  <div key={item.label}>
                    <div className="summary-label">{item.label}</div>
                    <div className="summary-value">{item.value}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>

        <div className="panel-stack">
          {renderStepBackButton()}
          {renderStep()}
        </div>
      </section>
    </main>
  );
}
