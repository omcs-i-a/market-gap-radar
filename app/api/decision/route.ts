import { NextResponse } from "next/server";

import { assignDecision } from "@/lib/session-machine";
import { getSession, saveSession } from "@/lib/session-store";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as { sessionId?: string };
    if (!payload.sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    const session = await getSession(payload.sessionId);
    if (!session || !session.scores) {
      return NextResponse.json({ error: "Scores are required before decision." }, { status: 400 });
    }

    const nextSession = assignDecision(session);
    await saveSession(nextSession);
    return NextResponse.json(nextSession);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to build decision." },
      { status: 500 },
    );
  }
}
