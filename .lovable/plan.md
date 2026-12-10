# Privacy-first push notifications

## What will change
- Add opt-in browser push for joined chat rooms, with clear permission, unsupported-browser, blocked-permission, and preview-iframe states.
- Show only a generic “New message” alert: no message text, sender name, room code, or other chat details in the notification.
- Add a Settings control to enable or disable push on this device. Disabling removes that device’s room subscriptions; notifications stay quiet while the app is active, and tapping an alert opens Note Karo.
- Keep push registrations separate from chat history and inaccessible to direct anonymous table reads. Validate room membership with the existing participant token before registering a device or sending an alert, and target other opted-in room members only.
- Preserve current chat sending, message history, and code-only room entry.

## Technical approach
- Use Firebase Cloud Messaging web push through the Lovable Firebase connector, plus a messaging service worker; do not add app-shell caching or offline behavior.
- Add a protected push-registration store and member-token-checked server functions for registration/removal and notification delivery. Trigger delivery only after a message has been saved, and avoid duplicate alerts.
- Request browser permission only from the user’s enable action. In the Lovable preview iframe, explain that setup must be completed in the app’s own tab or published app.
- Verify enable/disable, member-only targeting, generic notification contents, foreground suppression, and existing chat delivery.

## Setup dependency
- No Firebase Messaging connection is currently available to this project. The implementation will need a Firebase connection configured for web push (web API key, app ID, and public VAPID key) before browser registration and delivery can work; I’ll present the connection setup when implementing.
