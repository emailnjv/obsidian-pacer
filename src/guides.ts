import { handbook } from "./core";

export const guides = [
  [
    "Start Here",
    `Open PACER and choose **Start daily review**. Try to answer the prompt before opening the source. Decide whether the idea deserves a card, a connection, or a permanent note.

## A ten-minute session

1. Spend two minutes rediscovering a passage.
2. Spend three minutes explaining it without quoting it.
3. Spend three minutes applying the idea or connecting it to another note.
4. Spend two minutes saving your insight and choosing when to revisit the source.

**Next** advances the review and clears your draft. Save anything worth keeping first. Practice here is optional. Try it once or enroll in the daily queue.`,
    "What should you do before advancing past a draft worth keeping?",
    "Save a permanent note, card, connection, or highlight reflection.",
    "Pick an old source and explain why it matters today.",
  ],
  [
    "Learning Foundations",
    `Choose the outcome before the exercise.

| Goal | Try | Check |
| --- | --- | --- |
| Find a detail | Locate its source | Can you get back to the passage? |
| Remember a claim | Answer with the source closed | Compare your answer to the original. |
| Use a skill | Perform a task from scratch | Where did you need help? |
| Connect ideas | Explain a relationship | What does one idea change about the other? |

A correct card answer alone cannot show whether you can apply the idea. See [research on retrieval practice](https://doi.org/10.1111/j.1467-9280.2006.01693.x).`,
    "How can you test transfer?",
    "Apply an idea in a different situation.",
    "Turn a familiar fact into a small practical task.",
  ],
  [
    "The PACER Method",
    `Ask what the information lets you do. A chapter can provide several kinds of material.

| Type | Example | Activity |
| --- | --- | --- |
| Procedural | Steps to restore a backup | Restore one in a sandbox. |
| Analogous | A queue resembles a checkout line | Explain where the analogy fails. |
| Conceptual | Why congestion occurs | Sketch cause and effect. |
| Evidence | A measurement from a trial | Name the claim and one limitation. |
| Reference | A configuration option | Locate it or make a card if you use it often. |

Choose **Classify** during review. If two types compete, choose the one that fits your next use.`,
    "What distinguishes evidence from a reference?",
    "Evidence supports or challenges a claim. A reference supplies a detail for lookup.",
    "Find two highlights from one book that deserve different types.",
  ],
  [
    "The Slip-Box Method",
    `Use the folder to decide what work remains.

- **Fleeting** captures a thought. Clarify the question.
- **Literature** keeps interpretation close to the source. Preserve attribution.
- **Permanent** holds one self-contained idea in your words.
- **Project** applies ideas toward an outcome.
- **Structure** maps a topic and its connections.

A question about interruptions could lead to a literature note on working memory, then a permanent note about resuming tasks. Apply that note when planning quiet work time. Explore [Luhmann’s archive](https://niklas-luhmann-archiv.de/) for historical context.`,
    "What makes a permanent note reusable?",
    "One independently understandable idea with its source and meaningful links.",
    "Trace a project decision back to its sources.",
  ],
  [
    "Combining Both Methods",
    `Use two questions together. What kind of information is this? What stage is the idea at?

| Type | Literature | Permanent | Project |
| --- | --- | --- | --- |
| Procedural | Extract the steps | Explain when to use them | Run the procedure |
| Conceptual | Explain a model | Test an exception | Predict an outcome |
| Evidence | Record conditions | Connect to a claim | Check applicability |

For a literature note about queues, explain the model first. In a project, predict which bottleneck will appear next. Customize prompts and intervals in PACER settings.`,
    "What determines the suggested activity?",
    "The PACER type and slip-box stage.",
    "Write two prompts for the same idea in different folders.",
  ],
  [
    "Classifying Information",
    `“Run a timed test” is a procedure. A result from testing a particular group is evidence. A mechanism that explains that result is conceptual.

**Classify → Confirm classification** writes the PACER type to the note’s tags. For a Literature quote it also updates information_type. Standalone highlights keep their writing in PACER companions. Stay unclassified if you are unsure. An AI suggestion requires confirmation.

Use the sidebar to override review eligibility. Priority runs from individual override to excluded tags, included tags, most specific folder, and global default. AI exclusions apply independently.`,
    "Does classifying a passage change the book’s type?",
    "No. Each passage has its own classification.",
    "Compare a result with its explanation and classify each.",
  ],
  [
    "Creating Permanent Notes",
    `Choose **Develop idea**. Write a descriptive title and summarize one idea in three sentences or fewer. Include the details needed to reconstruct it a year later.

| Field | Example |
| --- | --- |
| Title | Smaller batches shorten feedback loops |
| lead | Testing each batch exposes errors while their causes are fresh. |
| Details | Contrast daily and monthly checks in a project. |
| based_on:: | The source note or passage |
| see:: | A related idea and why it matters |
| question:: | When does testing cost more than it saves? |

PACER uses your permanent note template. Save with just the source if a useful connection has yet to emerge.`,
    "How many independent claims belong in a permanent note?",
    "Prefer one central idea.",
    "Rewrite a paragraph as a claim, a summary, and an open question.",
  ],
  [
    "Building Meaningful Connections",
    `Ask whether another idea supports, challenges, limits, explains, or applies the first.

| Example | Relationship | Review treatment |
| --- | --- | --- |
| ~based_on:: [[Make It Stick]]~ | Source attribution | Preserve the origin. |
| ~see:: [[Working Memory]] because its limits help explain cognitive overload.~ | Explained relationship | Count with greater weight. |
| ~[[Chunking]]~ in a paragraph explaining grouping | Contextual relationship | Count as a connection. |
| ~used_in:: [[Learning Project]]~ | Practical application | Keep separate from idea links. |
| Template navigation or images | Structure | Ignore when counting connections. |

Choose **Connect**, select a note, and finish “because…”. If you cannot explain the relationship, give it time. A later note might clarify it.`.replaceAll(
      "~",
      String.fromCharCode(96),
    ),
    "Why does a source alone leave a note eligible for connection practice?",
    "Attribution gives the origin, without explaining the relationship to another idea.",
    "Connect cognitive load to progressive disclosure. When might hiding information increase the load?",
  ],
  [
    "Designing Effective Flashcards",
    `Ask one answerable question. Replace “Explain working memory” with “Why might splitting a long form into steps reduce cognitive load?” Keep a short answer and a source for checking it.

Select text and run **PACER: Create card from selection**, or use **Create flashcard** in review. For cloze cards, enter the complete sentence and exact words to hide. Check that the remaining words give enough context.

Edit the Q and A lines in the companion note. Keep each on one line. Preserve the ID in the heading to retain scheduling history.`,
    "Which part of a card preserves its history?",
    "The stable identifier on its heading.",
    "Split a broad question into two cards.",
  ],
  [
    "Spaced Repetition and FSRS",
    `Recall your answer before revealing it.

| Rating | Use when |
| --- | --- |
| Again | You did not recall the answer. |
| Hard | You answered correctly with significant effort. |
| Good | You answered correctly with ordinary effort. |
| Easy | Recall was immediate. |

[FSRS](https://github.com/open-spaced-repetition/ts-fsrs) schedules cards independently. Difficulty can bring back the source for context. Reading a note never rates its cards. If two devices rate the same outstanding review, the harder rating determines its next interval.`,
    "When is Again more appropriate than Hard?",
    "When you failed to recall the answer.",
    "Compare the effort required to answer a difficult card on different days.",
  ],
  [
    "Daily Learning Workflow",
    `Set the time target and activity shares in settings. Overdue work gets more time as the backlog grows. PACER rotates among sources and uses available time for other activities. Set a share to zero to leave that activity out of daily sessions. Pause when you need to switch tasks.

In **Vocabulary**, recall a meaning before revealing its definition and examples. Each meaning has its own schedule. Open the vocabulary list on the dashboard to complete missing definitions in BookOrbit.

Choose **Sooner** to revisit an idea, **Less often** for familiar material, or **Snooze** until a useful date. Independent activities let you work on one category.

Use **Preview source** to check context or **Open note** for deeper edits. Return to the PACER tab to continue. Allow Sync to finish before changing devices. Drafts and queue position stay on the current device.`,
    "Does a snooze change a card’s due date?",
    "No. Schedules are separate.",
    "Try five minutes with both recall and note development.",
  ],
  [
    "Using AI Effectively",
    `Choose a model and provider in settings. Exclude sensitive tags and folders. A home server receives cloud defaults unless explicitly trusted.

Choose **AI assistance** and inspect the destination and excerpts before sending. Never put credentials in a prompt. Linked notes may include material unrelated to your question.

Draft an answer first. Ask for a challenge to your reasoning. Check claims against the original text and edit suggested cards before saving them.`,
    "What should you inspect before sending?",
    "The destination and every excerpt.",
    "Ask for feedback on a claim you have already explained.",
  ],
  [
    "Plugin Configuration",
    `Map your folders in stage order. Exclude private folders. Whole daily notes are excluded by default. **Workday discovery** checks their Notes section separately. Clear a heading list to disable that source or exclude a specific note in the sidebar. Adjust prompts, review intervals and dashboard sections in settings.

Include **8 - Pacer** in Sync on every device. Back up its review logs, companion cards and learning notes before upgrades, along with the handbook and plugin settings.

BookOrbit Literature owns imports. Use **Upgrade matches** to compare earlier passages. Apply verified matches to retain learning history. Set an HTTPS server and bearer token separately for optional read-only lookups. Offline previews work without this connection.`,
    "Which folder holds learning history?",
    "8 - Pacer/Reviews.",
    "Check your folder rules and predict whether a daily note will appear.",
  ],
  [
    "Common Mistakes",
    `| Symptom | Try |
| --- | --- |
| Reviews become rereading | Recall before revealing the source. |
| One source dominates | Reduce its frequency. |
| Everything seems important | Ask what you will do with the idea. |
| Cards are too easy | Remove hints and test application. |
| A highlight lost its source | Compare old and new passages before matching. |
| Devices disagree | Let Sync finish and reopen the dashboard. |

Keep learning data intact during temporary outages. Use Personal annotations for edits you want preserved during updates.`,
    "What should you check before reconnecting a passage?",
    "Its text and location.",
    "Check whether a difficult card has an ambiguous question.",
  ],
  [
    "Practical Examples",
    `## From a book to a project

1. Review a passage on practice testing. Follow its reader link to verify context.
2. Classify a reported result as Evidence. Record its limitations.
3. Make a card about when the result applies.
4. Develop a permanent note. Connect it to an idea that limits the claim.
5. Test the idea in your next study session.
6. Review the whole book. Which claims changed your actions? Which questions remain?

A page can contain several highlights, each with separate history. Creating a Literature quote keeps the same review. **Save reflection** adds to Interpretation. **Connect** adds a link to Connections. Open **Earlier work** for the companion.

## From a meeting to a reusable idea

Open **Workday** on the dashboard. Check a suggested decision and its source. Approve it to create a Work Insight with your own interpretation and connections. To capture text elsewhere, select it in a saved work note and run **Send selection to PACER**. When a decision changes, choose **Compare or reconnect** on its insight before accepting revised wording.`,
    "When does a whole-book review help?",
    "When synthesizing several ideas and checking how they changed your actions.",
    "Choose two related passages and turn them into a testable idea.",
  ],
];
export const guidePath = (n: number) =>
  handbook + "/" + String(n).padStart(2, "0") + " - " + guides[n][0] + ".md";
