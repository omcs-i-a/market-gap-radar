import { notFound, redirect } from "next/navigation";

import { SessionResultShell } from "@/components/session-result-shell";
import { getSession } from "@/lib/session-store";

export default async function SessionResultPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const session = await getSession(sessionId);

  if (!session) {
    notFound();
  }

  if (!session.lpHypothesis) {
    redirect(`/sessions/${sessionId}`);
  }

  return <SessionResultShell session={session} />;
}
