# Branch notes: quest #19174

Branch `quest/19174-mcp-pricing` on `GekkeTovie/pollinations-fixes`. Base: `main` (`0cfe19b`).

- feat(mcp): new free hosted MCP server `pricing` (`apps/mcp/pricing`) with three read-only tools over
  the live `GET /models` catalog: `estimate_call_cost`, `compare_model_costs`, `plan_budget`.
- Registered in `shared/registry/mcp.ts`, `gen.pollinations.ai/wrangler.toml`, `worker-bindings.d.ts`,
  the gen catalog test, `src/docs/mcp.md`, and the site's `model-abilities.tsx` map.
- Full patchset, diff and test report: `code-quests/19174/` in the public workspace repo
  (`GekkeTovie/Pollinations`).
- Tests on the local branch: pricing 15/15, gen proxy 95/95, shared 855/855, site 7/7; gen typecheck
  clean; biome clean.

## Files NOT on this branch (too large to commit through the GitHub API used here)

- `gen.pollinations.ai/test/mcp-proxy.test.ts` (61 KB): expected catalog entry for pricing.
- `gen.pollinations.ai/wrangler.toml` (28 KB): `PRICING_MCP` service binding in 4 environments.
- `apps/mcp/pricing/worker.test.js` (27 KB): the 15 server tests.
- `apps/mcp/pricing/package-lock.json` (61 KB): run `npm install` in `apps/mcp/pricing`.

They are in `code-quests/19174/files/` and `code-quests/19174/patch.diff` in the workspace repo.
The branch is therefore incomplete: the gen binding, the gen catalog test and the pricing tests are missing.

Prepared by GekkeTovie.
