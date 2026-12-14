# Security roadmap

- [x] Update vulnerable frontend packages.
- [x] Remove public execution of unused room and media helper actions.
- [ ] Replace code-only room access with verified user access before restricting chat records and media to room members. Blocker: this requires changing the app's no-login access model.
- [x] Redesign the Note Karo dashboard with a fixed header and compact responsive notes workspace.
- [x] Add a saved dark mode option for the Note Karo app.
- [x] Add room-synchronized Tic Tac Toe and Truth or Dare mini-games without changing chat history.
- [x] Add privacy-first notification settings and generic alert previews; background push delivery remains inactive until Firebase is connected.
- [ ] Enable background push delivery after Firebase web-push connection is linked. Blocker: the Firebase connection request was declined.
