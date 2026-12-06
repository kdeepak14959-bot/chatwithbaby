export const APPEARANCE_STORAGE_KEY = "note-karo-appearance-v1";

export type Appearance = "light" | "dark";

export const getSavedAppearance = (value: string | null): Appearance => (value === "dark" ? "dark" : "light");