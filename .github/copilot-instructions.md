# Sublime coding instructions

## Big picture
- This is a React 19/Vite SPA in `frontend/` plus an Express 5/CommonJS API in `backend/`; start and modify them separately.
- `backend/src/server.js` loads `backend/src/app.js`. Mounting and route prefixes are authoritative in `app.js`, for example `/pedidos`, `/produtos`, `/calendario`, `/caixa`, `/visaoGeral`, `/usuarios`, and `/dashboard`.
- Normal backend flow is `routes/*.js` → `controllers/*.js` → the shared Prisma client in `backend/src/config/database.js`. Dashboard is the exception: `dashboardController.js` → `dashboardService.js`; use a service only when aggregation belongs there.
- Keep order flows consistent: pedido mutations in `pedidoController.js` also synchronize calendar delivery via `pedidoCalendarioService.js` and cash movement via `pedidoCaixaService.js`, inside the same Prisma transaction.
- Data is MySQL/MariaDB via Prisma 7 and `@prisma/adapter-mariadb`. Models and Portuguese/Snake_Case fields live in `backend/prisma/schema.prisma`; do not rename database fields casually.
- Frontend routing is centralized in `frontend/src/App.jsx`. Feature pages are under `frontend/src/pages/<feature>/`; use `frontend/src/componentes/`, not the duplicate/stale `frontend/src/components/` layout.

## Commands and setup
- Backend: `cd backend && npm install`, `npm run dev` (nodemon) or `npm start`; server entry is `src/server.js` and default port is `3000`. `npm run prisma:generate` is the explicit Prisma Client generation command; install/postinstall also runs it.
- Frontend: `cd frontend && npm install && npm run dev`; validate with `npm run build` and `npm run lint`.
- Use `DATABASE_URL=mysql://root:@127.0.0.1:3306/sublime_db` for the documented local fallback. Set `JWT_SECRET`; auth middleware has a fallback development secret. `PORT` may override `3000`.
- `sublimedb.sql` is the repository SQL snapshot. There is no migration workflow or configured automated test script; use `backend/src/tests/testes_backend.http` for manual endpoint checks.

## API and data conventions
- Follow existing HTTP shapes rather than introducing a global response contract: CRUD modules commonly return `{ data, total }`, while dashboard/alert modules use `sucesso`, `mensagem`, and `dados/error`.
- Reuse the shared `prisma` instance and Prisma transactions for multi-table writes. Follow `pedidoController.js` for centavos arithmetic, input validation, `P2025` 404 handling, and Decimal/Date conversion.
- Never trust browser-supplied prices or totals for pedidos. `montarItens()` in `pedidoController.js` rebuilds name, cost, price, and subtotal from `produtos` inside the transaction.
- Convert Prisma Decimal values with `Number(...)` or string helpers before JSON responses. Convert dates explicitly (`toISOString().slice(0, 10)` or existing DD/MM/YYYY helpers); MySQL DATETIME civil values are deliberately timezone-sensitive.
- Multipart upload examples are `pedidoRoutes.js` and `produtoRoutes.js`: files are validated and held in memory, then stored as bytes in MySQL. Preserve the 10 MB and allowed-MIME checks.
- `/usuarios/login` and `POST /usuarios/` are public; protected `/usuarios` routes use `senhaAut` and `/perfil` needs the decoded JWT. The middleware sets `req.usuarioId`, but `usuarioController.perfil()` currently checks `req.usuario` instead—verify/fix this mismatch, do not assume either shape works.

## Frontend conventions
- Prefer `frontend/src/services/api.js`, which exports `API_URL` from `VITE_API_URL` or `http://localhost:3000`, for new API calls. Many existing pages still call that URL directly or use `native fetch`; do not make an unrelated URL refactor.
- Preserve Portuguese labels and status names. Existing controllers commonly expose uppercase frontend statuses (for example `EM_PRODUCAO`) while Prisma stores Portuguese enum values such as `em_produ__o`.
- Keep legacy flat routes in `App.jsx` when changing navigation, such as `/fluxocaixaregistrar`, `/registrarmeta`, `/detalhesordem/:id`, and `/excluirordem/:id`.
- Pages are mostly stateful `.jsx` modules with `useState`, `useEffect`, modals, and local fetch helpers. Match a neighboring feature rather than introducing a new app-wide state framework.
- Formatting is intentionally page-specific: preserve existing BRL parsing, `DD/MM/YYYY` ↔ ISO helpers, and Brazilian-time-zone logic such as `America/Sao_Paulo`.

## Change cautions
- When adding an endpoint, update `backend/src/app.js` and `vercel.json`; both are currently incomplete against app mounts: `vercel.json` does not list `/calendario`, `/produtos`, `/caixa`, or `/visaoGeral` API prefixes.
- Schema changes require `backend/prisma/schema.prisma` plus `backend/prisma.config.ts` and `backend/prisma7.config.ts`, then Prisma generation. Use snapshots for recovery, not as migrations.
- Before touching dashboard figures, read `dashboardService.js`; it aggregates delivered sales, cash entries/exits, stock, production, and goals with centavo-safe arithmetic and Brazil date logic.
- Prefer scoped fixes: hard-coded URLs, duplicate folders, and legacy route names coexist. Inspect the actual mount in `app.js` and the matching page/controller before changing behavior.
