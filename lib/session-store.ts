import { promises as fs } from "fs";
import path from "path";

import { createSessionId } from "@/lib/ids";
import { GenerationMode, ResearchSession } from "@/types/research-session";

const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, "data");
const SESSIONS_DIR = path.join(DATA_DIR, "sessions");
const SEEDS_PATH = path.join(DATA_DIR, "seeds", "initial-themes.json");

export const HOME_CATEGORIES = [
  "音楽",
  "キャリア",
  "スモールビジネス",
  "学習",
  "健康",
  "お金",
];

type SeedThemeFile = {
  selectedCategory?: string;
  themes?: string[];
  categories?: Record<string, string[]>;
};

export const DEFAULT_CATEGORY_THEMES: Record<string, string[]> = {
  音楽: [
    "プレイリスト整理",
    "練習記録共有",
    "ライブ告知管理",
    "楽曲デモ整理",
    "機材比較メモ",
    "ファン連絡導線",
  ],
  キャリア: [
    "職務経歴更新",
    "転職活動管理",
    "面接振り返り",
    "副業案件選定",
    "スキル棚卸し",
    "評価面談準備",
  ],
  スモールビジネス: [
    "見積もり管理",
    "入金確認漏れ",
    "顧客対応履歴",
    "在庫の把握",
    "予約変更対応",
    "SNS問合せ整理",
  ],
  学習: [
    "復習タイミング",
    "課題の積み残し",
    "学習記録共有",
    "試験範囲整理",
    "教材の比較",
    "習慣化の失敗",
  ],
  健康: [
    "食事記録の手間",
    "運動の継続",
    "睡眠の見直し",
    "通院メモ整理",
    "服薬忘れ防止",
    "体調変化の記録",
  ],
  お金: [
    "支出の見直し",
    "固定費整理",
    "家計共有",
    "副収入の管理",
    "請求漏れ防止",
    "投資判断メモ",
  ],
};

function normalizeTextValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => `${key}: ${normalizeTextValue(item)}`)
      .join(" / ");
  }

  return "";
}

async function ensureDirectories() {
  await fs.mkdir(SESSIONS_DIR, { recursive: true });
}

function normalizeSeedCategories(payload: SeedThemeFile) {
  const categories = { ...DEFAULT_CATEGORY_THEMES };

  if (payload.categories) {
    for (const [category, themes] of Object.entries(payload.categories)) {
      categories[category] = themes;
    }
  } else if (payload.themes) {
    const fallbackCategory = payload.selectedCategory && payload.selectedCategory in categories
      ? payload.selectedCategory
      : HOME_CATEGORIES[0];
    categories[fallbackCategory] = payload.themes;
  }

  return categories;
}

function getSessionPath(sessionId: string) {
  return path.join(SESSIONS_DIR, `${sessionId}.json`);
}

export async function readHomeSeedState() {
  try {
    const content = await fs.readFile(SEEDS_PATH, "utf8");
    const payload = JSON.parse(content) as SeedThemeFile;
    const categories = normalizeSeedCategories(payload);
    const selectedCategory =
      payload.selectedCategory && categories[payload.selectedCategory]
        ? payload.selectedCategory
        : HOME_CATEGORIES[0];

    return {
      selectedCategory,
      categories,
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {
        selectedCategory: HOME_CATEGORIES[0],
        categories: { ...DEFAULT_CATEGORY_THEMES },
      };
    }

    throw error;
  }
}

export async function readSeedThemes(category?: string) {
  const { selectedCategory, categories } = await readHomeSeedState();
  const key = category && categories[category] ? category : selectedCategory;
  return categories[key] ?? DEFAULT_CATEGORY_THEMES[key] ?? [];
}

export async function writeSeedThemes(category: string, themes: string[], selectedCategory = category) {
  await fs.mkdir(path.dirname(SEEDS_PATH), { recursive: true });
  const current = await readHomeSeedState();
  const payload: SeedThemeFile = {
    selectedCategory,
    categories: {
      ...current.categories,
      [category]: themes,
    },
  };
  await fs.writeFile(SEEDS_PATH, JSON.stringify(payload, null, 2), "utf8");
}

