# Revamp decisions

Record the user's decision and the reason as each question is settled. Confirm one question at a time. Resolve source questions in the repository and reuse the [engine reference](engine-reference.md).

## Decisions so far

On December 1, 2026, the user replied “ok” to the proposed default. Working decision: serve the user as a solo author building a branching web story with at least one state-dependent choice. The specific story is still open.

The user confirmed that every editable game must survive the revamp. Preserve game data and editability, and retain aliases. [SQL design review](sql-review.md)

Existing exports should keep working while their serving URLs remain reachable and their files are present. Preserve the complete export directories and current playback paths during the revamp. Existing published games can continue using their generated player. [Playback entry points](engine-reference.md#entry-points)

The first revamped editor runs locally for the user. Hosted editing, remote sign-in, and cross-device sync are outside the first release. Existing hosted playback stays in scope. [Revamp recommendations](revamp-recommendations.md)

The Railway deployment uses the original game's alias and password to open that game directly in Studio. Each session can read, save, or download the authenticated game. The login page lists recently opened aliases from the current browser's local storage. Game creation and backup restoration each set credentials for the new game. User accounts and project ownership are deferred. [Railway setup](../README.md#deploy-studio-to-railway)

The first playtest uses an item-gated choice. The user's “ok” was taken as agreement with that example. A player who picks up a key sees **Unlock the door**. A player who leaves without it does not see that choice. The author can save and reopen the project and play both paths. The example sets the first implementation target. Migration still preserves all editable games and their existing mechanics.

The user's “yes” was taken as agreement to start with a playable HTML download. It should open in a browser without the authoring API and be suitable for manual upload. Direct server publishing is deferred. An editable backup is a separate deliverable.

## First-release acceptance checks

The user replied “alright” to these checks. Use them to verify the first release.

1. Every existing editable game opens after migration.
2. The author can create, save, reopen, and export the key-and-door story.
3. Both paths work in the downloaded HTML with the editor and API stopped.
4. The author can import an editable backup and continue editing.
5. Existing play links and embeds still serve their exported games wherever their hosts and export files remain available.

## Implementation order

1. Make legacy creation and saves reliable. Fix the fresh-database mismatch, collapsed-branch loss, and incomplete writes. Verify against a disposable copy of the legacy data. [SQL design review](sql-review.md)
2. Import legacy stories into the versioned story model. Map legacy identifiers and report ambiguous rows. Check that every migrated game opens before switching the editable data source.
3. Build and playtest the key-and-door story in the local editor. Export it as playable HTML and verify editable backup and restore. Keep serving existing export folders through their current playback paths. [Revamp recommendations](revamp-recommendations.md)

The key-and-door story is the acceptance fixture. The first full story the user wants to write remains open.

## Implementation

The studio uses MySQL or MariaDB for versioned story snapshots. Legacy migration runs on demand and preserves project aliases, page numbers, and source rows. The studio owns writes after migration. The playback deployment serves existing export directories independently of the database.

The story document stores scenes, state changes, and ordered links. A matching conditional Next takes priority over ordinary choices. Preview and HTML export use the same player. The story map shows the full graph. Drag the canvas background to pan, or use the scrollbars. Selecting a scene opens its inspector and lists its incoming and outgoing links.
