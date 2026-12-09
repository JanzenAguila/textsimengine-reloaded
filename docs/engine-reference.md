# Legacy TextSimEngine engine reference

This is the pre-studio implementation reference. Historical findings describe the old editor before the safety fixes and migration. See the [README](../README.md) for the studio and hosted playback.

Reviewed December 1, 2026 against the current working copy, including the local Vite and login changes. The app originated as a UPLB CMSC 190 Special Problems project. It lets authors build and share browser-playable, text-based branching games. The **About the app** page contains the original authoring guide. [Product help](../UI/src/pages/About/About.jsx)

## Current Studio account paths

Local Studio and hosted Studio use the same account, project picker, and database rollout. The session identifies a user. Each private project read, save, and playable download checks accepted membership. The tutorial endpoint serves a bundled snapshot of legacy game 7. Copying it creates an independently owned project revision. See the [account store](../API/models/accounts.js), [project store](../API/models/studioStore.js), [Studio routes](../API/routes/studioRouter.js), and [project picker](../UI/src/pages/Studio/GameLogin.jsx).

## Legacy entry points

| Entry point | Behavior | Source |
| --- | --- | --- |
| UI `/`, signed out | Create a game with a unique alias, display name, and password, or open an existing game with its alias and password. Creation checks alias availability and attempts to sign in. | [App](../UI/src/App.jsx), [Signup](../UI/src/pages/Signup/Signup.jsx), [Login](../UI/src/pages/Login/Login.jsx) |
| UI `/`, signed in | Open the current game's editor and menu. The browser stores the alias and login response in `sessionStorage`. Logout clears that storage and goes home. | [App](../UI/src/App.jsx), [Token hook](../UI/src/useToken.js), [Navigation](../UI/src/nav/Navbar.jsx), [Logout](../UI/src/pages/Logout/Logout.jsx) |
| UI `/about/engine` | Read authoring help, syntax examples, and project credits. The editor can offer to open it on a fresh game. | [Product help](../UI/src/pages/About/About.jsx), [Editor](../UI/src/pages/GameInterface.jsx) |
| UI `/:id` | Play an exported game in an iframe pointing to `/exports/:alias/index.html` on the API server. The signed-in and signed-out routers both expose this path. | [App](../UI/src/App.jsx), [Embed](../UI/src/pages/Embed/Embed.jsx) |
| API `/` and `/home` | Serve a legacy HTML view and a legacy session-dependent greeting. The older authorization handler is disconnected from the active game router. | [API server](../API/server.js), [Game routes](../API/routes/gameRouter.js), [Legacy view](../API/views/create_game.html) |

The UI runs React 16 and React Router 5 on Vite. `UI/src/config.js` reads `VITE_API_URL` and defaults to port 3001. `UI/vite.config.mjs` configures port 3000 and adapts the legacy D3 browser-global assumption. The Express API uses one MySQL connection, bcrypt for password comparison, and Archiver for the legacy ZIP endpoint. API startup reads `.env`, then an optional `.env.local` override. The active editor is `GameInterface.jsx`. `GameInterface - bkp.js` is a historical copy. [UI dependencies](../UI/package.json), [Vite config](../UI/vite.config.mjs), [API dependencies](../API/package.json), [Database connection](../API/models/dbconf.js), [Local startup](../README.md)

## Authoring and playback

1. A new game starts at page `1` with the title `First item` and content `Edit this content`. Edit the game name above the map. The alias identifies the project, login, and public export.
2. The editor uses a D3 tree. The node context menu offers view details, add child, edit, delete the node and descendants, delete descendants, transfer a branch, and expand or collapse. Map labels use abbreviated node content. The editor uses the node title in destination lists.
3. A node carries title, content, a direct **Skip to** destination, a remote sound URL, variable expressions, and conditional rules. Save sends the editor's current tree to the database. Export sends the current tree independently and generates playable files. Embed exposes a live link and iframe code for the generated output. Saving after export does not regenerate the published files.

