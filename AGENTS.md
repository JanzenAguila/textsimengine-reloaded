# Working on TextSimEngine Reloaded

- Read [Engine reference](docs/engine-reference.md) for the current authoring, storage, and playback paths. Open the source files named in the relevant section before changing behavior.
- Read [SQL design review](docs/sql-review.md) before changing persistence, migrations, or legacy imports.
- Read [Revamp recommendations](docs/revamp-recommendations.md) for the proposed implementation order, acceptance checks, and product trade-offs. Read [Revamp decisions](docs/revamp-decisions.md) before making product or compatibility decisions.
- Use the root [README](README.md) for local startup. Run `npm --prefix API test` and `npm --prefix UI run build` from this repository root. For persistence and export checks, use a disposable database and output directory. The SQL dump drops its tables during import.
- Treat existing projects and links as compatibility inputs. Before changing save, traversal, migration, or publication, verify the affected operations with a small branching fixture. Use the bundled larger story for map and migration checks.
- Update the relevant reference or decision record when behavior or a settled product choice changes. Keep credentials and private story content out of debugging output and documentation.
