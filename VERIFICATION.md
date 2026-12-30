# Preview verification

## 0.7.0 local preview

The checks below use sample data. The desktop run used an isolated macOS profile and a disposable copy of PacerLab. Mobile, two-device Sync, Templater and live service integrations remain unverified for this version.

| Check | Result |
| --- | --- |
| `pnpm run check` | TypeScript, ESLint, Prettier and all 34 tests passed, including edited handbook content, matching conflicts, archived material, stale saves and daily time shares. |
| `pnpm run build` and `pnpm run lab` | Built the local plugin and isolated sample vault. The simulated dashboard showed four work suggestions, two defined meanings, one incomplete meaning and one upgrade match. |
| `pnpm run test:workflow` | Ran the compiled bundle in jsdom with simulated Obsidian APIs. Generated the collection with Literature and the meeting with Workday. Approved two separate decisions and repeated one selection. Verified quote promotion during a paused draft, classification, reflection, connection, a cleared context, independent grades, and grading a card without its original source. Checked that draft text populates the right form fields, scheduling labels preserve existing actions and an AI preview contains only the chosen context. No network calls occurred. |
| `PACER_SCALE=1 node --import tsx --test tests/catalog.test.ts` | In-memory run with 25,000 notes, 5,000 highlights and 12,500 events. Resumed scan took 244 ms, queue selection 27 ms and a collection update 20 ms. One source file was reread. Peak process RSS was about 202 MiB. These figures exclude real vault I/O, Obsidian indexing and rendering. |

The optional workflow test expects sibling checkouts of `obsidian-bookorbit-sync` and `obsidian-workday`, including Workday’s development dependencies. For the rollback check, place the unmodified 0.6.1 build at `dist/baseline/pacer/main.js` before running the test. The test reports when this build is absent.

In the rollback rehearsal, 0.7.0 read valid events around a malformed synthetic row and reported the issue. The old 0.6.1 parser rejected the damaged fixture. With the clean fixture restored, 0.6.1 read all four events and the original reflection. Reloading 0.7.0 restored the merged history. Keep the original logs and a separate known-good backup. Restoring a plugin does not revert changes to notes.

### Obsidian Desktop 1.16.2

A temporary test plugin exercised PACER commands and controls inside Obsidian using the sample Markdown. The tests used Obsidian's own editor, metadata index and vault operations. Only PACER and the test plugin were enabled as community plugins. The wording pass used the local build in `dist/pacer`. The earlier preview ZIP predates these text changes.

- On a fresh copy, PACER found seven review items, two defined meanings, one incomplete meaning, four Workday suggestions and one upgrade match. Applying the match preserved the original files. After an app restart, the eight-item daily session resumed with no pending match or duplicate history.
- A quote draft survived pause and resume. Saving the same reflection twice produced one entry. Classification, connection, rename and removing and restoring the highlight collection preserved the quote history.
- Approving two decisions created two Literature notes. Sending the same selection again reopened its note. The comparison flow accepted a changed excerpt and tracked the renamed meeting.
- Two meanings of the same word received different grades and schedules. The sidebar listed both and could start a note review. A flashcard remained gradable with its source in the trash and reconnected when the source returned.
- Three defects were reproduced and fixed. An unrelated save now preserves the active draft editor and revealed answer, dashboard searches survive refreshes and filtering no longer restores dismissed Workday suggestions. Changing the active definition still hides the outdated answer until the next reveal. The workflow test covers these regressions.

### Handbook and interface checks

- Seeded all 15 guides from commit `1ecb17b` with frontmatter and personal annotations. Edited the managed text in two guides. Obsidian offered both for comparison. **Keep my version** preserved one edit and **Use PACER’s version** updated the other. All 15 retained their frontmatter and personal annotations. Repeating the update with the same choices left the files unchanged.
- In Reading view, added both activities from **Start Here** to daily review and removed them again. **Practice now** opened the handbook flashcard. After revealing the answer, **Open guide** was available and grading worked.
- Checked for clipped dashboard buttons and horizontal overflow at 340, 390 and 650 CSS pixels on desktop. No clipping or overflow was detected at those widths.
- Confirmed that **Done**, **Review sooner**, **Review later** and **Snooze until…** still record the existing actions in the compiled workflow. Tested a text-only AI preview and a preview with title search. Changing context cleared the earlier preview. No provider received a request.

### Isolated walkthrough

1. Run `pnpm run lab` and use only `.test-vault/PacerLab`. Inspect **Upgrade matches** and the sample learning note. Apply the unique match once. Restart Obsidian and verify the second preview has no pending match.
2. Open **Remembering**. Save a thought under Interpretation and a connection. Rename the quote with Obsidian, then remove and restore its original collection. Verify that the quote and its schedule survive.
3. Open **Workday suggestions**. Approve a decision, select the same text in the meeting and run **Review Workday selection**. Verify the same note opens. Change the source and use **Compare or reconnect**. Confirm the saved interpretation survives.
4. Rate the two meanings of bank separately. Pause on a later review and change the source on the other device. Check the current answer before grading.

## Historical checks for earlier previews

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
