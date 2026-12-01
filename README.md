# TextSimEngine Reloaded

Run the API and UI in separate terminals with Node.js 22.12 or later.

Copy `API/.env.example` to `API/.env` if the local file is missing. Set `DB_PASSWORD` and `SESSION_SECRET` in `API/.env`. Generate a session secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.

From `API/`, run `npm ci` and `npm start`. The API listens on port 3001 by default. For a local database, set the connection details in `API/.env.local`. When present, this file overrides the settings in `API/.env`.

Copy `UI/.env.example` to `UI/.env` if you need to change the API URL. Rename `REACT_APP_API_URL` to `VITE_API_URL` in any existing UI env files. From `UI/`, run `npm ci` and `npm run dev`. Open `http://localhost:3000`. `VITE_API_URL` is public browser configuration. Keep credentials in `API/.env`.

To initialize an empty MySQL database, import `textsimengine.sql` with the target database selected. The dump drops and recreates its tables, so check for existing tables before importing. InfinityFree free hosting accepts imports through phpMyAdmin and blocks direct MySQL connections from a locally running API.