export async function createSession(themeLabel?: string, generationMode: GenerationMode = "thinking") {
  await ensureDirectories();

  const session: ResearchSession = {
    id: createSessionId(),
    status: themeLabel ? "theme-selected" : "draft",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    generationMode,
    theme: themeLabel
      ? {
          label: themeLabel,
          source: "seed",
        }
      : null,
    themeSuggestions: [],
    selectedThemeSuggestion: null,
    queryNote: "",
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
  };

  await saveSession(session);
  return session;
}

function normalizeSession(session: ResearchSession): ResearchSession {
  return {
    ...session,
    generationMode: session.generationMode ?? "thinking",
    queryNote: session.queryNote ?? "",
    cleansedEvidence: session.cleansedEvidence ?? null,
    structuredFindings: (session.structuredFindings ?? []).map((item) => ({
      ...item,
      problem: normalizeTextValue(item.problem),
      what: normalizeTextValue(item.what),
      where: normalizeTextValue(item.where),
      why: normalizeTextValue(item.why),
      currentWorkaround: normalizeTextValue(item.currentWorkaround),
      affectedUser: normalizeTextValue(item.affectedUser),
      painSummary: normalizeTextValue(item.painSummary),
    })),
    jobsToBeDone: (session.jobsToBeDone ?? []).map((item) => ({
      ...item,
      actor: normalizeTextValue(item.actor),
      jobStatement: normalizeTextValue(item.jobStatement),
      functionalJob: normalizeTextValue(item.functionalJob),
      emotionalJob: normalizeTextValue(item.emotionalJob),
      socialJob: normalizeTextValue(item.socialJob),
    })),
    causalHypotheses: session.causalHypotheses ?? [],
    scores: session.scores
      ? {
          ...session.scores,
          painIntensity: session.scores.painIntensity ?? session.scores.pain ?? 0,
          underserved: session.scores.underserved ?? 0,
          painReason: session.scores.painReason ?? "",
          frequencyReason: session.scores.frequencyReason ?? "",
          underservedReason: session.scores.underservedReason ?? "",
          willingnessToPayReason: session.scores.willingnessToPayReason ?? "",
          opportunityReason: session.scores.opportunityReason ?? "",
        }
      : null,
    decision: session.decision
      ? {
          ...session.decision,
          thresholdReason: session.decision.thresholdReason ?? "",
        }
      : null,
    valueProposition: session.valueProposition
      ? {
          ...session.valueProposition,
          targetSegment: normalizeTextValue(session.valueProposition.targetSegment),
          jobToAdvance: normalizeTextValue(session.valueProposition.jobToAdvance),
          painReliever: normalizeTextValue(session.valueProposition.painReliever),
          gainCreator: normalizeTextValue(session.valueProposition.gainCreator),
          promise: normalizeTextValue(session.valueProposition.promise),
        }
      : null,
    marketFeedback: session.marketFeedback ?? null,
  };
}

export async function saveSession(session: ResearchSession) {
  await ensureDirectories();
  await fs.writeFile(getSessionPath(session.id), JSON.stringify(session, null, 2), "utf8");
}

export async function getSession(sessionId: string) {
  await ensureDirectories();

  try {
    const content = await fs.readFile(getSessionPath(sessionId), "utf8");
    return normalizeSession(JSON.parse(content) as ResearchSession);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

export async function deleteSession(sessionId: string) {
  await ensureDirectories();

  try {
    await fs.unlink(getSessionPath(sessionId));
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

export async function listSessions() {
  await ensureDirectories();
  const entries = await fs.readdir(SESSIONS_DIR);
  const sessions = await Promise.all(
    entries
      .filter((entry) => entry.endsWith(".json"))
      .map(async (entry) => {
        const content = await fs.readFile(path.join(SESSIONS_DIR, entry), "utf8");
        return normalizeSession(JSON.parse(content) as ResearchSession);
      }),
  );

  return sessions.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export async function listHistoricalThemes() {
  const [seedState, sessions] = await Promise.all([readHomeSeedState(), listSessions()]);
  const seedThemes = Object.values(seedState.categories).flat();
  const historicalThemes = sessions
    .map((session) => session.theme?.label)
    .filter((theme): theme is string => Boolean(theme));

  return Array.from(new Set([...seedThemes, ...historicalThemes]));
}
