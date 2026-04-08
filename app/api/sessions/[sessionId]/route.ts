import { NextResponse } from "next/server";

import { createItemId } from "@/lib/ids";
import {
  assignCausalHypotheses,
  assignCleansedEvidence,
  assignJtbd,
  assignValueProposition,
  mergeSession,
  selectThemeSuggestion,
  updateLpInputs,
} from "@/lib/session-machine";
import { deleteSession, getSession, saveSession } from "@/lib/session-store";
import {
  CausalHypothesis,
  CleansedEvidence,
  EvidenceItem,
  EvidenceSourceType,
  GenerationMode,
  JTBDItem,
  MarketFeedback,
  StructuredFinding,
  ThemeSelection,
  ThemeSuggestion,
  ValueProposition,
} from "@/types/research-session";

type SessionPatchPayload = {
  theme?: ThemeSelection;
  selectedThemeSuggestion?: ThemeSuggestion;
  generationMode?: GenerationMode;
  queryNote?: string;
  evidence?: Array<Partial<EvidenceItem> & Omit<EvidenceItem, "id">>;
  cleansedEvidence?: CleansedEvidence;
  structuredFindings?: Array<Partial<StructuredFinding> & Omit<StructuredFinding, "id">>;
  jobsToBeDone?: Array<Partial<JTBDItem> & Omit<JTBDItem, "id">>;
  causalHypotheses?: Array<Partial<CausalHypothesis> & Omit<CausalHypothesis, "id">>;
  valueProposition?: ValueProposition;
  marketFeedback?: MarketFeedback;
  lpInputs?: {
    editablePrice: number;
    editableGrossMargin: number;
  };
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  const session = await getSession(sessionId);

  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  return NextResponse.json(session);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params;
    const session = await getSession(sessionId);

    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    const payload = (await request.json()) as SessionPatchPayload;
    let nextSession = session;

    if (payload.theme) {
      nextSession = mergeSession(nextSession, {
        theme: payload.theme,
        themeSuggestions: [],
        selectedThemeSuggestion: null,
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

    if (payload.selectedThemeSuggestion) {
      nextSession = selectThemeSuggestion(nextSession, payload.selectedThemeSuggestion);
    }

    if (payload.generationMode) {
      nextSession = mergeSession(nextSession, {
        generationMode: payload.generationMode,
      });
    }

    if (typeof payload.queryNote === "string") {
      nextSession = mergeSession(nextSession, {
        queryNote: payload.queryNote,
        queries: [],
      });
    }

    if (payload.evidence) {
      nextSession = mergeSession(nextSession, {
        evidence: payload.evidence.map((item) => ({
          ...item,
          id: item.id ?? createItemId("evidence"),
          sourceType: item.sourceType as EvidenceSourceType,
        })),
      });
    }

    if (payload.cleansedEvidence) {
      nextSession = assignCleansedEvidence(nextSession, payload.cleansedEvidence);
    }

    if (payload.structuredFindings) {
      nextSession = mergeSession(nextSession, {
        structuredFindings: payload.structuredFindings.map((item) => ({
          ...item,
          id: item.id ?? createItemId("finding"),
        })),
        jobsToBeDone: [],
        causalHypotheses: [],
        scores: null,
        decision: null,
        valueProposition: null,
        lpHypothesis: null,
        marketFeedback: null,
      });
    }

    if (payload.jobsToBeDone) {
      nextSession = assignJtbd(nextSession, payload.jobsToBeDone);
    }

    if (payload.causalHypotheses) {
      nextSession = assignCausalHypotheses(nextSession, payload.causalHypotheses);
    }

    if (payload.valueProposition) {
      nextSession = assignValueProposition(nextSession, payload.valueProposition);
    }

    if (payload.marketFeedback) {
      nextSession = mergeSession(nextSession, {
        marketFeedback: payload.marketFeedback,
      });
    }

    if (payload.lpInputs) {
      nextSession = updateLpInputs(
        nextSession,
        payload.lpInputs.editablePrice,
        payload.lpInputs.editableGrossMargin,
      );
    }

    await saveSession(nextSession);
    return NextResponse.json(nextSession);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update session." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params;
    const deleted = await deleteSession(sessionId);

    if (!deleted) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete session." },
      { status: 500 },
    );
  }
}
