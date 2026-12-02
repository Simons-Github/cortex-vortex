import { masteryLevel } from "@/lib/mastery-store";

/** Level label for a live (Supabase/localStorage-tracked) mastery score — Novice 0–33, Developing 34–66, Mastered 67–100. */
export function LiveMasteryBadge({ score }: { score: number }) {
  const level = masteryLevel(score);
  const tone =
    level === "Mastered"
      ? "text-spark"
      : level === "Developing"
        ? "text-foreground"
        : "text-muted-foreground";

  return <span className={`font-serif text-lg italic ${tone}`}>{level}</span>;
}
