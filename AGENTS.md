# AGENTS.md — Dal vivo

Operating contract for coding agents. Derived from the rules of our Expo projects and reduced to
what a one-day web app needs. The user's explicit request wins; when it conflicts with a recorded
decision, explain the consequence before changing it.

## 1. Language

- Code, identifiers, filenames, comments, logs and configuration keys: **English**.
- User-facing copy: **Italian**, and only in `src/copy.ts`. Never hardcode copy in components.

## 2. Sources of truth

1. current explicit user instruction;
2. the active GitHub issue and its acceptance criteria;
3. `docs/SPEC.md` (numbered decisions S1, S2, …);
4. existing implementation.

When sources disagree, follow the higher one and say so. Never average or choose silently.

**Open decisions: stop and ask.** If the issue or `docs/SPEC.md` leaves a product, functional,
security or visual decision open, ask the user before implementing anything that depends on it.
Prepare the safe parts first, then ask one concrete question with the tradeoff. Never assume.

## 3. Product invariants

- One Expo/React Native codebase, **published only as web** (SPEC S13). No native builds, no stores.
- The audience is anonymous: no login, no profiles, no personal data. One anonymous id per device.
- The presenter controls the phase. Phase changes and resets are enforced **server-side**; the
  public client can never perform them, even by calling the API by hand.
- Results are never shown on phones, only on the presenter's big screen (SPEC S9).

## 4. Configuration and secrets

- Environment-dependent values come from `EXPO_PUBLIC_*` variables in `.env` (ignored by Git);
  `.env.example` lists them. Never hardcode URLs or keys in code.
- `EXPO_PUBLIC_*` values end up in the public bundle: only public values go there (Supabase URL
  and publishable key). Never a service-role key, database password or presenter code.
- Never log tokens, keys, codes or vote payloads tied to a device id.

## 5. Stack and structure

| Responsibility | Choice |
|---|---|
| Platform | Expo (SDK of `package.json`), React Native Web |
| Styling | NativeWind (Tailwind 3); colors only from `src/theme/brand.json` (S18) |
| Backend | Supabase (from DV-02), schema only through versioned migrations in `supabase/` (S19) |
| Unit tests | Jest (`jest-expo`) + React Native Testing Library (S17) |
| E2E | Playwright (DV-07) |
| Hosting | Vercel Git integration: production from `develop`, a preview per pull request (S20) |

```text
App.tsx          entry point, thin (Expo naming, exception to kebab-case like index.ts)
src/screens/     one file per screen, with its test next to it
src/theme/       brand.json: app name and palette, shared with app.config.ts and Tailwind
src/copy.ts      Italian copy
src/config.ts    the only reader of EXPO_PUBLIC_* variables
supabase/        migrations
docs/SPEC.md     specification
```

- Install Expo/React Native packages with `npx expo install`.
- **Ask before adding any dependency** not listed above.
- TypeScript strict; no `any`; narrow `unknown` at trust boundaries. Kebab-case filenames,
  PascalCase components, camelCase values.
- No speculative abstractions: share code after real reuse. Exception the spec requires: the
  voting mechanism is generic and reused by survey and candidates (DV-04, DV-05).

## 6. Accessibility and UI

- Mobile-first: large touch targets, one question per screen, readable at 200% text.
- Headings have `accessibilityRole="header"`; selected options announce their state.
- WCAG AA contrast against the dark theme.

## 7. Working agreement

- Keep the diff inside the active issue.
- Tests are part of the work, not an extra: every behavior gets a test, written first where
  practical. A bug fix starts with a failing test.
- Work on a branch `<type>/DV-NN-<slug>`, open a pull request (`gh pr create`) to `develop`
  titled like the issue. Never commit directly to `develop` or `main`. Use `Closes #N` only when
  every acceptance criterion is met, otherwise `Parte di #N`. Merging belongs to the user.
- Ask before: new dependencies, schema or security changes outside the issue, CI changes outside
  their issue, destructive Git or filesystem operations, anything touching the talk's live data.

## 8. Quality gates

Every change passes locally and in the GitHub Actions `verify` workflow, and the pull request
reports:

```bash
npm run typecheck
npm run lint
npm test
npm run export:web
```

Never claim a check passed when it was skipped or unavailable. Complete means: acceptance criteria
met, gates green, docs consistent, no unrelated diff.