| Feature | Current representation and behavior |
| --- | --- |
| Choice | Parentage forms the main tree. One child produces **Next**. Multiple children use each child's content as its choice label, skipping empty labels. The selected child's text can then appear again as page content. Its editor title is separate. |
| Cross-link and ending | `skipto` is a destination page number, with `-1` for none. The exporter adds the link, labeled **Next** when the source has no children. The editor has restrictions when adding a skip to a node with children. A leaf without an outgoing link is an implicit ending. |
| Variables and text | The editor accepts comma-separated declarations such as `score=2`, `name="Alex"`, `name=input`, bare inherited names, and updates such as `score+1`. It strips spaces before splitting. The exporter supports `+`, `-`, `*`, and `/` and replaces `{score}` or `{name=input}` in content with display or input elements. Adding a child pre-fills names derived from its parent's variables. |
| State transfer | The generated player passes state in URL query parameters. Each page reconstructs the variables it knows about. The generator has separate code paths for numbers, strings, free-text input, inherited variables, and conditional links. Encoding and coercion differ between these paths. |
| Conditional routing | Each rule contains an expression, a target or `None`, and an optional `Hide` flag. A matching rule on the current page can hide existing links and append a **Next** to its target. A child with a matching `Hide` rule can be hidden on the parent page. Multiple matching redirects have no explicit first-match policy. |
| Audio and presentation | The exporter generates basic CSS, turns line breaks into HTML breaks, injects story content as markup, and adds autoplay audio for a sound URL. The current audio source stays external. Browser autoplay policy and link availability affect playback. |
| Share and download | Generate the server export before sharing the public link. There is an API download route and an editor method, but the active menu does not invoke ZIP download. The download controller uses a different source path from the export writer. |

Sources for authoring and playback are the [editor](../UI/src/pages/GameInterface.jsx), [navigation](../UI/src/nav/Navbar.jsx), [player generator](../API/models/gameModel.js), and [download controller](../API/controllers/gameController.js).

## Persistence and API contract

| Route | Request and result |
| --- | --- |
| `POST /game/checkAlias` | Accepts `{ alias }`. Returns `Accept` or `Reject`. |
| `POST /game/createGame` | Accepts `{ name, alias, password }`. Looks up the alias, hashes the password, inserts the game, and inserts page 1. |
| `POST /game/login` | Accepts `{ username, password }`, where `username` is the game alias. Compares the password with bcrypt. The response currently uses the stored hash as a UI login marker. |
| `GET /game/:alias` | Returns `[pages, game, variables, conditions]`. The UI sorts pages by `page_num` and rebuilds the tree using parent and depth fields. |
| `POST /game/save/:alias` | Accepts `{ id, name, alias, pages }`. Each page includes `game_id`, `page_num`, `prev_page`, `depth`, `decision`, `title`, `content`, `skipto`, `nodeSound`, `variables`, and `variableConditions`. The legacy UI uses the display name in the route. The controller uses the body. |
| `POST /game/export/:alias` | Accepts the same authoring payload. The writer uses the body alias to build `API/exportedGames/<alias>/index.html`, `pages/style.css`, and one `pages/<page_num>.html` per node when launched from `API/`. |
| `GET /game/download/:alias` | Attempts to create a ZIP on disk and return it. |
| `GET /exports/:alias/index.html` | Serves an iframe entry point that loads `pages/1.html`. The UI playback route wraps this entry point in another iframe. |

The SQL dump has four tables. `games` holds `id`, unique `alias`, name, and `password_crypt`. `game_pages` holds page fields, `variables` stores one expression per row, and `conditions` stores one comma-delimited rule per row. `prev_page = 0` and `depth = 0` identify the root in legacy data. Variables and conditions refer to `game_id` and `page_num_id`. The dump uses `latin1`, caps most page text fields at 999 characters, and defines no foreign keys. [Schema dump](../textsimengine.sql), [Routes](../API/routes/gameRouter.js), [Controllers](../API/controllers/gameController.js), [Game model](../API/models/gameModel.js)

Existing play links and embeds load static files. The UI at `/:id` must be reachable and built with an API URL reachable from the viewer's browser. The API serves `exportedGames` relative to its working directory. Keep each alias's entire export folder, including its entry page, story pages, and CSS. A direct API export URL uses the API alone. Playback does not query the database per page, but the current API needs a working database connection at startup. External audio still needs its source URL. [API server](../API/server.js), [Embed](../UI/src/pages/Embed/Embed.jsx), [UI configuration](../UI/src/config.js), [Database connection](../API/models/dbconf.js)

