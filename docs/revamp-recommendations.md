# Revamp recommendations

Start with a browser-based authoring studio that the user runs locally. Keep the main workflow small enough to author a choice, add a rule, test it, and export a web game in one sitting. The first story is still open. Existing hosted playback continues where its exports and routes remain available. [Revamp decisions](revamp-decisions.md)

## 1. Make authoring safe before replacing the editor

- Serialize the complete story independently of collapse and selection. Preserve branch order, validate link targets and transfers, and show the exact effects before removing a linked subtree.
- Fix creation against the real migration schema. Bind the authoring API to loopback for the local release. If local access uses game passwords, preserve usable hashes and stop returning hashes to the browser. Validate aliases and filesystem destinations. If hosted authoring is added later, use a server-managed session and check ownership for draft reads, saves, exports, and downloads.
- Use parameterized queries and a transaction for the full save. A failed save must leave the previous revision intact. Return success only after it commits. Add an expected revision to avoid silent overwrites between tabs. Show saving, saved, retry, offline, and conflict states as needed.
- Back up and inspect real schema variants before migrating. Move user text to `utf8mb4` and remove legacy prose limits. Make migrations repeatable on an empty database and on a copy of legacy data. Preserve every editable game, and retain a rollback path and the original data until compatibility is verified. [SQL design review](sql-review.md)
- Separate draft save from publication. Render or package a fresh snapshot, wait for writes, then switch the published version. Archive exactly that snapshot for download. Keep any existing public link stable when the owner republishes.

