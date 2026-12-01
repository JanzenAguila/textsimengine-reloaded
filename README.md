# TextSimEngine Reloaded

TextSimEngine Studio creates branching stories on your computer. It saves editable projects in MySQL or MariaDB and exports a single playable HTML file.

## Run the studio

Use Node.js 22.12 or later and a local MySQL or MariaDB database.

1. For a new database, import `textsimengine.sql` into an empty database. The dump drops and recreates the legacy tables. For an existing database, start with a restored copy of your own backup instead.
2. Copy `API/.env.example` to `API/.env`. Set the database host, database name, user, and password. Set overrides in `API/.env.local` if needed.
3. Run `npm --prefix API ci` and `npm --prefix UI ci` from the repository root.
4. Run `npm --prefix API run migrate:stories`. Keep the migration report and review any warnings. Open each imported project in the restored copy before migrating the database you plan to edit.
5. Run `npm --prefix API start` and `npm --prefix UI run dev` in separate terminals. Open `http://localhost:3000`.

The API listens on loopback port 3001 by default. Set `VITE_API_URL` in `UI/.env` if you change the API address. Keep database credentials in the API environment.

Use the **Theme** menu to choose **System**, **Light**, or **Dark**. The app remembers your choice in this browser. In-app playtests follow the app theme, and new-tab playtests use the choice selected when you open them. Downloaded Studio HTML follows the reader's system setting. Previously published legacy stories use their original styles.

## Deploy Studio to Railway

1. Connect the repository to a Railway service. Use `/` as the source root and leave the custom build and start commands blank. Railway detects the root `Dockerfile`, which builds the UI and serves it alongside the API.
2. Add a MySQL service named `MySQL` to the same Railway environment. Add these private database references to the **app** service variables. Adjust `MySQL` in the references if you renamed the database service.

   ```dotenv
   DB_HOST=${{MySQL.MYSQLHOST}}
   DB_PORT=${{MySQL.MYSQLPORT}}
   DB_USER=${{MySQL.MYSQLUSER}}
   DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
   DB_NAME=${{MySQL.MYSQLDATABASE}}
   ```

3. The Dockerfile sets `APP_MODE=hosted-studio`. Remove any conflicting `APP_MODE` override. If you set a target port for the public domain, set `PORT` to the same value.
4. Set the health check path to `/health` and deploy. Studio creates its tables on first startup. To move an editable project from another Studio, download it with **Back up project** and restore it with **Import backup**.
5. Under **Public Networking**, generate a domain for the app service. Open its HTTPS URL and log in with a game's alias and password to open it in Studio. Run a single app replica. Sessions last up to 12 hours and end when the app restarts or the author signs out.

Create games and restore editable backups from the login page. Each game has its own credentials. The page lists up to eight recently opened aliases in the current browser. Select an alias to fill it in, then enter that game's password.

Legacy games use their stored passwords. Studio imports an unmigrated legacy game after a successful login when the source tables are present. For a Studio game created or restored before per-game login, a database administrator can set its initial password. From a trusted shell with access to the Studio database, supply the new password through the `STUDIO_GAME_PASSWORD` environment variable and run `npm --prefix API run setup:game-password -- <game-alias>`. The command updates only an existing game whose password is empty.

## Play and back up a story

- In **New project**, select **Start with the key-and-door example** to play the sample story. Create a blank project to write your own.
- Add scenes, link them in **Outgoing links**, and use **State changes on entry** and **Show when all match** to gate a choice. Choose **Play from start** to play the current draft inside the editor or in a new tab. The in-editor playtest can also open a new tab from its starting scene.
- Use **Play this scene** to start mid-story with empty state and apply that scene's effects. Open the arrow on the right of either playtest to inspect variables, the path, and hidden links.
- The in-editor player, new-tab player, and downloaded HTML share a reading layout. The footer uses numbered scene titles such as **Two** or **Page 2**. Other scenes receive the next unused number in scene list order.
- Save the project, then choose **Download HTML**. Open the file in a browser or upload it to a static host. Linked audio uses its original URL and needs connectivity.
- Choose **Back up project** to download the editable draft, including unsaved changes. Use **Import backup** in the project library to restore it under a new alias.

## Preserve migrated and published stories

The migration adds InnoDB revision storage alongside the legacy tables. It creates revision 1 once per legacy game and reports orphan rows by their source identifiers. Imported projects carry the source rows and warnings in editable backups. Studio saves write new revisions only. Pause legacy edits when you migrate the database you plan to edit. Keep the database backup and original tables so you can recover source data. To recover changes made after migration, retain the new revision table or export editable backups before restoring an older database.

For existing public links get the UI and API back on their existing URLs. Run the API with `APP_MODE=playback`, and point `EXPORTS_DIR` at the existing export folder if it is outside `API/exportedGames`. Keep each game's complete folder. The API serves `/exports/:alias/index.html` without a database. Build the public UI with `VITE_API_URL` set to that API address, and keep the frontend's SPA fallback so `/:alias` still opens its embed.

If you need the old editor on a backup database, set `APP_MODE=legacy` and `SESSION_SECRET` in the API environment, and set `VITE_EDITOR_MODE=legacy` in the UI. This editor writes to the legacy tables. Use the studio for changes you want in versioned storage.

## Verify changes

Run `npm --prefix API test` and `npm --prefix UI run build` from the repository root.
