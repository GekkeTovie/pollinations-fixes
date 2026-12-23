# Branch notes: quest #23903

Branch `quest/23903-media-expires-at` on `GekkeTovie/pollinations-fixes`. Base: `main` (`0cfe19b`).

- feat(media): uploads return `expiresAt` (ISO-8601) so every caller can show when a link stops
  working; media, ffmpeg, visuals and computer pass the expiry through and document it.
- Full patchset, diff and test report: `code-quests/23903/` in the public workspace repo
  (`GekkeTovie/Pollinations`).
- Tests on the local branch: media 151, ffmpeg 23, visuals 10, computer 34 passed; biome clean;
  14 of 15 hunks apply to upstream `main`.

## Files NOT on this branch (too large to commit through the GitHub API used here)

- `media.pollinations.ai/src/index.ts` (67 KB)
- `media.pollinations.ai/src/media-upload.ts` (30 KB)
- `media.pollinations.ai/test/integration.test.ts` (194 KB)
- `apps/mcp/ffmpeg/worker.test.js` (26 KB)

They are in `code-quests/23903/files/` and `code-quests/23903/patch.diff` in the workspace repo.
The branch is therefore incomplete: the media route and its tests are missing.

Prepared by GekkeTovie.
