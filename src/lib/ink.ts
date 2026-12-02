import type { CSSProperties } from "react";

/**
 * CSS variables for the `.ink` class: the lower the mastery, the paler, softer
 * and looser a title is set. Capped so every title stays readable.
 */
export function inkStyle(mastery: number): CSSProperties {
  const gap = 1 - Math.max(0, Math.min(100, mastery)) / 100;
  return {
    "--ink-blur": `${(gap * gap * 1.1).toFixed(2)}px`,
    "--ink-strength": `${Math.round(100 - gap * 38)}%`,
    "--ink-track": `${(gap * gap * 0.06).toFixed(3)}em`,
  } as CSSProperties;
}
