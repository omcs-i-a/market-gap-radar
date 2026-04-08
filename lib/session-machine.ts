import { createItemId } from "@/lib/ids";
import { buildDecision, buildLpScenarios, computeOpportunityScore, computeSignalDensity, LP_DEFAULTS } from "@/lib/scoring";
import {
  CausalHypothesis,
  CleansedEvidence,
  DecisionResult,
  JTBDItem,
  LpHypothesis,
  QuerySuggestion,
  ResearchSession,
  ScoreSet,
  StructuredFinding,
  ThemeSelection,
  ThemeSuggestion,
  ValueProposition,
} from "@/types/research-session";

export function getSessionStatus(session: ResearchSession): ResearchSession["status"] {
  if (session.marketFeedback) return "feedback-updated";
  if (session.lpHypothesis) return "pretotype-prepared";
  if (session.valueProposition) return "value-proposition-defined";
  if (session.scores) return "opportunity-evaluated";
  if (session.causalHypotheses.length > 0) return "hypothesis-shaped";
  if (session.jobsToBeDone.length > 0) return "jtbd-defined";
  if (session.structuredFindings.length > 0) return "pain-structured";
  if (session.cleansedEvidence) return "cleansed";
  if (session.evidence.length > 0) return "voc-collected";
  if (session.queries.length > 0) return "queries-prepared";
  if (session.theme) return "theme-selected";
  return "draft";
}

export function mergeSession<T extends ResearchSession>(session: T, patch: Partial<T>): T {
  const nextSession = {
    ...session,
    ...patch,
    updatedAt: new Date().toISOString(),
  } as T;

  nextSession.status = getSessionStatus(nextSession);
  return nextSession;
}

export function assignTheme(session: ResearchSession, theme: ThemeSelection) {
  return mergeSession(session, {
    theme,
    themeSuggestions: [],
    selectedThemeSuggestion: null,
    queryNote: "",
    queries: [],
    evidence: [],
    cleansedEvidence: null,
    structuredFindings: [],
    jobsToBeDone: [],
    causalHypotheses: [],
    scores: null,
    decision: null,
    valueProposition: null,
    lpHypothesis: null,
    marketFeedback: null,
  });
}

export function assignThemeSuggestions(session: ResearchSession, suggestions: ThemeSuggestion[]) {
  return mergeSession(session, {
    themeSuggestions: suggestions,
    selectedThemeSuggestion: null,
    queryNote: "",
    queries: [],
    evidence: [],
    cleansedEvidence: null,
    structuredFindings: [],
    jobsToBeDone: [],
    causalHypotheses: [],
    scores: null,
    decision: null,
    valueProposition: null,
    lpHypothesis: null,
    marketFeedback: null,
  });
}

export function selectThemeSuggestion(session: ResearchSession, suggestion: ThemeSuggestion) {
  return mergeSession(session, {
    selectedThemeSuggestion: suggestion,
    queryNote: "",
    queries: [],
    evidence: [],
    cleansedEvidence: null,
    structuredFindings: [],
    jobsToBeDone: [],
    causalHypotheses: [],
    scores: null,
    decision: null,
    valueProposition: null,
    lpHypothesis: null,
    marketFeedback: null,
  });
}

export function assignQueries(session: ResearchSession, queries: QuerySuggestion[]) {
  return mergeSession(session, { queries });
}

export function assignFindings(
  session: ResearchSession,
  findings: Array<Omit<StructuredFinding, "id">>,
) {
  return mergeSession(session, {
    cleansedEvidence: session.cleansedEvidence,
    structuredFindings: findings.map((item) => ({
      ...item,
      id: createItemId("finding"),
    })),
  });
}

export function assignCleansedEvidence(session: ResearchSession, cleansedEvidence: CleansedEvidence) {
  return mergeSession(session, {
    cleansedEvidence,
    structuredFindings: [],
    jobsToBeDone: [],
    causalHypotheses: [],
    scores: null,
    decision: null,
    valueProposition: null,
    lpHypothesis: null,
    marketFeedback: null,
  });
}

export function assignJtbd(session: ResearchSession, jobsToBeDone: Array<Omit<JTBDItem, "id">>) {
  return mergeSession(session, {
    jobsToBeDone: jobsToBeDone.map((item) => ({
      ...item,
      id: createItemId("jtbd"),
    })),
    causalHypotheses: [],
    scores: null,
    decision: null,
    valueProposition: null,
    lpHypothesis: null,
    marketFeedback: null,
  });
}

export function assignCausalHypotheses(session: ResearchSession, causalHypotheses: Array<Omit<CausalHypothesis, "id">>) {
  return mergeSession(session, {
    causalHypotheses: causalHypotheses.map((item) => ({
      ...item,
      id: createItemId("hypothesis"),
    })),
    scores: null,
    decision: null,
    valueProposition: null,
    lpHypothesis: null,
    marketFeedback: null,
  });
}

export function assignScores(
  session: ResearchSession,
  input: Pick<
    ScoreSet,
    | "pain"
    | "painIntensity"
    | "frequency"
    | "underserved"
    | "willingnessToPay"
    | "rationale"
    | "painReason"
    | "frequencyReason"
    | "underservedReason"
    | "willingnessToPayReason"
  > & { repeatedSignals: number },
) {
  const opportunityScore = computeOpportunityScore(input);
  const scores: ScoreSet = {
    pain: input.pain,
    painIntensity: input.painIntensity,
    frequency: input.frequency,
    underserved: input.underserved,
    willingnessToPay: input.willingnessToPay,
    rationale: input.rationale,
    painReason: input.painReason,
    frequencyReason: input.frequencyReason,
    underservedReason: input.underservedReason,
    willingnessToPayReason: input.willingnessToPayReason,
    opportunityScore,
    opportunityReason: `Pain ${input.painIntensity}、Frequency ${input.frequency}、Underserved ${input.underserved}、WTP ${input.willingnessToPay} を平均して、Opportunity は ${opportunityScore} になった。`,
    signalDensity: computeSignalDensity(input.repeatedSignals, session.evidence.length),
  };

  return mergeSession(session, { scores });
}

export function assignDecision(session: ResearchSession, decision?: DecisionResult) {
  const nextDecision = decision ?? (session.scores ? buildDecision(session.scores) : null);
  return mergeSession(session, { decision: nextDecision });
}

export function assignLpHypothesis(
  session: ResearchSession,
  hypothesis: Omit<LpHypothesis, "editablePrice" | "editableGrossMargin" | "targetCv" | "testBudget" | "scenarios">,
) {
  const editablePrice = hypothesis.assumedPrice;
  const editableGrossMargin = hypothesis.assumedGrossMargin;

  return mergeSession(session, {
    lpHypothesis: {
      ...hypothesis,
      editablePrice,
      editableGrossMargin,
      targetCv: LP_DEFAULTS.targetCv,
      testBudget: LP_DEFAULTS.testBudget,
      scenarios: buildLpScenarios(editablePrice, editableGrossMargin),
    },
  });
}

export function assignValueProposition(session: ResearchSession, valueProposition: ValueProposition) {
  return mergeSession(session, {
    valueProposition,
    lpHypothesis: null,
    marketFeedback: null,
  });
}

export function updateLpInputs(session: ResearchSession, editablePrice: number, editableGrossMargin: number) {
  if (!session.lpHypothesis) {
    return session;
  }

  return mergeSession(session, {
    lpHypothesis: {
      ...session.lpHypothesis,
      editablePrice,
      editableGrossMargin,
      scenarios: buildLpScenarios(editablePrice, editableGrossMargin),
    },
  });
}