Done when the same authored project survives collapse, save, reload, Unicode and apostrophes, a failed save, and a stale editor revision. For shared hosting, verify private drafts and server-side ownership before exposing the app. [Evidence](engine-reference.md#known-failure-points)

## 2. Give the story an editor-independent model and runtime

Keep React, Express, and the current database for the first slice. Extract story logic from the tree component and file generator. Decide the graph component and any framework upgrades after the shared model works with legacy imports and the representative story.

- Define a versioned story document with a start scene, stable scene IDs, ordered transitions, separate choice labels and scene text, typed state, and optional media. A tree can provide an outline while transitions represent choices, skips, convergence, and loops. Keep layout and collapse state separate from story content.
- Represent visibility conditions, state changes, and automatic transitions explicitly. Define when effects run, how several matching rules resolve, what happens at a dead end, and what happens when automatic routing loops. Recommend one ordered first-match policy for automatic transitions and a limit on automatic hops. A simulated loop with a player choice can remain intentional.
- Write one deterministic evaluator for preview and published output. Use validated expressions for logic and a safe markup format for text. Keep free-text answers out of URLs. Make browser-local play progress and shareable links separate capabilities if both become desirable.
- Build a legacy reader for parent links, branch order, skip targets, variables, conditions, placeholders, content, and audio URLs. Keep a legacy page-number map where deep links matter. Report unsupported or ambiguous content with game and node references and preserve the original input for review. Do not execute legacy expressions as migration tooling.
- Add structural validation for missing targets, duplicates, and unreachable scenes from the start. Warn on unused or undefined variables and possible dead ends. Distinguish proven graph reachability from states that require playtesting.

Done when every legacy game opens in the editor after migration, and a fixture produces the same scenes, choices, and final state in preview and exported play. Include the bundled 107-page story in the larger-project review. [Legacy behavior](engine-reference.md#authoring-and-playback)

## 3. Make writing and testing the default workspace

- Use a project library with **New**, **Open**, **Import**, and **Duplicate**. Offer one small starter story that teaches the core loop by example.
- Put a searchable scene outline next to a graph and a persistent scene inspector. Provide visible add, connect, duplicate, and delete actions, keyboard access, undo and redo, and focus management. Provide an outline alternative that can navigate and edit links without the graph.
- Draw choice, skip, and conditional links. Let authors filter and follow one type at a time. Show incoming links, broken destinations, reachability, endings, and search results in context. Add tags or chapters when the 107-scene fixture shows the need.
- Use a variable picker and a condition builder with clear operator and value fields. Show an inline explanation of each rule and its target. Keep simple stories free of required scripting.
- Let authors play from the start or from a scene. Show the active scene and current variables. When starting mid-story, offer initial state or a saved playtest state. Add a route trace and show why a choice is absent. Give authors a direct path from the trace back to the scene.
- Add responsive layout and a keyboard-first player, with readable text, visible focus, reduced motion, and audio controls. Prioritize mobile playback and accessible editing. A dedicated mobile graph editor is optional until author needs justify it.

Done when a new author can build the item-gated playtest without opening the help page. **Unlock the door** appears after picking up a key and stays hidden when the player leaves without it. Both paths still work after save and reopen. On the 107-scene fixture, an author can find an ending, inspect what links to it, and return to the working scene. Test keyboard and touch separately. [First playtest](revamp-decisions.md#decisions-so-far)

## 4. Publish and preserve the work

- Give drafts a local preview and export an explicit snapshot. Leave direct server publishing for a later release. If added, show whether the draft differs from the published snapshot and include a stable URL and copyable iframe.
- Carry forward complete legacy export directories on persistent storage. Keep the existing play and static export routes while their hosts remain in service. Verify a legacy play link and embed after restart or redeploy, alongside a newly published game.
- Provide two downloads. The first playable export is HTML that runs without the authoring API. The editable project file preserves IDs, text, links, rules, and settings across import and export. Add an asset bundle when stories need to carry local media.
- Support deliberate media controls. First preserve external audio and surface unavailable assets. Add managed uploads, relative asset paths in offline exports, and per-scene alt text when images or bundled media are in scope.
- Use the same player in preview, live publish, and portable export. Keep theme choices small at first. Scope authored content and serve hosted play artifacts separately from the authenticated editor when practical.

Done when the published link and embed play the published revision, a fresh browser can play the downloaded story with the API stopped, and importing the editable file preserves the authored state. For remote-only assets, report which ones require a connection.

## Later work tied to a product decision

| Capability | Add it when |
| --- | --- |
| Numerical stats, inventory, checkpoints, feedback, and replay | Simulations or longer games need state the player can see and revisit. Start with typed variables and a playtest inspector. |
| Seeded path exploration and scenario assertions | Authors have branching stories that outgrow manual checks. Track visited scenes and exercised choices separately. Keep hand-authored playtest paths for key outcomes. |
| Classroom assignments, learner roles, and outcome reports | A teacher or trainer is the lead audience and names a concrete use case. Work out reporting and handling of learner data before collection. |
| Accounts, shared projects, comments, and collaboration | Hosted project ownership or real team workflows justify them. Start with a clear ownership model and revision history before simultaneous editing. |
| Localization, custom themes, richer media, and integrations | Authors have a repeated publishing need these would solve. Validate the base authoring workflow first. |
| Import from Twine or Ink, engine integrations, scripting, and AI assistance | A user needs a specific migration or workflow. Prefer the editable project format and dependable legacy imports for the first release. |

## What other authoring tools establish

| Tool | Documented behavior | Implication for TextSimEngine |
| --- | --- | --- |
| Twine | Story map with broken-link indicators, testing from a passage, and playable HTML publishing. | Map, play from here, and portable output are established expectations. Pair them with visible rule authoring and state inspection. [Map](https://www.twinery.org/reference/en/editing-stories/navigating.html), [Test](https://twinery.org/reference/en/publishing/testing.html), [Publish](https://twinery.org/reference/en/publishing/publishing.html) |
| Ink and Inky | Narrative scripting with live play, error highlighting, jump to target, and web and compiled JSON export. | Make errors actionable and test changes without republishing. A visual condition builder is the proposed authoring default. [Ink and Inky](https://www.inklestudios.com/ink/) |
| ChoiceScript | Quicktest explores options and condition sides with shortcuts, while Randomtest reports hit counts from repeated play. | Pair basic structural checks with runtime playtests. Describe coverage exactly and retain manual scenario checks. [ChoiceScript tests](https://www.choiceofgames.com/make-your-own-games/testing-choicescript-games-automatically/) |
| Yarn Spinner | Preview from a chosen node, watch variables change, and export a runnable HTML copy from the preview. | Use the state inspector and play-from-scene as references for the editor. Re-evaluate the runtime choice if game-engine integration becomes a first-release goal. [Yarn Spinner preview](https://yarnspinner.dev/docs/yarn-spinner-editor/02-previewing-your-dialogue/) |

The comparisons use the projects' published documentation. The proposed positioning is an inference from those features and TextSimEngine's existing strengths. It needs a real first author and first project. [Decision log](revamp-decisions.md)
