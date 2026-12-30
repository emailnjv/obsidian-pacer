# PACER for Obsidian

PACER helps you decide what to do with the notes, highlights and vocabulary in your vault. A **PACER type** describes how you plan to use an idea. Its **stage** describes where it fits in your notes. For example, a study result can be Evidence in a Literature note. During review, ask which claim it supports and what limits that claim.

Version 0.7.0 is a local preview for Obsidian 1.11.4 or later.

## Choose which meanings to practise

Open **Vocabulary list** on the dashboard. General vocabulary, technical terminology and domain concepts start enabled. Use **Daily review** on a meaning to override its class. A migrated Term is enrolled once its definition is ready. **Reset choice** returns it to the current class default. Excluded folders and blocked tags still apply.

Search for a word or filter by domain. **Practise selected** and **Practise all matches** include paused and early cards. Grading uses each meaning’s normal schedule. Different explanations of one meaning share that schedule. Missing answers stay under **Needs a definition**. Workday can read daily counts through PACER’s local activity interface. BookOrbit receives no enrolment, grades or schedules.

## Try the preview

1. Back up your vault and settings. Start in a separate test vault. Copy the three files from `dist/pacer` into `.obsidian/plugins/pacer/` and enable PACER in Community plugins.
2. In **Settings → PACER**, check your stage folders, review rules and daily time target. Run **PACER: Open dashboard**.
3. Choose **Handbook** to install 15 linked guides in `5 - Structure/PACER Handbook`. In Reading view, choose **Practice now** to try a flashcard or exercise. **Add to daily review** includes that activity when due. Write below **Personal annotations** to keep your notes through updates.
4. Choose **Start daily review** for a mix of activities. To focus on one task, choose an activity such as **Flashcards** or **Practice by type**. Each activity offers up to 40 new or due items per session. Counts can overlap, but a daily session includes an item only once.
5. To work from a note, run **Open note sidebar**. To make a flashcard from a passage, select the text and run **Create flashcard from selection**. Check the question, add an answer and choose **Save flashcard**. **Browse flashcards** lets you open the note containing a saved question and answer.

## Keep your work

**Pause** keeps the review draft and your place on this device. **Resume session** returns to the current item. Save or copy anything you want to keep before moving on.

| Action | What PACER saves |
| --- | --- |
| **Classify** → **Save PACER type** | The type you choose for this note or highlight |
| **Save reflection** | The draft in the quote note, work insight or separate PACER note for the highlight |
| **Connect** → **Save connection** | The link and any reason you enter in the form. The review draft stays separate. |
| **Create permanent note** | A new note after you add a title and confirm. The draft fills in **Summary**. |
| **Create flashcard** → **Save flashcard** | A question and answer. The draft fills in **Question**. |

**Done** uses the usual interval. **Review sooner** and **Review later** shorten or lengthen the next interval. **Snooze until…** lets you pick a future date. Each of these choices clears the draft when you advance. **End session** discards the remaining queue and draft. Completed reviews and saved notes remain.

For flashcards and vocabulary, answer from memory before choosing **Reveal answer**. Choose **Again** if you missed it. Use **Hard**, **Good** or **Easy** for a correct answer based on the effort it took. Each rating updates a separate spaced repetition schedule (FSRS).

## Reading, words and work

PACER reads saved Markdown from BookOrbit Literature 1.4.0 and Workday Notes 1.1.1. Literature handles server sync. Reviewing saved notes works offline. Workday runs on desktop and its saved notes can sync to other devices.

- **Reading.** Every active book or article annotation enters review automatically. A quote note with the same account, source and annotation takes over the existing review. **Original highlight** opens its block. The quote keeps its saved text and interpretation if the source changes or is archived. Deleting the quote returns an active highlight to the queue. Classification updates both `information_type` and the PACER tag. Reflections and connections append under unique Interpretation and Connections headings. If a heading is missing or a concurrent edit intervenes, open the note and check your draft.
- **Vocabulary.** Each active meaning with a definition gets its own schedule. Choose **Vocabulary** for new and due meanings. Definition edits keep the schedule. Open **Vocabulary list** and choose **Review now** to practice early or **Add definition in BookOrbit** to complete a missing definition. Archived and removed meanings pause. A stale import cannot reactivate a confirmed removal already seen on this device. A new entry ID starts fresh.
- **Workday.** Open **Workday suggestions** to check excerpts from daily and ticket Notes, meeting Discussion and Decisions, saved DoodleNote decisions and sprint Retrospective. Change the comma-separated headings per source under Workday discovery. Clear a field to stop automatic suggestions for that source. Outside the configured sections, run **Review Workday selection** on saved text. Choose **Review suggestion** to read the excerpt and check its source. Choose **Approve and create note** to save one editable work insight in `2 - Literature/Work Insights`. Repeating the same passage reopens it. Choose **Compare or reconnect** to check a changed decision against the saved excerpt. **Update excerpt and source link** preserves your interpretation and connections. PACER leaves the work note unchanged.
- **Daily review.** The target time is an estimate. A higher share gives the activity more time. Set a share to zero to leave it out of daily sessions. PACER rotates among sources and gives scheduled items more time as more reviews come due.

