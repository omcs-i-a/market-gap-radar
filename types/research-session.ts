export type EvidenceSourceType =
  | "forum"
  | "x"
  | "blog"
  | "news"
  | "review"
  | "video"
  | "other";

export type GenerationMode = "fast" | "thinking";

export type SessionStatus =
  | "draft"
  | "theme-selected"
  | "queries-prepared"
  | "voc-collected"
  | "cleansed"
  | "pain-structured"
  | "jtbd-defined"
  | "hypothesis-shaped"
  | "opportunity-evaluated"
  | "value-proposition-defined"
  | "pretotype-prepared"
  | "feedback-updated";

export type ThemeSelection = {
  label: string;
  source: "seed" | "history" | "manual";
  note?: string;
};

export type ThemeSuggestion = {
  label: string;
  category: "related" | "adjacent" | "pain-focused" | "segment-specific";
  reason: string;
};

export type QuerySuggestion = {
  platform: "google" | "x";
  text: string;
  supportTerms: string[];
  searchTactic: string;
  intent: string;
  reason: string;
};

export type EvidenceItem = {
  id: string;
  url: string;
  quote: string;
  sourceType: EvidenceSourceType;
  author: string;
  discoveredAt: string;
  publishedAt: string;
  notes: string;
};

export type StructuredFinding = {
  id: string;
  problem: string;
  what: string;
  where: string;
  why: string;
  currentWorkaround: string;
  affectedUser: string;
  painSummary: string;
  evidenceIds: string[];
};

export type CleansedEvidence = {
  duplicateSignalsRemoved: number;
  noiseSignalsRemoved: number;
  normalizedTopics: string[];
  semanticNotes: string;
};

export type JTBDItem = {
  id: string;
  actor: string;
  jobStatement: string;
  functionalJob: string;
  emotionalJob: string;
  socialJob: string;
};

export type CausalHypothesis = {
  id: string;
  type: "first-order" | "alternative" | "counterfactual";
  statement: string;
  confidence: "low" | "medium" | "high";
};

export type ScoreSet = {
  pain: number;
  painIntensity: number;
  frequency: number;
  underserved: number;
  willingnessToPay: number;
  opportunityScore: number;
  signalDensity: number;
  rationale: string;
  painReason: string;
  frequencyReason: string;
  underservedReason: string;
  willingnessToPayReason: string;
  opportunityReason: string;
};

export type ThresholdCheck = {
  opportunityScore: boolean;
  pain: boolean;
  frequency: boolean;
  willingnessToPay: boolean;
};

export type DecisionResult = {
  result: "GO" | "NO-GO";
  reason: string;
  thresholdCheck: ThresholdCheck;
  thresholdReason: string;
};

export type LpEconomicsScenario = {
  cvr: number;
  requiredClicks: number;
  allowableCpc: number;
  cpa: number;
  monthlyRevenue: number;
  grossProfit: number;
};

export type LpHypothesis = {
  assumedTargetUser: string;
  painSummary: string;
  valueProposition: string;
  heroCopy: string;
  assumedPrice: number;
  assumedGrossMargin: number;
  editablePrice: number;
  editableGrossMargin: number;
  targetCv: number;
  testBudget: number;
  scenarios: LpEconomicsScenario[];
};

export type ValueProposition = {
  targetSegment: string;
  jobToAdvance: string;
  painReliever: string;
  gainCreator: string;
  promise: string;
};

export type MarketFeedback = {
  ctr: number | null;
  cvr: number | null;
  scrollDepth: number | null;
  qualitativeResponse: string;
  bayesianUpdate: string;
};

export type ResearchSession = {
  id: string;
  status: SessionStatus;
  createdAt: string;
  updatedAt: string;
  generationMode: GenerationMode;
  theme: ThemeSelection | null;
  themeSuggestions: ThemeSuggestion[];
  selectedThemeSuggestion: ThemeSuggestion | null;
  queryNote: string;
  queries: QuerySuggestion[];
  evidence: EvidenceItem[];
  cleansedEvidence: CleansedEvidence | null;
  structuredFindings: StructuredFinding[];
  jobsToBeDone: JTBDItem[];
  causalHypotheses: CausalHypothesis[];
  scores: ScoreSet | null;
  decision: DecisionResult | null;
  valueProposition: ValueProposition | null;
  lpHypothesis: LpHypothesis | null;
  marketFeedback: MarketFeedback | null;
};
