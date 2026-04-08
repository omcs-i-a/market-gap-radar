import { NextResponse } from "next/server";

import { chatJson } from "@/lib/ollama";
import { buildLpPrompt } from "@/lib/prompts";
import { assignLpHypothesis } from "@/lib/session-machine";
import { getSession, saveSession } from "@/lib/session-store";

type LpResponse = {
  assumedTargetUser: string;
  painSummary: string;
  valueProposition: string;
  heroCopy: string;
  assumedPrice: number;
  assumedGrossMargin: number;
};

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as { sessionId?: string };
    if (!payload.sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    const session = await getSession(payload.sessionId);
    if (!session || !session.theme || !session.scores || !session.decision) {
      return NextResponse.json({ error: "Decision is required before LP hypothesis." }, { status: 400 });
    }

    const response = await chatJson<LpResponse>(
      "You are a product researcher. Return valid JSON only.",
      buildLpPrompt(session.theme.label, session.structuredFindings, session.scores.rationale),
      session.generationMode,
    );

    const nextSession = assignLpHypothesis(session, response);
    await saveSession(nextSession);
    return NextResponse.json(nextSession);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to build LP hypothesis." },
      { status: 500 },
    );
  }
}
