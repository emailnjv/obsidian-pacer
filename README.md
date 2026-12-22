# PACER for Obsidian

PACER combines the type of information in a note with its stage in a slip-box. Start a short daily review, work on one activity, or use the sidebar while writing. Version 0.6.1 is a preview for testing with Obsidian 1.11.4 or later.

## Try the preview

1. Back up your vault and settings. Start with a separate test vault. Extract the packaged zip into its `.obsidian/plugins/` directory. You should have `.obsidian/plugins/pacer/main.js`, `manifest.json` and `styles.css` together.
2. Reload Obsidian and enable PACER in Community plugins. Run **PACER: Open dashboard**. Map your folders and check exclusions under Settings → PACER.
3. Select **Handbook** and confirm installation for 15 linked notes under `5 - Structure/PACER Handbook`. Try the practice controls in reading view. Run **Install or update handbook** after an upgrade to compare managed sections. Personal annotations stay in place.
4. Open a note and run **Open note sidebar**. Select a short passage and use **Create card from selection**. Edit the draft, then save. Use **Browse cards** to open its editable Markdown.
5. Start the daily session or choose an independent activity. In focus mode, preview a source or open it in a tab. Pause preserves the draft locally. Save the idea before advancing. A session is a snapshot. End a paused session to rebuild the queue after changing settings or syncing.

The target duration is an estimate. Time shares are relative weights, and an empty activity gives its time to others. Card ratings update FSRS. Ordinary note timing combines type and stage intervals with related card performance. A snooze takes precedence. Only explicit actions save classifications, reflections, links, cards and permanent notes.

## Data and privacy

| Location | Contents |
| --- | --- |
| Existing note | Confirmed PACER type in tags and explicitly added connections |
| 3 - Permanent | New notes using 6 - Templates/3_Note Template.md when available |
| 8 - Pacer/Books | One Markdown companion per BookOrbit ID, with highlight types and reflections |
| 8 - Pacer/Flashcards | Q and A lines grouped by source. Preserve the heading IDs and source links. |
| 8 - Pacer/Reviews | Per-device monthly event logs. Preserve all logs to rebuild schedules. |
| Plugin data.json | Review rules, prompts, dashboard preferences and guide enrollments |
| Local Obsidian storage | Device identifier, provider settings and active session, including drafts and queued content |
| Obsidian secret storage | API keys and BookOrbit bearer token |

Enable syncing for the learning folder on each device. Use Obsidian’s link updates on rename. Ordinary note history uses paths, so moving a source can reset note-level timing. Cards retain their identifiers. Simultaneous edits to one companion file remain subject to Obsidian Sync’s Markdown conflict behavior. Device logs deduplicate event IDs and apply the hardest rating once per card round. They cannot resolve simultaneous edits to note text. Keep devices’ clocks accurate.

BookOrbit Sync controls imports. PACER supports the Markdown produced by version 1.3.2. Verify a reader link in the test vault before relying on it. Passage identity uses the book, normalized text and location. Ambiguous changes leave earlier data intact for manual comparison under BookOrbit. A changed passage can appear as a new item until matched. Resolve mismatches before adding new reflections. The optional HTTPS connection uses a separately supplied bearer token for GET requests to book details and active annotations. Compare performs a bounded search of up to 100 pages. It never writes to the server or deletes local data.

AI stays off until a provider is configured. Set a model and endpoint in Settings → PACER. For Gemini supply the models base URL. For Custom use a full OpenAI-compatible chat completions endpoint. Use HTTPS for remote providers. Confirm the destination and review the complete prompt before sending. Selected text can contain private content. Folder and tag exclusions apply to source files. The linked and vault search options include up to five additional excerpts, with a total prompt context limit of 20,000 characters. Nothing runs in the background. Configure each device separately.

## Upgrade and rollback

Back up the three plugin files, settings, handbook, learning files and edited notes. Close any active session. Disable PACER, replace just the three plugin files, and re-enable it. Run the handbook update command and resolve conflicts individually. To roll back, restore the previous plugin files and compatible settings while disabled. Keep the learning files. Restore a vault backup separately if reverting content edits. Never delete review logs as part of a reinstall.

## Development

Use Node 22.13+ or Node 24+ and pnpm 12. Run `pnpm install --frozen-lockfile`, `pnpm run check`, then `pnpm run build`. The build produces `dist/pacer` with its scheduler license notices embedded. Run `pnpm run lab` to seed the ignored `.test-vault/PacerLab` on first use and refresh only plugin assets on subsequent builds. Open this folder as its own vault and reload the plugin after each rebuild. Keep the lab separate from your personal vault.

Use focused Conventional Commits. Run the release checks in [Verification](VERIFICATION.md) before moving a build into personal use. See [Changelog](CHANGELOG.md). The owner reserves both the 1.0.0 tag and release.
