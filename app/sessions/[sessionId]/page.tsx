import { notFound } from "next/navigation";

import { SessionProcessShell } from "@/components/session-process-shell";
import { getSession } from "@/lib/session-store";

export default async function SessionProcessPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const session = await getSession(sessionId);

  if (!session) {
    notFound();
  }

  return <SessionProcessShell initialSession={session} />;
}