Whole Workday records and generated Literature collections, dashboards and word files stay out of ordinary review. The default daily folder rule controls whole notes. Discovery and personal cards use separate eligibility checks. Blocked tags, individual exclusions and additional excluded folders apply to integrations. Provider restrictions are checked again against the original work source before sending a work insight.

## Data and privacy

| Location | Contents |
| --- | --- |
| Existing note | PACER tags, connections and any reflections saved in a quote note or work insight |
| Permanent folder (default 3 - Permanent) | New notes using 6 - Templates/3_Note Template.md when available |
| 8 - Pacer/Books | Legacy learning files, including earlier reflections |
| 8 - Pacer/Passages | Writing on standalone Literature highlights |
| 8 - Pacer/Mappings | Accepted links, classification choices and dismissed suggestion fingerprints |
| 8 - Pacer/Flashcards | Flashcard questions and answers grouped by source. Preserve the heading IDs and source links. |
| 8 - Pacer/Reviews | Per-device monthly event logs. Preserve all logs to rebuild schedules. |
| Plugin data.json | Review rules, prompts, dashboard preferences and handbook activities you added to daily review |
| Local Obsidian storage | Device identifier, provider settings and meaning revision markers, queue references, position and draft |
| Obsidian secret storage | API keys and BookOrbit bearer token |

Enable syncing for the learning folder on each device. Use Obsidian’s link updates on rename. Ordinary note history uses paths, so moving a source can reset note-level timing. Cards retain their identifiers. Simultaneous edits to one companion file remain subject to Obsidian Sync’s Markdown conflict behavior. Device logs deduplicate event IDs and apply the hardest rating once per card round. They cannot resolve simultaneous edits to note text. Keep devices’ clocks accurate.

The legacy reader remains available for older exports without modern passage markers. For modern notes, PACER checks the account, annotation anchors and live or archived markers. The dashboard reports unreadable records and ambiguous identities. Run **Rebuild learning index** to recheck the saved files. The optional HTTPS connection uses a separately supplied bearer token for GET requests to book details and active annotations. **Compare highlights with BookOrbit** checks up to 100 pages of active annotations. It never writes to the server or deletes local data.

AI stays off until a provider is configured. Set a model and endpoint in Settings → PACER. For Gemini supply the models base URL. For Custom use a full OpenAI-compatible chat completions endpoint. Use HTTPS for remote providers. Choose **Save provider settings**.

In **AI assistance**, select the text and context to include. Choose **Preview request** and check the destination, model and complete prompt. Only choose the **Send to** button for that provider when you are ready. Folder and tag exclusions apply to source files. Check anything you paste separately. The linked and vault search options include up to five additional excerpts, with a total prompt context limit of 20,000 characters. Configure each device separately. Clearing the model ID and saving removes that provider and its API key on this device.

## Upgrade and rollback

Back up the three plugin files, settings, handbook, learning files and edited notes. Save any draft you want to keep and end the session. Disable PACER, replace just the three plugin files, and re-enable it.

Open **Upgrade matches** before reviewing imported passages. PACER preselects likely matches. Check each page and choose **Leave unresolved** if you are unsure. **Apply selected matches** saves selections across all pages in batches of 50. Reopen the preview after interruption to continue. Keep all device logs. Two histories for a matched passage are combined by event ID. An active snooze still applies. Use **Classify** to settle conflicting types.

Run **Install or update handbook**. For each edited guide choose **Keep my version** or **Use PACER’s version** after comparing the text. Both keep your personal annotations.

To roll back, restore the previous plugin files and compatible settings while disabled. Preserve the newer learning files separately. The older plugin cannot interpret every new target or resume the new session format. A malformed review row can stop 0.6.1, so test recovery against a known-good backup. Restore a vault backup separately if reverting content edits. Never delete review logs as part of a reinstall.

## Development

Use Node 22.13+ or Node 24+ and pnpm 12. Run `pnpm install --frozen-lockfile`, `pnpm run check`, then `pnpm run build`. The build produces `dist/pacer` with its scheduler license notices embedded. Run `pnpm run lab` to seed missing examples in the ignored `.test-vault/PacerLab` and refresh the plugin assets. Existing sample notes are preserved. Open this folder as its own vault and reload the plugin after each rebuild. Keep the lab separate from your personal vault.

Use focused Conventional Commits. Run the release checks in [Verification](VERIFICATION.md) before moving a build into personal use. See [Changelog](CHANGELOG.md). The owner reserves both the 1.0.0 tag and release.
