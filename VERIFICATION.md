# Preview verification

## Checks completed

- Run `pnpm run check` for strict TypeScript, ESLint, Prettier and automated regressions. Tests cover eligibility, template delimiters, interval overrides, workload balance, card identity, FSRS conflicts, BookOrbit passage matching, provider payloads and handbook upgrades.
- Desktop smoke test in an isolated macOS Obsidian 1.13.7 profile using synthetic Markdown. Loaded the plugin, started and paused a session, previewed a source, reopened a draft, snoozed a note, and opened the sidebar.
- Created and rated a companion card. Renamed the source using Obsidian’s link update and verified the same question and schedule in the browser. Injected a synthetic second-device log with one duplicate event and one conflicting rating. Both distinct events remained.
- Imported two synthetic highlights on one PDF page. Confirmed one classification and created a permanent note with attribution. The other passage stayed unclassified.
- Installed all 15 guides, enrolled a whole guide and ran installation again. Verified an edited guide paused for comparison and kept personal text. Rolled back to 0.5.0 and upgraded to 0.6.0 in the same test vault. Verified six events, two enrollments and the personal edit survived.
- Inspected the dashboard at 390 and 1000 CSS pixels. Narrow desktop emulation checks layout only.

## Checks still needed before a stable release

1. Use a separate synchronized test vault with Templater and the intended timestamp settings. On a phone and desktop, disconnect, rate the same outstanding card differently, then rate distinct cards. Reconnect in both orders, wait for Sync, restart, and compare logs, schedules and source files.
2. On physical mobile devices, exercise the keyboard, sidebar, source preview, draft restoration and handbook controls. Confirm that generated Markdown does not execute template commands.
3. With a test BookOrbit server and valid bearer token, compare the book and active annotation responses, follow PDF and EPUB reader links, then repeat disconnected. Check edits and missing sources without assuming the API supplies a stable annotation ID.
4. With non-sensitive fixtures, test the intended live provider, model, credentials and exclusions. Verify no request occurs before explicit approval. Run each provider separately. Request-shape tests alone do not validate service compatibility.
5. Repeat upgrade and rollback with a backup and all target devices. Record failures before any wider distribution. Leave 1.0.0 to the owner.
