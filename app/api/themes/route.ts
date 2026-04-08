import { NextResponse } from "next/server";

import { chatJson } from "@/lib/ollama";
import { buildThemePrompt } from "@/lib/prompts";
import { assignThemeSuggestions } from "@/lib/session-machine";
import { getSession, listHistoricalThemes, saveSession } from "@/lib/session-store";
import { ThemeSuggestion } from "@/types/research-session";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as { sessionId?: string };
    if (!payload.sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    const session = await getSession(payload.sessionId);
    if (!session || !session.theme) {
      return NextResponse.json({ error: "Theme is required before generating suggestions." }, { status: 400 });
    }

    const historicalThemes = await listHistoricalThemes();
    const response = await chatJson<{ suggestions: ThemeSuggestion[] }>(
      "You are a product researcher. Return valid JSON only.",
      buildThemePrompt(session.theme.label, historicalThemes, session.theme.note),
      session.generationMode,
    );

    const nextSession = assignThemeSuggestions(session, response.suggestions);
    await saveSession(nextSession);
    return NextResponse.json(nextSession);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate themes." },
      { status: 500 },
    );
  }
}
