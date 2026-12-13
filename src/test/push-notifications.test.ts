import { describe, expect, it } from "vitest";
import { createPrivateNotification, getSavedNotificationPreference } from "@/lib/push-notifications";

describe("private notification settings", () => {
  it("restores only an explicitly enabled preference", () => {
    expect(getSavedNotificationPreference("enabled")).toBe(true);
    expect(getSavedNotificationPreference("disabled")).toBe(false);
    expect(getSavedNotificationPreference(null)).toBe(false);
  });

  it("uses a generic notification without sender, room, or message details", () => {
    expect(createPrivateNotification()).toEqual({
      title: "New message",
      body: "A new message is waiting.",
      tag: "note-karo-message",
    });
  });
});