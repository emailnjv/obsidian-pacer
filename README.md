# PACER for Obsidian

PACER combines the type of information in a note with its stage in a slip-box. Start a short daily review, work on one activity, or use the sidebar while writing. Version 0.7.0 is a preview for testing with Obsidian 1.11.4 or later.

## Try the preview

1. Back up your vault and settings. Start with a separate test vault. Extract the packaged zip into its `.obsidian/plugins/` directory. You should have `.obsidian/plugins/pacer/main.js`, `manifest.json` and `styles.css` together.
2. Reload Obsidian and enable PACER in Community plugins. Run **PACER: Open dashboard**. Map your folders and check exclusions under Settings → PACER.
3. Select **Handbook** and confirm installation for 15 linked notes under `5 - Structure/PACER Handbook`. Try the practice controls in reading view. Run **Install or update handbook** after an upgrade to compare managed sections. Personal annotations stay in place.
4. Open a note and run **Open note sidebar**. Select a short passage and use **Create card from selection**. Edit the draft, then save. Use **Browse cards** to open its editable Markdown.
5. Start the daily session or choose an independent activity. In focus mode, preview a source or open it in a tab. Pause preserves the draft locally. Save the idea before advancing. The queue keeps its place while PACER rechecks each source. If a source disappears, recover your draft and pause or skip without grading.

The target duration is an estimate. Time shares are relative weights, and an empty activity gives its time to others. Card ratings update FSRS. Ordinary note timing combines type and stage intervals with related card performance. A snooze takes precedence. Only explicit actions save classifications, reflections, links, cards and permanent notes.

## Reading, words and work

PACER reads saved Markdown from BookOrbit Literature 1.4.0 and Workday Notes 1.1.1. Literature handles server sync. PACER uses no new credentials. Workday runs on desktop and its saved notes can sync to other devices.

- **Reading.** Every active book or article annotation enters review automatically. A quote note with the same account, source and annotation takes over the existing review. **Original highlight** opens its block. The quote keeps its saved text and interpretation if the source changes or is archived. Deleting the quote returns an active highlight to the queue. Classification updates both `information_type` and the PACER tag. Reflections and connections append under unique Interpretation and Connections headings. If a heading is missing or a concurrent edit intervenes, open the note and check your draft.
- **Vocabulary.** Each defined active entry gets a separate FSRS schedule. Reveal the definition, provider and permitted examples before grading. Definition edits keep the schedule. Open the dashboard vocabulary list to practice early or follow the BookOrbit link for a missing definition. Archived and removed meanings pause. A stale import cannot reactivate a confirmed removal already seen on this device. A new entry ID starts fresh.
- **Workday.** Check the local suggestions list for daily and ticket Notes, meeting Discussion and Decisions, saved DoodleNote decisions and sprint Retrospective. Change the comma-separated headings per source under Workday discovery. A blank field disables that source. Outside the configured sections, run **Send selection to PACER** on saved text. Inspect the excerpt before approval. Each approval creates one editable insight in `2 - Literature/Work Insights`. Repeating the same passage reopens it. **Compare or reconnect** lets you check a changed decision against a saved passage. PACER leaves the work note unchanged.
- **Daily review.** Existing shares carry forward. Vocabulary starts at 15 relative units. Zero disables an activity in daily sessions. The planner gives overdue reviews more time as the backlog grows and rotates among sources. Independent activities take up to 40 items at a time.

Whole Workday records and generated Literature collections, dashboards and word files stay out of ordinary review. The default daily folder rule controls whole notes. Discovery and personal cards use separate eligibility checks. Blocked tags, individual exclusions and additional excluded folders apply to integrations. Provider restrictions are checked again against the original work source before sending a Work Insight.

## Data and privacy

| Location | Contents |
| --- | --- |
| Existing note | Confirmed PACER type in tags and explicitly added connections |
| 3 - Permanent | New notes using 6 - Templates/3_Note Template.md when available |
| 8 - Pacer/Books | Legacy learning files, including earlier reflections |
| 8 - Pacer/Passages | Writing on standalone Literature highlights |
| 8 - Pacer/Mappings | Accepted links, classification choices and dismissed suggestion fingerprints |
| 8 - Pacer/Flashcards | Q and A lines grouped by source. Preserve the heading IDs and source links. |
| 8 - Pacer/Reviews | Per-device monthly event logs. Preserve all logs to rebuild schedules. |
| Plugin data.json | Review rules, prompts, dashboard preferences and guide enrollments |
| Local Obsidian storage | Device identifier, provider settings and meaning revision markers, queue references, position and draft |
| Obsidian secret storage | API keys and BookOrbit bearer token |

Enable syncing for the learning folder on each device. Use Obsidian’s link updates on rename. Ordinary note history uses paths, so moving a source can reset note-level timing. Cards retain their identifiers. Simultaneous edits to one companion file remain subject to Obsidian Sync’s Markdown conflict behavior. Device logs deduplicate event IDs and apply the hardest rating once per card round. They cannot resolve simultaneous edits to note text. Keep devices’ clocks accurate.

The legacy reader remains available for older exports without modern passage markers. For modern notes, PACER checks the account, annotation anchors and live or archived markers. The dashboard reports unreadable records and ambiguous identities. Run **Rebuild learning index** to recheck the saved files. The optional HTTPS connection uses a separately supplied bearer token for GET requests to book details and active annotations. Compare performs a bounded search of up to 100 pages. It never writes to the server or deletes local data.

AI stays off until a provider is configured. Set a model and endpoint in Settings → PACER. For Gemini supply the models base URL. For Custom use a full OpenAI-compatible chat completions endpoint. Use HTTPS for remote providers. Confirm the destination and review the complete prompt before sending. Selected text can contain private content. Folder and tag exclusions apply to source files. The linked and vault search options include up to five additional excerpts, with a total prompt context limit of 20,000 characters. Nothing runs in the background. Configure each device separately.

## Upgrade and rollback

Back up the three plugin files, settings, handbook, learning files and edited notes. Close any active session. Disable PACER, replace just the three plugin files, and re-enable it. Open **Upgrade matches** before reviewing imported passages. Inspect matches and conflicts, compare older writing and leave uncertain rows unresolved. PACER saves selected mappings in batches of 50. Reopen the preview after interruption to continue. Keep all device logs. Two histories for a matched passage are combined by event ID. An active snooze still applies. Use **Classify** to settle conflicting types. Run the handbook update command and resolve conflicts individually. To roll back, restore the previous plugin files and compatible settings while disabled. Preserve the newer learning files separately. The older plugin cannot interpret every new target or resume the new session format. A malformed review row can stop 0.6.1, so test recovery against a known-good backup. Restore a vault backup separately if reverting content edits. Never delete review logs as part of a reinstall.

## Development

Use Node 22.13+ or Node 24+ and pnpm 12. Run `pnpm install --frozen-lockfile`, `pnpm run check`, then `pnpm run build`. The build produces `dist/pacer` with its scheduler license notices embedded. Run `pnpm run lab` to seed missing examples in the ignored `.test-vault/PacerLab` and refresh the plugin assets. Existing sample notes are preserved. Open this folder as its own vault and reload the plugin after each rebuild. Keep the lab separate from your personal vault.

Use focused Conventional Commits. Run the release checks in [Verification](VERIFICATION.md) before moving a build into personal use. See [Changelog](CHANGELOG.md). The owner reserves both the 1.0.0 tag and release.
