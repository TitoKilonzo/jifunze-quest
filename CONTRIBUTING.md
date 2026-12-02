# How we work

1. Put your repository on GitHub once, with `main` and `develop`. Protect both: require CI and 1 review.
2. One issue per backlog ticket (`docs/backlog.csv` lists them). Branch from `develop`: `feature/JQ-505-quests`.
3. Write the tests with the code. Run `npm run lint && npm run typecheck && npm test`.
4. Open a pull request into `develop`. Someone other than you reviews it.
5. The lead also reviews migrations, API contract changes and anything security-sensitive.

## Adding a feature

1. Change `prisma/schema.prisma` if needed, then create one migration (see the warning in the README).
2. Add the Zod schema in `packages/validation` and shared types in `packages/shared-types`.
3. Put logic in your module's `*.service.ts`. To reach another module's data, call its service.
4. Replace the matching `todo(...)` route. Update `docs/api/openapi.yaml`.
5. Replace the `ComingSoon` screen in `apps/web/src/app/App.tsx`.
6. Test: success, bad input, wrong role, and **another user's data**.

## Definition of done

- The ticket's "Done when" is met, with tests, and CI passes.
- Permissions are enforced in the API, not only hidden in the UI.
- No answer keys, secrets or children's personal data in responses, logs or AI prompts.
- Docs are updated.
