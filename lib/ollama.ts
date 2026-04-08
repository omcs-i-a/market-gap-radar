import { GenerationMode } from "@/types/research-session";

const OLLAMA_URL = "http://localhost:11434/api/chat";
const MODEL_BY_MODE: Record<GenerationMode, string> = {
  fast: "glm4:9b",
  thinking: "gemma4:e2b",
};

type OllamaResponse = {
  message?: {
    content?: string;
  };
};

type ChatJsonOptions = {
  temperature?: number;
};

function normalizeJsonCandidate(text: string) {
  return text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
}

function extractJsonBlock(text: string) {
  const normalized = normalizeJsonCandidate(text);
  const directMatch = normalized.match(/^[\[{][\s\S]*[\]}]$/);
  if (directMatch) {
    return directMatch[0];
  }

  const objectMatch = normalized.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    return objectMatch[0];
  }

  const arrayMatch = normalized.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    return arrayMatch[0];
  }

  throw new Error("JSON response not found in Ollama output.");
}

function parseJson<T>(text: string): T {
  const candidate = extractJsonBlock(text);

  try {
    return JSON.parse(candidate) as T;
  } catch (error) {
    const preview = candidate.slice(0, 400);
    throw new Error(
      `Failed to parse Ollama JSON response. ${error instanceof Error ? error.message : "Invalid JSON."} Preview: ${preview}`,
    );
  }
}

export function getModelForMode(mode: GenerationMode) {
  return MODEL_BY_MODE[mode];
}

export async function chatJson<T>(
  systemPrompt: string,
  userPrompt: string,
  mode: GenerationMode = "thinking",
  options?: ChatJsonOptions,
): Promise<T> {
  const response = await fetch(OLLAMA_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: getModelForMode(mode),
      format: "json",
      stream: false,
      options: {
        temperature: options?.temperature ?? 0.3,
      },
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: userPrompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama request failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as OllamaResponse;
  const content = payload.message?.content ?? "";

  return parseJson<T>(content);
}
