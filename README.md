# PongDesk

A static single-laptop organiser for Erasmus Life Athens Beer Pong. It has no backend, third-party scripts, sign-in or connection to the season leaderboard.

## Run a Tuesday event

1. Open the site in the same browser profile on the organiser's laptop. For a rehearsal, choose **Run a practice event**. Exit practice to return to the original tournament.
2. Check the event date. Click it to change it before the draw. Add each team with Enter or paste a list using **Add multiple**. Team names are the only registration field. Ignore case and extra spaces when checking for duplicates. The displayed 21:00–21:45 window is a guide.
3. Set the table count (default 4). Select **Start tournament** when registration closes. The random single-elimination draw distributes byes and immediately assigns ready matches to free tables.
4. On **Tables**, call each pair and click **Start match**. No timer runs. Report the winner to advance the bracket and refill the table. **Bracket** also lets you start and score assigned matches. Zoom and jump between rounds, or use **Find team** (press `/`) to locate a team, its table and its previous matches.
5. If a team is missing, open its match and choose **Postpone**. The table becomes available and the match stays out of rotation until you recall it. **Disqualify** advances the opponent and awards the absent team zero points, including in placement matches. Confirm this rule with the event lead before using it.
6. Use **Undo** to reverse the last action. To fix an older result, open **History**, search by team or match number, select the match and correct the winner. Check the list of affected matches before confirming. Replay those matches with changed pairings. Other tables and results are preserved.
7. Use table settings to change the table count. Finish the last table's active match before removing it. The semifinal losers compete for third. Quarterfinal losers play off for fifth. Smaller draws automatically advance byes.
8. **Results** shows confirmed places. After the last match, export CSV or use Print / PDF. Points are 10, 7, 5, 3, 2 and then 1 for places 6–10, including all tied teams. These results are never automatically published.

## Venue display

Use **Open spectator display** from the event menu to show the current tables, the next matches and eventually the top finishers. Allow the pop-up, drag it to the projector or second monitor on the same computer and double-click it for full screen. The organiser window controls the event and must stay open. Use the header controls to switch themes or put the organiser window in full screen.

## Saving and recovery

Use one tab on one device. The active event autosaves locally. Local files, the hosted website, other browsers and other devices have separate storage. Use the three-dot menu to download a JSON backup after registration and during play. Restore it on another machine if needed. Starting a new event or restoring a backup archives the current nonempty event in **Tournament history** in this browser. Reopen a previous event from the event menu. Save a backup separately in case browser storage is cleared. A practice event is temporary.

Open the published site online before attending the venue so the service worker can cache the app for offline reloads. For an entirely local copy, open index.html in a browser with the whole folder available. Avoid private windows, which discard storage at the end of a session.

## Development

Plain HTML, CSS and JavaScript. No build or runtime dependencies. Run `node --test tests/engine.test.cjs` with Node 22 or later. Serve the repository root via GitHub Pages. Increment the cache name in sw.js when shipping changes to cached files. DM Sans and Barlow Condensed are bundled locally under their included SIL Open Font Licenses.
