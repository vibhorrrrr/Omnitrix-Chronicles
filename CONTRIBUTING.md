# Contributing

1. Follow the README quick start; make sure `npm run typecheck` and `npm test` pass before you start.
2. Keep the layers separate (see [docs/architecture.md](docs/architecture.md)):
   game rules in pure packages, application logic in `src/server`, UI in components.
3. Never compute game outcomes in the browser. Validate every input on the server with Zod.
4. New content (aliens, abilities, enemies, items, encounters, campaigns) is data under `content/` and must pass its
   schema. Step-by-step guide with field references: [docs/content-guide.md](docs/content-guide.md).
   Ben 10 franchise content is welcome as unofficial fan content; it is not covered by the MIT license.
5. Add tests with every change: unit tests next to the code (`*.test.ts`); integration tests use the
   `omnitrix_test` database via `apps/web/tests/db.ts`.
6. Database changes: edit `database/schema/schema.prisma`, run `npm run db:migrate -- --name <change>`,
   commit the generated migration.
7. Keep components small and typed; avoid new dependencies unless clearly justified.
8. Never commit `.env` or secrets. Server-only modules import `server-only`.
9. Security issues: see [SECURITY.md](SECURITY.md) and report them privately.
