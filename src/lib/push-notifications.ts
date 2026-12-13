export const NOTIFICATION_PREFERENCE_KEY = "note-karo-notifications-v1";

export const getSavedNotificationPreference = (value: string | null): boolean => value === "enabled";

export const createPrivateNotification = () => ({
  title: "New message",
  body: "A new message is waiting.",
  tag: "note-karo-message",
});