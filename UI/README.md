# TextSimEngine UI

Run these commands from `UI/` with Node.js 22.12 or later.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts Vite at `http://localhost:3000`.
- `npm run build` writes the production build to `dist/`.
- `npm run preview` serves the production build locally.

Set `STUDIO_API_URL` in `.env` if your local Studio API uses a port other than 3001. `VITE_API_URL` controls the legacy editor and published story embeds. See the [project README](../README.md) for the API and database setup.
