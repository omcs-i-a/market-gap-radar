import { NextResponse } from "next/server";

import { chatJson } from "@/lib/ollama";
import { buildFindingsPrompt } from "@/lib/prompts";
import { assignFindings } from "@/lib/session-machine";
import { getSession, saveSession } from "@/lib/session-store";

type FindingsResponse = {
  findings: Array<{
    problem: string;
    what: string;
    where: string;
    why: string;
    currentWorkaround: string;
    affectedUser: string;
    painSummary: string;
    evidenceIndexes: number[];
  }>;
};

type FindingsCandidate = FindingsResponse | FindingsResponse["findings"] | { items?: FindingsResponse["findings"] };

function normalizeFindingsResponse(payload: FindingsCandidate) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if ("findings" in payload && Array.isArray(payload.findings)) {
    return payload.findings;
  }

  if ("items" in payload && Array.isArray(payload.items)) {
    return payload.items;
  }

  return [];
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as { sessionId?: string };
    if (!payload.sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    const session = await getSession(payload.sessionId);
    if (!session || !session.theme || session.evidence.length === 0) {
      return NextResponse.json({ error: "Evidence is required before structuring findings." }, { status: 400 });
    }

    const response = await chatJson<FindingsCandidate>(
      "You are a product researcher. Return valid JSON only.",
      buildFindingsPrompt(session.theme.label, session.evidence),
      session.generationMode,
    );

    const findings = normalizeFindingsResponse(response);
    if (findings.length === 0) {
      return NextResponse.json(
        { error: "Findings response was empty or malformed." },
        { status: 502 },
      );
    }

    const nextSession = assignFindings(
      session,
      findings.map((item) => ({
        problem: item.problem,
        what: item.what ?? item.problem,
        where: item.where ?? "",
        why: item.why ?? "",
        currentWorkaround: item.currentWorkaround ?? "",
        affectedUser: item.affectedUser ?? "",
        painSummary: item.painSummary ?? "",
        evidenceIds: (item.evidenceIndexes ?? [])
          .map((index) => session.evidence[index]?.id)
          .filter((value): value is string => Boolean(value)),
      })),
    );

    await saveSession(nextSession);
    return NextResponse.json(nextSession);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to structure findings." },
      { status: 500 },
    );
  }
}
