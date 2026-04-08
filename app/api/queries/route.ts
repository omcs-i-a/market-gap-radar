import { NextResponse } from "next/server";

import { chatJson } from "@/lib/ollama";
import { buildQueryPrompt } from "@/lib/prompts";
import { assignQueries } from "@/lib/session-machine";
import { getSession, saveSession } from "@/lib/session-store";
import { QuerySuggestion } from "@/types/research-session";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as { sessionId?: string };
    if (!payload.sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    const session = await getSession(payload.sessionId);
    if (!session || !session.theme) {
      return NextResponse.json({ error: "Theme is required before generating queries." }, { status: 400 });
    }
    if (!session.selectedThemeSuggestion) {
      return NextResponse.json({ error: "Select a related theme before generating queries." }, { status: 400 });
    }

    const response = await chatJson<{ queries: QuerySuggestion[] }>(
      "You are a product researcher. Return valid JSON only.",
      buildQueryPrompt(session.theme.label, session.selectedThemeSuggestion.label, session.queryNote),
      session.generationMode,
    );

    const nextSession = assignQueries(session, response.queries);
    await saveSession(nextSession);
    return NextResponse.json(nextSession);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate queries." },
      { status: 500 },
    );
  }
}
