import { handbook } from "./core";

export const guides = [
  [
    "Start Here",
    `Open the PACER dashboard and choose **Start daily review**. For a first session, try one idea. See what you can remember, check the source, then decide what to keep.

## When you see a note or highlight

Write a few words in the draft. **Preview source** lets you check your explanation. To keep your words, copy them or choose one of these actions.

- **Save reflection** saves the draft for a highlight, quote note or work insight.
- **Create permanent note** puts the draft in **Summary**. Add a title and save the note.
- **Create flashcard** puts the draft in **Question**. Edit the question, add the answer and save the flashcard.

**Connect** saves a link and any reason you enter. It leaves the draft out.

**Pause** keeps your place and draft on this device. **Done**, **Review sooner**, **Review later** and **Snooze until…** clear the draft when you move on.

## When you see a flashcard or word

Answer from memory, choose **Reveal answer**, then rate your recall. Each flashcard and each active meaning with a definition has its own schedule.

To try this guide’s activities, switch to Reading view. Keep your own notes under **Personal annotations** so they survive handbook updates.`,
    "What should you do before moving on if you want to keep your draft?",
    "Copy it or save it as a reflection, part of a permanent note or a flashcard. A connection alone leaves out the draft.",
    "Pick an old note. Explain one way you could use it today, then decide where to save that thought.",
  ],
  [
    "Learning Foundations",
    `Choose what you want to be able to do. Suppose you read that trying to recall an idea before rereading it can help you remember it. How would you check what you learned?

| Goal | Try this | Check your work |
| --- | --- | --- |
| Find a detail | Locate the original passage. | Could you find it again next week? |
| Remember the claim | Close the source and explain it. | Which detail did you miss? |
| Apply the idea | Turn a section of a new book into questions. | Can you answer them the next day? |
| Connect ideas | Compare recall with rereading. | When would you choose each one? |

If you remember the claim but struggle to use it, try a different example. For more on recalling information from memory, see [research on retrieval practice](https://doi.org/10.1111/j.1467-9280.2006.01693.x).`,
    "How can you tell whether you can use an idea in a new situation?",
    "Pick a different example and try to apply the idea without following the original solution.",
    "Choose a fact you know well. Design a small task that requires you to use it, then try the task.",
  ],
  [
    "The PACER Method",
    `A PACER type describes how you plan to use a piece of information. One chapter can give you all five types.

| Type | Example from a chapter on studying | How to practice |
| --- | --- | --- |
| Procedural | Steps for making a flashcard | Make one from memory. |
| Analogous | A question is like a cue on stage. | Explain where the comparison breaks down. |
| Conceptual | Why a prompt helps you recall an idea | Explain how it works in your own words. |
| Evidence | The results of a recall test | Identify the claim the results support and one limitation. |
| Reference | The name of a study | Find the citation when you need it. |

During a note review, choose **Classify**. If two types fit, decide what you want to do next. For example, choose Evidence to assess a study’s result or Reference to look up its title.`,
    "What distinguishes evidence from a reference?",
    "Evidence helps you assess a claim. A reference gives you a detail to look up.",
    "Choose two highlights from the same chapter. Give each a different PACER type and explain what you would do with it.",
  ],
  [
    "The Slip-Box Method",
    `A slip-box is a collection of notes you can reuse and connect. In PACER, a note’s stage tells you what kind of work you might do with it. For ordinary notes, the folder determines the stage.

Follow one question through the five stages.

- **Fleeting** captures a thought. “Why do I forget so much after rereading?”
- **Literature** keeps your interpretation beside its source. Record what a study measured and what you think the results mean.
- **Permanent** gives one idea a note of its own. Explain why answering a question can reveal a gap in your memory.
- **Project** puts that idea to work. Prepare three questions for your next study session.
- **Structure** helps you find the related notes. Link the question, study and experiment from a note about learning.

You can start at any stage. A useful permanent note can stay where it is while several projects link to it.

Explore [Luhmann’s archive](https://niklas-luhmann-archiv.de/) for historical context.`,
    "What makes a permanent note reusable?",
    "It explains one idea in your own words, with enough context to understand it later and links back to the source.",
    "Choose a project decision. Follow its links back to the idea and source that informed it. Where is the trail unclear?",
  ],
  [
    "Combining Both Methods",
    `Use the PACER type to decide what to practice. Use the stage to decide what to produce.

Imagine you read about a study in which one group answered questions and another reread the material. Your highlight records the results, so you choose **Evidence**. The same evidence gives you different tasks at each stage.

| Stage | Question to ask |
| --- | --- |
| Literature | What did the researchers compare, and what did they measure? |
| Permanent | Which claim can I defend with this evidence? Where might it fail? |
| Project | How could I check whether this works for my study group? |

For a **Procedural** highlight, the task changes. In Literature, extract the steps. In a Project, try them and record where you got stuck.

Choose **Practice by type** to work on classified items. You can change the questions for each type in PACER settings.`,
    "What two things shape a suggested practice question?",
    "The PACER type describes how you plan to use the information. The stage describes the work you are doing with it.",
    "Pick one idea. Write a question you would ask while reading its source and a second question you would ask while using it in a project.",
  ],
  [
    "Classifying Information",
    `“Close the book and write down three key ideas” describes a procedure. “I recalled two of the three ideas” reports evidence. An explanation of why one idea was hard to recall is conceptual.

Choose **Classify**, select a PACER type and choose **Save PACER type**. If you are unsure about an unclassified item, close the dialog and keep reviewing. You decide whether to save an AI suggestion.

## Where the type goes

- For an ordinary note, PACER updates its PACER tag.
- For a Literature quote note or a work insight, PACER updates the tag and the \`information_type\` property.
- For a Literature highlight without a quote note, PACER saves the type in a separate note under \`8 - Pacer/Passages\`. The imported collection stays intact.

Each highlight has its own type. To change it, classify that highlight again.`,
    "Does classifying one highlight change the PACER type of the whole book?",
    "No. The type belongs to that highlight.",
    "Find a result and an explanation of that result. Classify each according to how you plan to use it.",
  ],
  [
    "Creating Permanent Notes",
    `Choose **Create permanent note** when you can explain an idea without the surrounding passage. Give it a title and a short summary. If you started with a draft, edit it in **Summary**.

| What to include | Example |
| --- | --- |
| Title | A question reveals gaps in recall |
| Summary | Trying to explain an idea from memory shows which parts I cannot reconstruct. |
| Details | After reading a chapter, close the book and write three questions. Answer them, then compare your answers with the text. |
| Related note | Familiarity and recall |
| Complete “because…” | Recognizing a sentence can make me think I can explain it. |
| Open question | How much time should I leave before testing myself? |

Only the title and summary are required. You can add a connection later. Choose **Create permanent note** to save. PACER uses your permanent note template when available and includes a link to the source in its \`based_on::\` field.`,
    "How many independent claims belong in a permanent note?",
    "Aim for one central idea. Put a second independent claim in its own note and link the two if useful.",
    "Choose one paragraph. Turn its main claim into a title, explain it in a short summary and add one open question.",
  ],
  [
    "Building Meaningful Connections",
    `A source link tells you where an idea came from. An explained connection tells you why another idea matters.

Choose **Connect** and select a related note from the list. Add a reason that completes the sentence “These ideas belong together because…” Then choose **Save connection**. PACER saves the link and the reason you entered. Copy anything you want from your review draft into the reason first.

## How PACER reads links in permanent notes

| Example | What it tells you |
| --- | --- |
| \`based_on:: [[Study on recall]]\` | The study is the source. |
| \`see:: [[Familiarity]] because recognizing a sentence can feel like remembering it.\` | The second idea helps explain the first. PACER gives an explained link extra weight. |
| \`[[Memory cues]]\` in the body of a note | The surrounding paragraph supplies the context. |
| \`used_in:: [[Exam preparation]]\` | This is where you used the idea. |

PACER gives priority in **Connect** to notes with fewer connections. Source and project links do not count toward this total.`,
    "Why can a permanent note with a source link still need a connection?",
    "A source link gives the origin of the idea. It does not explain how the idea relates to another one.",
    "Connect a note about familiarity to a note about recall. Finish the sentence “These ideas belong together because…” with a concrete example.",
  ],
  [
    "Designing Effective Flashcards",
    `Ask one question with an answer you can check. “Explain memory” is hard to grade. A narrower question gives you a clear test.

- **Question** Why answer a question before rereading the source?
- **Answer** Trying to answer reveals which details I cannot recall on my own.

Choose **Create flashcard** during review, or select text in a note and run **Create flashcard from selection**. The draft or selection goes into **Question**. Edit it, add the answer and choose **Save flashcard**.

## Try a fill-in-the-blank card

Choose **Fill in the blank (cloze)**. Enter “A source link records where an idea came from” in **Complete sentence** and “source link” in **Exact words to hide**. Check the preview. Every exact occurrence is hidden, so make sure the remaining words give enough context.

## Edit a saved flashcard

Choose **Open flashcard note** after revealing an answer. Keep the **Q** and **A** entries on one line each. Keep the identifier after \`## Card ^\` and the source link intact so PACER can find the card and its review history.`,
    "Which part of a flashcard keeps its review history attached when you edit it?",
    "The identifier after “## Card ^” in the heading. Keep it unchanged when you edit the question or answer.",
    "Find a question that asks for several facts. Split it into two flashcards, each with one answer you can check.",
  ],
  [
    "Spaced Repetition and FSRS",
    `Try to answer before you choose **Reveal answer**. Compare your answer with the one shown, then rate how well you remembered it. Your rating records the review and moves you to the next item.

| Rating | Choose it when… |
| --- | --- |
| Again | You forgot the answer or got it wrong. |
| Hard | You got it right with considerable effort. |
| Good | You got it right with ordinary effort. |
| Easy | You got it right immediately. |

[FSRS](https://github.com/open-spaced-repetition/ts-fsrs) uses those ratings to schedule each flashcard and each vocabulary meaning independently. For example, you might remember the financial meaning of “bank” immediately but forget the meaning related to a river. Rate each meaning separately.

A difficult flashcard can bring its source back for review sooner. Reading the source never rates a flashcard. If two devices rate the same round, PACER uses the harder rating once when the review logs sync.`,
    "When should you choose Again instead of Hard?",
    "Choose Again if you forgot the answer or got it wrong. Hard means you recalled it correctly with effort.",
    "Think of a question you answered slowly but correctly and one you missed. Which rating would you give each, and why?",
  ],
  [
    "Daily Learning Workflow",
    `Set a time target under **Daily session** in PACER settings. The time shares are relative. Give one activity twice the share of another to aim for twice as much time. A zero share keeps an activity out of daily sessions. PACER rotates among sources and gives due reviews more time as they accumulate.

Choose **Start daily review** for a mix. To focus on one task, pick an activity on the dashboard. Counts overlap because a single note can fit several activities. You’ll see it only once in a daily session.

| Activity | What you practice |
| --- | --- |
| Flashcards | Recall an answer and check it. |
| Rediscover | Revisit a note or passage. What matters to you now? |
| Practice by type | Try a prompt for a classified idea or a handbook exercise. |
| Connect | Link a Permanent or Structure note to a related idea. |
| Develop ideas | Turn a Fleeting or Literature note into a permanent note. |
| Classify | Choose how you plan to use an unclassified idea. |
| Vocabulary | Recall one meaning of a word. |

## Schedule a note or passage

Save anything you want to keep first. Each choice clears the current draft.

- **Done** uses the usual interval.
- **Review sooner** shortens the next interval.
- **Review later** lengthens the next interval.
- **Snooze until…** lets you pick a future date. The item can return from that date onward.

**Pause** keeps the draft and your place on this device. Choose **Resume session** on the dashboard to continue. Let Sync finish before switching devices.

## Review vocabulary

Choose **Vocabulary** for new and due meanings. The number beside **Vocabulary list** counts all active meanings with definitions. Open the list to choose **Review now** for one meaning or **Add definition in BookOrbit** for an incomplete entry.`,
    "Does snoozing a note change when its flashcards are due?",
    "No. Each flashcard keeps its own schedule.",
    "Plan a five-minute session that includes one flashcard and one idea to develop. Decide how to save that idea before moving on.",
  ],
  [
    "Using AI Effectively",
    `AI assistance is optional. Start with your own explanation. Ask for one question that could expose a gap in your reasoning, then check the response against your source.

## Choose what to share

Configure a provider and model on this device. Set the folders and tags to exclude for that provider. These exclusions are separate from your review rules.

The default limit for a remote provider is **Text only**. For a server PACER treats as local, the default is **Text and current item**. The current item can be a note or a passage. If you allow more context, linked notes or search results can add material you did not intend to share.

## Check the request

1. Choose **AI assistance**, select a provider and task, then check the text and context.
2. Choose **Preview request**. Read the prompt and every excerpt. Check the provider, model and destination. Remove private details and credentials, including any you pasted yourself.
3. Check the provider’s name on the **Send to…** button. Choose it only if you approve the entire request. Close the dialog to cancel.

Review suggested flashcards and classifications before saving them.`,
    "What should you check before sending an AI request?",
    "Check the provider, model and destination. Read the full prompt and every excerpt for anything you want to keep private.",
    "Write a short claim. Decide what a reviewer would need to challenge it and what you would leave private. You can do this without sending anything.",
  ],
  [
    "Plugin Configuration",
    `Start in **Settings → PACER**. Match each stage to the folder you use for it. Check your review rules before starting a session.

## Choose what enters review

For ordinary notes, an individual choice in the note sidebar takes priority. Otherwise PACER checks excluded tags, included tags, the most specific folder rule and finally the default for unmatched notes. PACER’s learning files and handbook stay out of ordinary note review.

**Workday discovery** checks saved sections separately. For example, PACER can suggest an excerpt from **Notes** in a daily note even when the whole note is excluded by the default daily folder rule. Clear the daily headings to stop those suggestions, or exclude one daily note in the sidebar. Only approved excerpts become work insights.

## Connect and back up

BookOrbit Literature imports highlights and vocabulary. PACER can review the saved notes offline. The optional HTTPS server and bearer token are for read-only lookups.

Include \`8 - Pacer\` in Sync on each device. Before an upgrade, back up that folder, the handbook, your notes and plugin settings. Keep the review logs for every device under \`8 - Pacer/Reviews\`.`,
    "Which folder holds the review history PACER uses to rebuild schedules?",
    "8 - Pacer/Reviews contains the review logs for each device.",
    "Check your daily note folder and Workday headings. Which saved sections can produce a suggestion? What has to happen before an excerpt enters review?",
  ],
  [
    "Common Mistakes",
    `| If this happens | Try this |
| --- | --- |
| You keep rereading without testing yourself. | Say the answer aloud before you check the source. |
| One idea comes up too often. | Choose **Review later** for that item. |
| A flashcard feels easy because the answer is in the question. | Remove the hint and ask for one specific detail. |
| A work insight differs from the meeting note. | Use **Compare or reconnect** and check the revised excerpt before accepting it. |
| A reading history appears to be missing after an upgrade. | Open **Upgrade matches** and compare the account, source, passage and location. |
| Two devices disagree. | Let Sync finish, then run **Rebuild learning index** to recheck saved files. Keep the logs from both devices. |

## Before linking earlier work

PACER preselects some matches. Check all pages before you choose **Apply selected matches**. That action saves selected links across every page. Choose **Leave unresolved** for any pairing you cannot verify. Your earlier work stays available for comparison.

Keep your own handbook notes under **Personal annotations**. When a guide update finds edits above that heading, compare the two versions before deciding which one to keep.`,
    "What should you compare before linking an earlier passage to a current highlight?",
    "Check the account, source, text and location. If you cannot verify the match, leave it unresolved.",
    "Find a flashcard you keep missing. Decide whether you forgot the fact or the question could have more than one reasonable answer.",
  ],
  [
    "Practical Examples",
    `## From a highlight to an experiment

1. Choose a highlight about recall. Open **Original highlight** to check the passage in context.
2. Choose **Classify** and select **Evidence** for a reported result. Choose **Save PACER type**.
3. Write one limitation in the draft and choose **Save reflection**.
4. Create a quote note from the highlight in Literature. PACER keeps the same review history. Use **Earlier work** to revisit writing saved before the quote note existed.
5. On the quote note, **Save reflection** adds to **Interpretation**. Use **Connect** to link a related idea under **Connections**.
6. Compare two highlights from the book. Which claim would change how you study tomorrow? Turn that claim into a permanent note and test it.

## From a meeting to a work insight

Open **Workday suggestions**. Choose **Review suggestion** for a decision, check its source and give it a title. **Approve and create note** saves a separate note in \`2 - Literature/Work Insights\`. Add your interpretation and connections there. The meeting stays unchanged.

To propose another excerpt, select saved text in a Workday note and run **Review Workday selection**. If a decision changes later, open its work insight in review and choose **Compare or reconnect**. Check the new wording before choosing **Update excerpt and source link**. Your interpretation and connections stay in place.`,
    "When does it help to look back over an entire book?",
    "When you want to connect several passages and decide how the book changed what you do.",
    "Choose two passages from a book. Write one prediction you can test this week and describe what result would make you reconsider it.",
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