## Known failure points

| Finding | Evidence and consequence |
| --- | --- |
| Collapsed nodes can disappear on save or export | The tree library moves collapsed descendants from `children` to `_children`. `convertTreeToList` walks `children`. The save replaces the old rows with the submitted set. The help page instructs authors to expand all before saving. [Editor](../UI/src/pages/GameInterface.jsx), [Help](../UI/src/pages/About/About.jsx), [Tree dependency declaration](../UI/package.json) |
| Tree edits can change story identity | The editor remaps page, parent, skip, and condition IDs through the tree widget. The traversal and remapping depend on current editor structure. Transfer needs explicit cycle and target validation. [Editor](../UI/src/pages/GameInterface.jsx) |
| A fresh database and creation code disagree | The import defines `password_crypt`. The create query also inserts into a `password` column absent from the dump. If a local schema contains both columns, creation stores the plaintext password as well as the hash. [Schema](../textsimengine.sql), [Game model](../API/models/gameModel.js) |
| Saves can partially apply or return early | Save deletes existing rows and queues replacement queries without a transaction. It concatenates SQL, and the branch with no conditions can acknowledge completion before the writes finish. [Game model](../API/models/gameModel.js) |
| Editor data lacks API authorization | The current route handlers do not enforce server-side ownership for draft reads, saves, or exports. The browser's signed-in editor view is a UI gate. The API also has overlapping permissive CORS configuration. [Routes](../API/routes/gameRouter.js), [API server](../API/server.js), [Controllers](../API/controllers/gameController.js) |
| Publish can report success too early | The model returns success after scheduling file writes. Write errors are logged separately. Files are overwritten in place and obsolete pages can remain. Authored markup and generated script also need an explicit safety boundary. [Game model](../API/models/gameModel.js) |
| UI failures are hard to diagnose | Several load, save, export, and download error handlers give authors no useful feedback. Some API errors are sent as HTTP success responses. [Editor](../UI/src/pages/GameInterface.jsx), [Controllers](../API/controllers/gameController.js) |

## Bundled exports and verification

| Export directory | Numeric HTML pages | Fixture value |
| --- | ---: | --- |
| `new` | 44 | Mid-sized graph and one page containing a text input. |
| `start` | 8 | Small graph and one input page. The folder also has `1 - Copy.html`. |
| `tr0` | 107 | Largest graph in the checkout and one input page. |
| `uwu` | 16 | Numeric variables and an existing ZIP. The ZIP opens and passes its integrity check, but contains 14 numeric pages. Pages `2` and `15` exist only in the expanded folder. |
| `yea` | 7 | One exported page contains an audio element. |

All five export folders have page `1`. A static scan found a file for each detected numeric destination in generated `"<number>.html?"` links. The scan does not cover browser execution, conditional reachability, or download generation. The checked-in ZIP represents a different snapshot from the expanded `uwu` folder. Treat all bundled exports as historical playback artifacts. [Bundled exports](../API/exportedGames)

The existing API test passed on Node `22.23.2`. It covers correct, incorrect, and unknown credentials at the model level with a mocked MySQL connection. The Vite production build passed. [Login test](../API/test/login.test.cjs), [Build script](../UI/package.json)

A disposable MariaDB instance imported the checked-in dump. Creating a new game against that schema returned `ER_BAD_FIELD_ERROR`. After adding the missing column to the fixture database, the API accepted the correct password, rejected a wrong one, loaded the starter page, and saved and reloaded two pages with variables. The export endpoint generated the game and HTTP served its entry page and stateful link. The download endpoint returned a valid ZIP with zero entries. The existing local database and exports were outside the fixture.

Running the installed tree library's collapse method and the editor's serializer on a two-node fixture reduced the serialized result to one node. Running generated player scripts in Node with a small DOM stand-in verified numeric state carryover, a hidden choice, and conditional routing for matching and nonmatching states. Inspection of the generated HTML confirmed input and audio elements. Browser layout, audio playback, and the complete browser authoring flow remain unverified.
