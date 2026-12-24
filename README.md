# PongDesk

An offline-first organiser for Erasmus Life Athens Beer Pong. Optional Supabase sign-in adds shared tournament history. Scores are never posted to the season leaderboard automatically.

## Run a Tuesday event

1. Open the site in the same browser profile on the organiser's laptop. For a rehearsal, choose **Run a practice event**. Exit practice to return to the original tournament.
2. Check the event date. Click it to change it before the draw. Add each team with Enter or paste a list using **Add multiple**. Team names are the only registration field. Ignore case and extra spaces when checking for duplicates. The displayed 21:00–21:45 window is a guide.
3. Set the table count (default 4). Select **Start tournament** when registration closes. The random single-elimination draw distributes byes and immediately assigns ready matches to free tables.
4. On **Tables**, call each pair and click **Start match**. No timer runs. Report the winner to advance the bracket and refill the table. **Bracket** also lets you start and score assigned matches. Zoom and jump between rounds, or use **Find team** (press `/`) to locate a team, its table and its previous matches.
5. If a team is missing, open its match and choose **Postpone**. The table becomes available and the match stays out of rotation until you recall it. **Disqualify** advances the opponent and awards the absent team zero points, including in placement matches. Confirm this rule with the event lead before using it.
6. Use **Undo** to reverse the last action. To fix an older result, open **History**, search by team or match number, select the match and correct the winner. Check the list of affected matches before confirming. Replay those matches with changed pairings. Other tables and results are preserved.
7. Use table settings to change the table count. Finish the last table's active match before removing it. The semifinal losers compete for third. Quarterfinal losers play off for fifth. Smaller draws automatically advance byes.
8. **Results** shows confirmed places. Use **Export CSV**, **Save PNG** or **Print / PDF** for all teams. Points are 10, 7, 5, 3, 2 and then 1 for places 6–10, including all tied teams. These results are never automatically published.

## Venue display

Use **Open spectator display** from the event menu to show the current tables, the next matches and eventually the top finishers. Allow the pop-up, drag it to the projector or second monitor on the same computer and double-click it for full screen. The organiser window controls the event and must stay open. Use the header controls to switch themes or put the organiser window in full screen.

## Saving and recovery

Use one tab on one device. The active event autosaves locally. Local files, the hosted website, other browsers and other devices have separate storage. Use the three-dot menu to download a JSON backup after registration and during play. Restore it on another machine if needed. Starting a new event or restoring a backup archives the current nonempty event in **Tournament history** in this browser. Reopen a previous event from the event menu. Save a backup separately in case browser storage is cleared. A practice event is temporary.

Open the published site online before attending the venue so the service worker can cache the app for offline reloads. For an entirely local copy, open index.html in a browser with the whole folder available. Avoid private windows, which discard storage at the end of a session.

## Tournament history

Open **⋯ → Tournament history**. **This laptop** opens previous local snapshots. **Challonge** lists the ten events from 13 October to 15 December 2026 using the published scoring places from the [ELA leaderboard](https://github.com/AdamWaleedHatemHossamElden/ela-beer-pong/blob/f6bac5e7cbfa7635640f9f03efc45175bc18c382/results.js). These are read-only records with links to the original brackets. They do not include every entrant or match.

### Export one tournament

Open **Tournament history → This laptop** or **Shared**, then choose the date. You can export directly from the preview without reopening it, changing the active tournament or uploading a local archive. The same actions are available on **Results**.

- **Export CSV** is best for preparing the weekly leaderboard. Choose **Final standings** and use the event date, place, team, points and match record. Keep every tied team, including all teams tied for ninth. Review spelling variants before merging names. A leading apostrophe protects spreadsheet formula-like names.
- **Save PNG** creates one full standings image with the event date and every team, including those below the scoring places. For unusually long lists, use the multi-page option.
- **Print / PDF** prints all teams with repeating headings. Choose **Save as PDF** in the print dialog to keep a file.

Registration and unfinished events show all teams with undecided places and points left blank or marked with a dash. Disqualified teams are marked DQ and receive zero points. Older Challonge exports include published scoring places only. Exports do not update the public leaderboard.

### Shared events

The **Shared** tab and **Organiser sign-in** appear when a Supabase project is configured. Approved ELA organisers can see and edit the same shared events. Use a trusted computer. Local copies remain on the laptop after signing out.

1. Choose **⋯ → Organiser sign-in**. Once signed in, the current tournament saves automatically if it has teams. For each new tournament the first registered team starts the online copy. **Auto-save on** means the desk is waiting for a team. **Synced** confirms the save. Practice events stay local. Older local archives are shared only when you reopen them. Restoring a JSON backup while signed in creates a separate shared event once it has teams.
2. Play normally. Changes are stored locally and sent automatically. If offline, keep working on that laptop. Reconnect and sign in again if necessary. Wait for **Synced** before changing laptops. Keep separate JSON backups.
3. On the other laptop, open **Tournament history → Shared**, refresh the list and select the event. **Resume event** restores the bracket and table assignments. Use one device at a time. An already open copy does not receive live updates.
4. If two laptops change the same event, the later save stops. Download a backup. Review the shared version or use **Save as a separate event**. Starting the next tournament while offline keeps pending saves in local history. They retry automatically when online and signed in on that laptop. If a conflict arises, the local copy stays available for review.

### Set up the database once

- Apply the SQL files in `supabase/migrations/` in filename order to a dedicated project. Use the Data API with the public schema exposed. The database only grants event access to listed user IDs. No anonymous or self-service membership.
- To pre-approve a new account, the administrator can insert a verified lowercase email into `pong_private.organiser_approvals(email)` in the private SQL editor. The approval is consumed once on account confirmation. Only use automatic confirmation for identities verified by the administrator. Existing confirmed users require approval by UUID.
- Create a confirmed email/password account for each authorised organiser under Authentication → Users. Verify the person's identity and UUID. A project administrator grants access with `insert into public.pong_organisers(user_id) values ('<verified UUID>');`. Revoke it by removing that membership row. Do not commit credentials, account lists, service keys or database passwords.
- Set `cloud-config.js` to the HTTPS project URL and its public `sb_publishable_` key. Increment the cache version in `sw.js` when publishing. Close older tabs and reopen online to update the cache.
- The app stores the session in tab session storage and a local event copy in browser storage. Only static files are cached by the service worker. All pages on the same GitHub Pages origin should be trusted. Use an isolated site origin if sharing the domain with unrelated code.
- An admin can retrieve the last 20 previous saves per event from `pong_private.revisions`. Export the payload as JSON for local restore. These snapshots share the database and cannot replace independent backups.

## Development

Static HTML, CSS and JavaScript, with a local copy of @supabase/supabase-js 2.120.1 (MIT) from its npm UMD distribution. No build step. Run `npm ci` then `npm test` on Node 22 or later. The database suite uses embedded PostgreSQL via PGlite. Integration tests use the real JavaScript client and simulated network responses. They never contact a production project. Run `node --test tests/engine.test.cjs` for the dependency-free bracket tests. Serve the repository root via GitHub Pages. Increment the cache name in sw.js when shipping changes to cached files. DM Sans and Barlow Condensed are bundled locally under their included SIL Open Font Licenses.
