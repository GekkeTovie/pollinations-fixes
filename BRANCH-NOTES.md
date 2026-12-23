# Branch notes: quest #23900

Branch `quest/23900-polli-completion` on `GekkeTovie/pollinations-fixes`. Base: `main` (`0cfe19b`).

- feat(cli): tab completion (`polli completion bash|zsh|fish` + hidden `polli __complete`) and
  `polli models --quest-credit`, composing with `--type`, search, `--json`, `--voices` and `--stats`.
- Changed code files on this branch: `src/lib/completion.ts`, `src/commands/completion.ts`,
  `src/commands/models.ts`, `src/index.ts`, `src/lib/completion.test.ts`, `src/commands/models.test.ts`,
  `package.json` (0.1.117 -> 0.1.118).
- Not on this branch: `README.md` docs section and `package-lock.json` (version bump only). Run
  `npm install` in `packages/polli-cli` to refresh the lockfile. Both are in the patchset in the
  public workspace repo (`code-quests/23900/`).
- Tests on the local branch: `tsc --noEmit` clean; `vitest run` 683 passed, 1 skipped (54 files);
  build ok; Biome clean; bash 5.2 and fish 3.7 real completion checks; zsh 5.9 syntax + stubbed function.
- Upstream drift: upstream CLI is at 0.1.133; a rebased copy (`files-upstream/`, version 0.1.134) is in the
  patchset; `models.ts` added a "safety" type choice upstream.

Prepared by GekkeTovie.
