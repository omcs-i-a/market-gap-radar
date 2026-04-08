import { NextResponse } from "next/server";

import { chatJson } from "@/lib/ollama";
import { buildScoringPrompt } from "@/lib/prompts";
import { assignScores } from "@/lib/session-machine";
import { getSession, saveSession } from "@/lib/session-store";

type ScoringResponse = {
  pain: number;
  painIntensity: number;
  frequency: number;
  underserved: number;
  willingnessToPay: number;
  rationale: string;
  painReason: string;
  frequencyReason: string;
  underservedReason: string;
  willingnessToPayReason: string;
  repeatedSignals: number;
};

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as { sessionId?: string };
    if (!payload.sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    const session = await getSession(payload.sessionId);
    if (!session || !session.theme || session.structuredFindings.length === 0) {
      return NextResponse.json({ error: "Findings are required before scoring." }, { status: 400 });
    }

    const response = await chatJson<ScoringResponse>(
      "You are a product researcher. Return valid JSON only.",
      buildScoringPrompt(session.theme.label, session.structuredFindings, session.evidence.length),
      session.generationMode,
    );

    const nextSession = assignScores(session, response);
    await saveSession(nextSession);
    return NextResponse.json(nextSession);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to score session." },
      { status: 500 },
    );
  }
}
