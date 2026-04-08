import { DecisionResult, LpEconomicsScenario, ScoreSet, ThresholdCheck } from "@/types/research-session";

export const GO_THRESHOLDS = {
  opportunityScore: 7.0,
  pain: 7,
  frequency: 6,
  willingnessToPay: 6,
} as const;

export const LP_DEFAULTS = {
  targetCv: 30,
  testBudget: 10000,
  cvrScenarios: [3, 5, 10],
} as const;

export function computeOpportunityScore(
  input: Pick<ScoreSet, "painIntensity" | "frequency" | "underserved" | "willingnessToPay">,
) {
  return Number(
    (
      (input.painIntensity + input.frequency + input.underserved + input.willingnessToPay) /
      4
    ).toFixed(2),
  );
}

export function computeSignalDensity(repeatedSignals: number, totalSamples: number) {
  if (totalSamples <= 0) {
    return 0;
  }

  return Number((repeatedSignals / totalSamples).toFixed(2));
}

export function buildThresholdCheck(scores: ScoreSet): ThresholdCheck {
  return {
    opportunityScore: scores.opportunityScore >= GO_THRESHOLDS.opportunityScore,
    pain: scores.pain >= GO_THRESHOLDS.pain,
    frequency: scores.frequency >= GO_THRESHOLDS.frequency,
    willingnessToPay: scores.willingnessToPay >= GO_THRESHOLDS.willingnessToPay,
  };
}

export function buildDecision(scores: ScoreSet): DecisionResult {
  const thresholdCheck = buildThresholdCheck(scores);
  const result = Object.values(thresholdCheck).every(Boolean) ? "GO" : "NO-GO";
  const failedKeys = Object.entries(thresholdCheck)
    .filter(([, passed]) => !passed)
    .map(([key]) => key);

  const thresholdReason =
    failedKeys.length === 0
      ? "Opportunity、Pain、Frequency、WTP のすべてが固定閾値を超えた。"
      : `未達は ${failedKeys.join(", ")}。固定閾値を満たしていない。`;

  return {
    result,
    reason:
      result === "GO"
        ? "痛み、頻度、支払い意欲が基準を満たし、機会スコアも閾値を超えている。"
        : "固定閾値のいずれかを満たしていないため、現時点では見送り。",
    thresholdCheck,
    thresholdReason,
  };
}

export function buildLpScenarios(price: number, grossMargin: number): LpEconomicsScenario[] {
  return LP_DEFAULTS.cvrScenarios.map((cvr) => {
    const requiredClicks = Math.ceil(LP_DEFAULTS.targetCv / (cvr / 100));
    const allowableCpc = Number((LP_DEFAULTS.testBudget / requiredClicks).toFixed(2));
    const cpa = Number((LP_DEFAULTS.testBudget / LP_DEFAULTS.targetCv).toFixed(2));
    const monthlyRevenue = Number((LP_DEFAULTS.targetCv * price).toFixed(2));
    const grossProfit = Number((monthlyRevenue * grossMargin).toFixed(2));

    return {
      cvr,
      requiredClicks,
      allowableCpc,
      cpa,
      monthlyRevenue,
      grossProfit,
    };
  });
}
