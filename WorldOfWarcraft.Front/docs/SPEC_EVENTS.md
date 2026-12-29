# Spec — Events

Événements in-game et inscription de personnages, notifications, partage / SEO, rosters de raid, badges guilde dans le shell.

## Décisions verrouillées

- **Events** : entité jeu (pas les events site). Inscription par **personnage**.
- **Rosters** : `Roster` / `RosterMember` existent déjà en base — les exposer.
- **Notifications** : kinds jeu poussés vers les notifications shell, pas une boîte parallèle.
- **Badges shell** : `UserGroupRole` câblé sur `Guild.Id`. Source de vérité membership reste ici.
- **SEO / share** : Open Graph sur fiche joueur, guilde, event.
- **API Blizzard** : jamais au lancement.

## D1 — Events in-game

- [x] Events + sign-up of characters: `Events` (Search, Get, ListMine, Create, Update, Delete, Report), `EventParticipants` (Join, Leave)
- [x] Front: month calendar (list on a phone), event sheet, sign-up, creation and edition, next events on the home page
- [x] Gateway resources, declared in `game.json`

Rules:

- Any player organizes an outing open to all, with one of their characters. Only the leader and the officers publish for
  their guild, for everyone or for members only. They manage a guild event together; the organizer manages any other one.
- A player signs up with one character and one role. Places are counted by role. A character under the minimum item level
  is refused.
- An event can also go without roles and without a limit of places (a guild party, a gathering in Stormwind): a player
  then signs up with a character only. Switching an event to this mode seats its waiting list and forgets the roles; it
  cannot get roles back while players are signed up without one.
- When a role is full, the player joins its waiting list. The first in line takes the freed place, without any action.
- Players who signed up are notified when the event changes or is cancelled, and when they get a place.
- Nobody signs up, withdraws or edits once the event has started.
- Deleting a character frees its places and cancels the coming outings it organizes. Leaving a guild withdraws the
  character from its members-only events. Disbanding a guild removes its events.

## D2 — Rosters de raid

- [ ] Exposer `Roster` / `RosterMember`
- [ ] Front : composition de roster

## D3 — Notifications + badges shell

- [x] Publish notifications: applications (received, answered) through the platform notification center, kinds declared in `game.json`, per-game / per-kind preferences in the shell bell (Core 10.6.0)
- [x] Publish notifications: event changed or cancelled, place freed
- [ ] Publish notifications: moderated post
- [ ] Sync `UserGroupRole` à l’acceptation / kick / leave / disband / transfer
- [ ] Profil public : badges guilde

## D4 — Share / SEO

- [ ] Titles + descriptions i18n (`wow.*`) sur les routes publiques
- [ ] Cartes de partage (joueur, guilde, event)

## Hors scope

- API Blizzard / import automatique
- Voice / salon persistant
