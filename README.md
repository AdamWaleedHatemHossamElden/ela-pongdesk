# PongDesk

A static single-laptop organiser for Erasmus Life Athens Beer Pong. It has no backend, third-party scripts, sign-in or connection to the season leaderboard.

## Run a Tuesday event

1. Open the site in the same browser profile on the organiser's laptop. For a rehearsal, choose **Run a practice event**. Exit practice to return to the original tournament.
2. Check the event date. Click it to change it before the draw. Add each team with Enter or paste a list using **Add multiple**. Team names are the only registration field. Ignore case and extra spaces when checking for duplicates. The displayed 21:00–21:45 window is a guide.
3. Set the table count (default 4). Select **Start tournament** when registration closes. The random single-elimination draw distributes byes and immediately assigns ready matches to free tables.
4. On **Tables**, call the pair and click **Start match**. No timer runs. **Next** swaps an unstarted match for the next waiting pair when there is one. Select the winner to advance the bracket and refill the table. Use **Undo** in the header to reverse the most recent action, including recorded results. Undo back to the draw to reopen registration.
5. Change the table count with the table settings button. Finish the last table's active match before removing it. **Bracket** shows progress and placement matches. The semifinal losers compete for third. Quarterfinal losers play off for fifth. Smaller draws automatically advance byes.
6. **Results** shows confirmed places. After the last match, export CSV or use Print / PDF. Points are 10, 7, 5, 3, 2 and then 1 for places 6–10, including all tied teams. These results are never automatically published.

## Saving and recovery

Use one tab on one device. The active event autosaves locally. Local files, the hosted website, other browsers and other devices have separate storage. Use the three-dot menu to download a JSON backup after registration and during play. Restore it on another machine if needed. Starting or restoring an event replaces the active event. Save the backup first. A practice event is temporary.

Open the published site online before attending the venue so the service worker can cache the app for offline reloads. For an entirely local copy, open index.html in a browser with the whole folder available. Avoid private windows, which discard storage at the end of a session.

## Development

Plain HTML, CSS and JavaScript. No build or runtime dependencies. Run `node --test tests/engine.test.cjs` with Node 22 or later. Serve the repository root via GitHub Pages. Increment the cache name in sw.js when shipping changes to cached files. DM Sans and Barlow Condensed are bundled locally under their included SIL Open Font Licenses.
