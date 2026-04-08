import { HomeShell } from "@/components/home-shell";
import { HOME_CATEGORIES, listSessions, readHomeSeedState } from "@/lib/session-store";

export default async function HomePage() {
  const [seedState, initialSessions] = await Promise.all([readHomeSeedState(), listSessions()]);
  const categoryList = Array.from(new Set([...HOME_CATEGORIES, ...Object.keys(seedState.categories)]));
  const initialThemes = seedState.categories[seedState.selectedCategory] ?? [];

  return (
    <HomeShell
      initialThemes={initialThemes}
      initialCategories={categoryList}
      initialSelectedCategory={seedState.selectedCategory}
      sessions={initialSessions}
    />
  );
}
