/** Shared, dependency-free names for script.md markup (imported by script.json types, so no Node imports here). */

/** Kinds of scripted on-screen text: a keyword/number pop, a trust/credit label, a list rank card, a versus score line. */
export const ON_SCREEN_KINDS = ["pop", "label", "list", "score"] as const;
export type OnScreenKind = (typeof ON_SCREEN_KINDS)[number];

/** Built-in calls to action a beat can be (`Cta: <kind>`). */
export const CTA_KINDS = ["subscribe", "comment"] as const;
export type CtaKind = (typeof CTA_KINDS)[number];
