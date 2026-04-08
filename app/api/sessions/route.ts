import { NextResponse } from "next/server";

import { createSession, listSessions } from "@/lib/session-store";
import { GenerationMode } from "@/types/research-session";

export async function GET() {
  const sessions = await listSessions();
  return NextResponse.json(sessions);
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json().catch(() => ({}))) as { themeLabel?: string; generationMode?: GenerationMode };
    const session = await createSession(payload.themeLabel, payload.generationMode ?? "thinking");
    return NextResponse.json(session, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create session." },
      { status: 500 },
    );
  }
}
