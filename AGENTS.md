# AGENTS.md

## Project Context

This is a Base44 app repository. Treat it as user-owned application code, keep changes focused on the user's request, and preserve existing project conventions.

Start with `README.md` for local setup, environment variables, and publish workflow.

## Base44 References

- CLI overview: https://docs.base44.com/developers/references/cli/get-started/overview.md
- Agent skills: https://docs.base44.com/developers/backend/overview/skills.md

If your agent supports Agent Skills, install or update Base44 skills before Base44-specific work:

```bash
npx skills add base44/skills
```

## Key Files

- `src/`: frontend application source.
- `src/api/base44Client.js`: frontend Base44 SDK client.
- `vite.config.js`: Vite config and Base44 Vite plugin setup.
- `.env.local`: local-only environment values; never commit secrets.

## Working Notes

- Use `base44 dev` as the default local development command when you need the local Base44 backend. It can run the backend and frontend together.
- When docs or code mention the frontend being started automatically, that usually means the Base44 project config includes `site.serveCommand`, for example `"serveCommand": "npm run dev"` in `base44/config.jsonc`.
- Use `npm run dev` only for frontend-only work against the hosted Base44 backend.
- Prefer the existing Base44 CLI workflow over adding new npm scripts for Base44-specific tasks.
- Reuse the existing SDK client and Vite plugin patterns before adding new Base44 integration paths.
- Run the relevant checks from `package.json` before finishing code changes.

## ATLAS Genesis Sync Rule (PERMANENT — NEVER FORGET)

When ATLAS commits code to GitHub via the Genesis Engine (`atlasGenesisWrite`), those committed changes MUST also be applied to the live codebase. The GitHub commit alone is NOT enough — the running app doesn't auto-sync from the repo.

**Rule:** Whenever you see "Applied" EvolutionProposals with `genesis_committed: true` in their `test_results`, you MUST:
1. Fetch the `existing_implementation` and `proposed_implementation` from each Applied proposal
2. Use `find_replace` to apply the diff (existing → proposed) to the corresponding source file in the codebase
3. If the existing code doesn't match (already applied), skip that file — it's already synced

This rule exists because:
- `atlasGenesisWrite` commits to `github.com/Shawnr361/atlas-self`
- `atlasApplyCodeEdit` only saves the code to the database — it does NOT write to source files
- The live app codebase is separate from the GitHub repo
- Without this sync step, approved changes are "committed" but never actually live in the app

**When to check:** At the start of every session, or whenever the user mentions applying/approving code changes, check for Applied proposals and sync them to the codebase.