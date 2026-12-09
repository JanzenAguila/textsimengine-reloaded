# SQL design review

Reviewed December 1, 2026. Preserve every editable game. Keep MySQL or MariaDB with InnoDB. The current split between game metadata, pages, variables, and conditions is a workable migration source. The current constraints, schema setup, and write path need fixes before the revamp relies on them.

## What the checked-in data contains

| Check | Result |
| --- | --- |
| Games | 8 |
| Pages | 182 |
| Variable rows | 484 |
| Condition rows | 11 |
| Variables without a matching page in the same game | 13, all under one game ID absent from `games` |
| Conditions without a matching page in the same game | 0 |
| Duplicate `(game_id, page_num)` keys | 0 |
| Missing page parents, direct skip targets, or numeric condition targets | 0 |
| Games without exactly one root at page 1 and depth 0 | 0 |

The checked-in dump was imported into a disposable MariaDB 11.5.2 instance. SQL confirmed the row counts, orphan count, duplicate page check, and missing parent and direct skip counts. Inspection of the dump confirmed root and embedded condition targets. The 13 orphan rows belong to none of the eight games present. Keep them in recovery data and check the other source backups for the missing game. If a source database has orphan rows attached to an existing game, the editor's `formatData` can fail because it assumes that every variable row resolves to a node. [SQL dump](../textsimengine.sql), [Editor](../UI/src/pages/GameInterface.jsx)

## What to fix in the current design

| Priority | Finding | Recommendation |
| --- | --- | --- |
| First | The create query inserts a plaintext `password` column absent from the dump. The login response returns the hash as a token. | Reconcile the schema with versioned migrations. Write only the hash. Insert the game and starter page in one transaction. Preserve usable legacy hashes and verify existing credentials still work. If a database contains plaintext, review its removal after confirming it is unused. Use a server-managed session for hosted authentication. |
| First | Save deletes and recreates a game's rows without a transaction. It builds SQL with string concatenation and can report success early. The load path reads the parts in separate queries. | Use bound parameters. Validate the complete game before modifying rows. Use a dedicated connection for each save transaction and return success after commit. Use a project revision to reject stale saves. Read a consistent snapshot when loading multiple tables. |
| High | `game_id` filters on pages, variables, and conditions have no matching indexes. On the dump import, `EXPLAIN` showed full scans with no candidate key for page and variable lookups. | If the current tables remain writable, add `UNIQUE (game_id, page_num)` on pages and index child rows by `(game_id, page_num_id)` after checking all source databases. Add a game foreign key and composite foreign keys from variables and conditions after handling orphans. Choose delete behavior explicitly. Add a parent traversal index if queries use `(game_id, prev_page)`. |
| High | `page_num` is both an editor position and a link target. `depth` and `decision` derive from the tree. Branch and rule order are implicit, and condition targets are stored inside comma-delimited text. | Preserve legacy page numbers during migration. Use stable scene IDs and explicit order in the new document. Store labels, links, conditions, and effects in separate fields. Derive depth and decision styling from the story and its layout. |
| High | Tables default to `latin1`, and page content is limited to 999 characters. | Use `utf8mb4` for story text and the database connection. Use a text column sized for authored prose. Verify existing character encoding on a copy, round-trip Unicode and apostrophes, and preserve current alias lookup semantics and uniqueness. |

Changing constraints and code together matters. InnoDB checks foreign keys as statements run. The current save order deletes pages before dependent rows, and the full replacement can also conflict with direct page links. Add constraints after the save flow and legacy import can satisfy them. [Game model](../API/models/gameModel.js), [Database connection](../API/models/dbconf.js), [MySQL foreign-key behavior](https://dev.mysql.com/doc/refman/8.4/en/ansi-diff-foreign-keys.html), [MySQL transactions](https://dev.mysql.com/doc/refman/8.4/en/commit.html), [MySQL character conversion](https://dev.mysql.com/doc/refman/8.4/en/charset-conversion.html)

## Recommended storage for the revamp

Keep project identity, unique alias, ownership if hosted, and draft and publication pointers in relational tables. Store each revision's complete, versioned story document as a validated payload. The editor already loads and saves a whole game, and preview and publication need the same snapshot. A revision record can make save, export, restore, and portable project backup use the same representation. Check that each draft or publication pointer belongs to the same project. Keep one editable source of truth once the new path is live.

The story document owns scene IDs and order, transition IDs and targets, typed variables, condition and effect values, and media references. Validate those relationships within each revision before it becomes readable or publishable. If a later requirement needs cross-project scene queries, scene-level concurrent edits, or SQL-enforced graph references, use relational scene and transition tables. Include the project ID in their keys so a transition cannot refer to another project's scene.

## Migration acceptance checks

1. Inventory every database with editable games. Take a restorable backup and test its restore. Compare table definitions, index names, collations, and credential field variants.
2. On a copy, report game counts, page counts, duplicate keys, orphan variables and conditions, missing links, root anomalies, and encoding issues. Keep anomalous rows linked to their source game, page number, and row ID in the migration report. Preserve the original rows in the backup or recovery data. Keep intact stories openable while an author reviews unresolved data.
3. Import into new storage alongside the old tables. Preserve every game ID or an explicit ID mapping, aliases, authored text, branch order, variables, conditions, and sound references. Preserve legacy page numbers in a mapping. Keep existing links working where the source host and routing are available.
4. Verify every migrated game opens in the editor. Compare counts and link targets per game, test a representative play path for each legacy mechanic, and verify save and reopen. Inject a failed save to prove rollback. Confirm that rerunning migration creates no duplicate games or revisions.
5. Switch reads and writes only after verification. Keep the old tables and recovery data for rollback. Decide how writes made after cutover would return to the old version before accepting those writes.

To reproduce the orphan-variable check on an imported copy, run the following query. It returns counts without printing story content or credentials.

```sql
SELECT COUNT(*) AS orphan_variables, COUNT(DISTINCT v.game_id) AS affected_games
FROM variables AS v
LEFT JOIN game_pages AS p
  ON p.game_id = v.game_id AND p.page_num = v.page_num_id
WHERE p.pk IS NULL;
```

## Account rollout

Studio creates InnoDB tables for users, accepted and pending project memberships, expiring token digests, and migration versions. Version 1 inserts the seed account and assigns every existing game in a single transaction. Studio startup imports any pending legacy revisions before accepting traffic. Project creation commits the owner and first revision together. Membership changes lock the game row before checking the remaining owners. Password recovery increments the account session version, invalidating earlier sessions.
