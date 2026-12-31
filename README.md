# muse-video-render

Chunked Remotion rendering on GitHub Actions (free minutes on a public repo).

- Code: `src/` (Three.js + Remotion scenes), `package.json`, `remotion.config.ts`
- Workflow: `.github/workflows/render.yml` — splits frames into parallel
  chunks, renders each on its own runner, stitches with ffmpeg, uploads a
  `final-video` artifact.
- To render: edit `render-request.json` (`entry`, `composition`,
  `total_frames`, `chunks`, `muted`) and push to `main`.
- `muted: true` renders video only; narration/music are muxed locally.
- No secrets in this repo. Binary assets (models, audio) are not included;
  compositions that need `public/` assets must add them first.