export function official(n: number) {
  const [title, body] = guides[n];
  const nav = (
    n === 0 ? guides.map((_, i) => i).slice(1) : [0, (n + 1) % guides.length]
  )
    .filter((x, j, a) => a.indexOf(x) === j)
    .map((i) => "- [[" + guidePath(i).slice(0, -3) + "|" + guides[i][0] + "]]")
    .join("\n");

  return (
    "# " +
    title +
    "\n\n" +
    body +
    "\n\n## Practice\n\n" +
    guides[n][4] +
    "\n\n```pacer-practice\n" +
    n +
    "\n```\n\n## Continue\n\n" +
    nav
  );
}
export const divider = "\n\n## Personal annotations\n";
export async function signature(body: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(body),
  );

  return Array.from(new Uint8Array(hash), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
export async function upgrade(md: string, next: string) {
  const marker = md.match(/<!-- pacer-guide ([a-f0-9]+) -->\n/);
  const boundary = md.indexOf(divider);
  const start = (marker?.index ?? 0) + (marker?.[0].length ?? 0);
  const current = md.slice(start, boundary);
  const valid =
    !!marker && boundary > start && (await signature(current)) === marker[1];
  const proposed =
    md.slice(0, marker?.index ?? 0) +
    "<!-- pacer-guide " +
    (await signature(next)) +
    " -->\n" +
    next +
    (boundary < 0 ? divider : md.slice(boundary));

  return {
    conflict: !!md && !valid,
    current,
    proposed,
    canReplace: !!marker && boundary > start,
  };
}
