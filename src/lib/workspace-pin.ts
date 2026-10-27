export const WORKSPACE_PIN_KEY = "note-karo-workspace-pin-v1";
export const WORKSPACE_PIN_LENGTH = 4;

export const isValidWorkspacePin = (pin: string) => /^\d{4}$/.test(pin);
