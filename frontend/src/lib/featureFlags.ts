/**
 * Feature flags.
 *
 * The AI Assistant and policy RAG are fully built and remain in the product, but
 * per the analytics-first positioning they are presented as an optional
 * "Developer Preview" rather than a primary experience. Flip SHOW_AI_PREVIEW to
 * false to hide the preview group entirely (the backend AI endpoints stay live
 * either way).
 *
 * Overridable at runtime via localStorage key "helixa-ai-preview" ("on"/"off")
 * so the flag can be toggled in a demo without a rebuild.
 */
function readFlag(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    if (v === "on") return true;
    if (v === "off") return false;
  } catch {
    /* ignore */
  }
  return fallback;
}

export const SHOW_AI_PREVIEW = readFlag("helixa-ai-preview", true);
