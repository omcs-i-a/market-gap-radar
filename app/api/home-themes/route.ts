import { NextResponse } from "next/server";

import { chatJson } from "@/lib/ollama";
import { buildHomeThemesPrompt } from "@/lib/prompts";
import { DEFAULT_CATEGORY_THEMES, listHistoricalThemes, readHomeSeedState, readSeedThemes, writeSeedThemes } from "@/lib/session-store";
import { GenerationMode } from "@/types/research-session";

type HomeThemesResponse = {
  themes: string[];
  suggestedCategory?: string;
};

function isValidHomeTheme(theme: string) {
  const value = theme.trim();
  return value.length >= 4 && value.length <= 14 && !/[。、「」（）]/.test(value);
}

function getThemeAnchor(theme: string) {
  return theme.split("の")[0]?.trim() ?? theme.trim();
}

function pickDiverseThemes(themes: string[]) {
  const picked: string[] = [];
  const usedAnchors = new Set<string>();

  for (const theme of themes) {
    const anchor = getThemeAnchor(theme);
    if (usedAnchors.has(anchor)) {
      continue;
    }

    picked.push(theme);
    usedAnchors.add(anchor);

    if (picked.length === 6) {
      break;
    }
  }

  return picked;
}

function fillThemes(primary: string[], fallback: string[]) {
  const merged = [...primary];

  for (const theme of fallback) {
    if (merged.includes(theme)) {
      continue;
    }

    merged.push(theme);

    if (merged.length === 6) {
      break;
    }
  }

  return merged;
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json().catch(() => ({}))) as {
      generationMode?: GenerationMode;
      category?: string;
      currentCategories?: string[];
    };
    const requestedCategory = payload.category?.trim() || "スモールビジネス";
    const [historicalThemes, currentThemes, seedState] = await Promise.all([
      listHistoricalThemes(),
      readSeedThemes(requestedCategory),
      readHomeSeedState(),
    ]);
    const response = await chatJson<HomeThemesResponse>(
      "You are a product researcher. Return valid JSON only.",
      buildHomeThemesPrompt(
        requestedCategory,
        historicalThemes,
        currentThemes,
        payload.currentCategories ?? Object.keys(seedState.categories),
      ),
      payload.generationMode ?? "thinking",
      { temperature: payload.generationMode === "fast" ? 0.9 : 0.6 },
    );

    const themes = response.themes
      .map((item) => item.trim())
      .filter(isValidHomeTheme)
      .filter((item, index, list) => list.indexOf(item) === index);

    const freshThemes = pickDiverseThemes(themes.filter((item) => !currentThemes.includes(item)));
    const fallbackThemes = pickDiverseThemes(themes);
    const nextThemes = fillThemes(freshThemes, fallbackThemes);

    if (nextThemes.length < 6) {
      nextThemes.push(
        ...(DEFAULT_CATEGORY_THEMES[requestedCategory] ?? [])
          .filter((item) => !nextThemes.includes(item))
          .slice(0, 6 - nextThemes.length),
      );
    }

    await writeSeedThemes(requestedCategory, nextThemes, requestedCategory);
    return NextResponse.json({
      themes: nextThemes,
      suggestedCategory: response.suggestedCategory?.trim() || null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate home themes." },
      { status: 500 },
    );
  }
}
