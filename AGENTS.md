# Project guidance

- Keep the workspace PIN as a device-local gate in `localStorage`; room codes remain the shared access control because the app has no authenticated user identity.
- Enforce room capacity from all existing memberships and keep the room limit immutable after creation, so presence updates cannot create additional places.
- Keep the device appearance preference in the shared appearance helper so every app view applies the same saved mode.
- Store each room mini-game separately from chat messages and accept game reads/writes only through participant-token-checked database functions; broadcast only data-free update pings.
- Keep notification preferences and generic notification payloads in a shared helper so chat alerts never expose message content, sender names, or room codes.