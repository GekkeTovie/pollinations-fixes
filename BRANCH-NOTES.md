# Branch notes: quest #23902

Branch `quest/23902-agent-types-runner` on `GekkeTovie/pollinations-fixes`. Base: `main` (`0cfe19b`).

- feat(sdk): `@pollinations/sdk/agent` contract types (`AgentContext`, `AgentMcp`, `AgentRespond`,
  `AgentModel`, `AgentPollinations`, `AGENT_LIMITS`, `AGENT_SDK_VERSIONS`), an example agent, and drift
  tests that read the production runtime.
- feat(cli): `polli agents run <file> "prompt" [--json] [--stream]` with a local runner that enforces the
  production limits (16 mcp.tools calls, 8 steps by default, 64 outgoing requests).
- Not on this branch: `package-lock.json` files (version bumps only), the README, `SKILL.md` and
  `BUILD_YOUR_OWN_AGENT.md` doc sections. Run `npm install` in `packages/sdk` and `packages/polli-cli`
  to refresh lockfiles. All are in the patchset in the public workspace repo (`code-quests/23902/`).
- Tests on the local branch: SDK `vitest run` 380 passed; CLI `vitest run` 671 passed, 1 skipped
  (20 of those are new); Biome clean.

Prepared by GekkeTovie.
