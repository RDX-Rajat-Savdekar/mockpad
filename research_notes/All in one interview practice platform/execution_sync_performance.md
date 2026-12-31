# Execution, sync and performance choices

Checked 26 December 2026. "Measured" means I read it that day from response headers or registry/API metadata; compressed sizes are the Brotli `content-length` served by jsDelivr. No code was downloaded or executed, so there are no first-hand timing numbers.

## In-browser execution: Python, JavaScript/TypeScript, Java, C++

### Takeaway
Python in Pyodide is about 6.2 MB on the wire and is mature; JavaScript is nearly free. Java is now feasible (TeaVM's compiler, about 6.7 MB, Apache-2.0; or CheerpJ, simpler but licence-bound). C++ is possible at about 20 MB with an experimental toolchain, so it is the one language where a server is the better default.

### Cited Findings

**Python (Pyodide)**
- Latest is 314.0.8, released 13 Nov 2026 — [Pyodide changelog](https://pyodide.org/en/stable/project/changelog.html). Licence MPL-2.0 — [npm registry](https://registry.npmjs.org/pyodide)
- Measured compressed transfer for the core files: `pyodide.asm.wasm` 3.44 MB, `python_stdlib.zip` 2.51 MB, `pyodide.asm.mjs` 0.26 MB, lockfile 25 KB, loader 7 KB; about 6.24 MB in total. jsDelivr serves them with a one-year `max-age` — [jsDelivr, v314.0.8](https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.asm.wasm)
- The project's own figures: a 6.4 MB first download, 4 to 5 seconds to initialise, and roughly 3x to 5x slower than native Python. The page gives no hardware or date for these — [Pyodide roadmap](https://pyodide.org/en/stable/project/roadmap.html)
- Breaking in 314.0.0 (9 June 2026): `pyodide.asm.js` became `pyodide.asm.mjs`, and classic (non-module) workers are no longer supported. Python moved to 3.14.2 — [changelog](https://pyodide.org/en/stable/project/changelog.html)
- 314.0.8 drops iOS 18.0 to 18.5 — [changelog](https://pyodide.org/en/stable/project/changelog.html)
- `setInterruptBuffer()` needs a web worker plus `SharedArrayBuffer`, which needs special security headers — [Pyodide interrupts](https://pyodide.org/en/stable/usage/keyboard-interrupts.html)
- Any static host works if it serves the WASM MIME type and correct CORS headers. The full distribution is over 200 MB; only the core files are needed to start — [Pyodide deploying](https://pyodide.org/en/stable/usage/downloading-and-deploying.html)
- pytest 9.0.2 and NumPy 2.4.6 are included packages; Hypothesis is not listed — [Pyodide packages](https://pyodide.org/en/stable/usage/packages-in-pyodide.html)

**Cross-origin isolation (affects Pyodide interrupts, WebContainers and YouTube together)**
- `Cross-Origin-Embedder-Policy: require-corp` blocks resources and iframes that have not opted in. COOP `same-origin` cuts communication with popups — [web.dev](https://web.dev/articles/coop-coep)
- Measured: YouTube's nocookie embed sends `Cross-Origin-Resource-Policy: cross-origin`, but its COEP header is only `report-only` — [YouTube embed response](https://www.youtube-nocookie.com/embed/M7lc1UVf-VE)
- `Document-Isolation-Policy` isolates one document without requirements on its iframes, but the announcement covers desktop Chrome 137+ only — [Chrome blog](https://developer.chrome.com/blog/document-isolation-policy)

**JavaScript / TypeScript**
- `quickjs-emscripten` 0.32.0 (MIT): default WASM build about 500 KB, with an interrupt handler, deadline helper, and memory and stack limits. The README says it has not been audited — [quickjs-emscripten](https://github.com/justjake/quickjs-emscripten)
- `esbuild-wasm` 0.28.2 is 3.06 MB compressed (measured) — [jsDelivr](https://cdn.jsdelivr.net/npm/esbuild-wasm@0.28.2/esbuild.wasm). Monaco's own TypeScript worker is 1.22 MB compressed (measured) — [jsDelivr, monaco-editor 0.58.0](https://cdn.jsdelivr.net/npm/monaco-editor@0.58.0/min/vs/assets/ts.worker-UVPVlqGu.js)

**Java**
- `teavm-javac` packs OpenJDK's javac and TeaVM in one WebAssembly module and works offline in the browser — [README](https://github.com/konsoletyper/teavm-javac). Its last push was 22 Nov 2026, with 92 stars — [GitHub API](https://api.github.com/repos/konsoletyper/teavm-javac)
- Measured size of the playground files: compiler 4.13 MB, runtime class library 2.38 MB, compile class library 0.20 MB; about 6.7 MB, served with no content-encoding — [TeaVM playground compiler](https://teavm.org/playground/compiler.wasm)
- TeaVM itself is Apache-2.0, 0.17.0 released 22 Nov 2026 — [TeaVM repo](https://github.com/konsoletyper/teavm)
- CheerpJ 5.1 supports Java 8, 11, 17, 21 and 25 and ships the full JDK, so it can compile in the browser. It needs HTTP Range support for hosted files — [CheerpJ changelog wiki](https://github.com/leaningtech/cheerpj-meta/wiki/Changelog)
- CheerpJ is free for personal, educational and hobby use and one-person companies, with a "Built with CheerpJ" credit, when loaded from its official CDN — [CheerpJ licensing docs](https://cheerpj.com/docs/licensing.html). Small Business is £100 per developer per month; self-hosting adds £5,000 per year — [CheerpJ prices](https://cheerpj.com/licensing)

**C++**
- `@yowasp/clang` 22.0.0 (18 Nov 2026, ISC): `llvm.core.wasm` 17.09 MB plus resources 3.07 MB compressed, about 20.2 MB; about 104 MB unpacked (measured) — [jsDelivr](https://cdn.jsdelivr.net/npm/@yowasp/clang@22.0.0-git20695-13/gen/llvm.core.wasm), [npm registry](https://registry.npmjs.org/@yowasp/clang)
- It can compile hosted C++ with `<iostream>`, but its driver "deviates" from standard Clang and it warns that WASI is "unevenly supported"; you supply the WASI runtime — [package README](https://cdn.jsdelivr.net/npm/@yowasp/clang@22.0.0-git20695-13/README.md)
- The GitHub repo is archived (last push 1 March 2026) although npm releases continue; I did not find where development moved — [GitHub API](https://api.github.com/repos/YoWASP/clang)
- Wasmer's clang: about 100 MB uncompressed with a stated goal of about 30 MB (October 2024; works in Chrome, Safari and Firefox) — [Wasmer blog](https://wasmer.io/posts/clang-in-browser)

### Inferences
- Avoid isolation headers site-wide. Stop infinite loops by terminating the worker and starting a fresh one. This needs no special headers and works for all languages. Cost: a re-initialise from cache, which can be hidden by keeping one spare warm worker.
- If isolation is ever needed, apply it only to a dedicated execution route or subdomain. `require-corp` on pages with YouTube would very likely block the embed, because the player does not enforce COEP itself. It may also break popup sign-in and cross-origin AI/voice widgets.
- Start loading Pyodide when a coding room or question opens, not on Run and not on the home page.
- JavaScript: run in a worker inside a sandboxed iframe with a deadline and `terminate()`. A bare same-origin worker can still make network requests and use IndexedDB, which matters in shared rooms where a peer's code is run. TypeScript needs only type stripping before the run.
- For Java, prefer TeaVM on licence grounds, after a compatibility test with typical solutions (`HashMap`, `PriorityQueue`, streams, records, `Scanner`). CheerpJ is the more complete Java but ties the app to its CDN and terms.
- With local execution, only the person pressing Run executes; the output is synced. Peers need no runtime.

### Gaps
- No trustworthy 2026 cold/warm benchmark for Pyodide was found, and the 4 to 5 second figure is undated. Measure on the target laptop and phone.
- No startup or download figure for CheerpJ 5.x, and no compile times for TeaVM or YoWASP.
- TeaVM's class library coverage was not checked.

## Server fallback for code execution

### Takeaway
Do not rely on the public Judge0 host as the main path: I found no published terms or service guarantee for keyless use. Run locally first, and send C++ (and any unsupported Java) to a fallback. For very low traffic, a hosted sandbox with a free allowance beats self-hosting Judge0.

### Cited Findings
**Judge0**
- The public instance reports version 1.14.0, a queue limit of 10,000, default CPU limit 5 s, wall limit 10 s, 256 MB memory, network off, batches up to 20 and `enable_wait_result: false`, so clients must poll or use callbacks — [ce.judge0.com/config_info](https://ce.judge0.com/config_info), [about](https://ce.judge0.com/about)
- It offers Python 3.14.0, Java 17.0.6, GCC 14.1.0, Node 22.08.0 and TypeScript 5.6.2 — [language list](https://ce.judge0.com/languages)
- Judge0's homepage lists paid plans at €27/month (2,000 submissions/day), €54 (5,000) and €107 (10,000), with €0.001 per extra submission; it makes no statement about a free public API — [judge0.com](https://judge0.com/)
- A third-party API directory says the public host applies undocumented per-IP throttling. Treat this as unconfirmed — [Jentic](https://jentic.com/apis/judge0.com/judge0)
- Newest self-host release is still v1.13.1 (18 April 2024), which fixed three critical vulnerabilities. Its Ubuntu 22.04 steps force the older cgroup v1 mode via a boot setting; it also runs Postgres and Redis — [Judge0 releases](https://github.com/judge0/judge0/releases). GPL-3.0 — [repo](https://github.com/judge0/judge0)

**Piston**
- The public API has not been freely available since 15 Feb 2026. Keys are refused for portfolio, individual and paid projects — [Piston README](https://github.com/engineer-man/piston)
- MIT; self-hosting needs a `--privileged` container and cgroup v2 — [Piston README](https://github.com/engineer-man/piston)

**Hosted sandboxes**

| Service | Free allowance | Paid rate |
|---|---|---|
| [Vercel Sandbox](https://vercel.com/docs/sandbox/pricing) | Hobby: 5 active CPU-hours, 420 GB-hours, 5,000 creations a month, 10 concurrent; pauses rather than charges when exceeded | $0.128/CPU-hour, $0.0212/GB-hour, $0.60 per million creations; memory billed in 1-minute minimum |
| [E2B](https://e2b.dev/pricing) | One-time $100 credit, 10 concurrent, 1-hour sessions | $0.000014/vCPU-second, $0.0000045/GiB-second; Pro $150/month plus usage |
| [Modal](https://modal.com/pricing) | $30 credit a month | Sandboxes $0.00003942/core-second, $0.00000667/GiB-second |
| [Cloudflare Containers](https://developers.cloudflare.com/containers/pricing/) | None on the Free plan | $5/month Workers Paid includes 375 vCPU-minutes and 25 GiB-hours; then $0.00002/vCPU-second and $0.0000025/GiB-second |

- Cloudflare Sandboxes and Containers became generally available on 13 April 2026 — [Cloudflare changelog](https://developers.cloudflare.com/changelog/post/2026-04-13-containers-sandbox-ga/). The SDK 0.x pricing page follows Containers rates and tells new apps to use "Sandboxes" instead — [Sandbox pricing](https://developers.cloudflare.com/sandbox/platform/pricing/)
- Fly.io shared-cpu-1x: $2.19/month at 256 MB, $3.69 at 512 MB, $6.70 at 1 GB; volumes $0.15/GB-month — [Fly pricing](https://docs.fly.io/about/pricing)

### Inferences
- Vercel Sandbox Hobby capacity: at the default 2 vCPU / 4 GB and the 1-minute memory minimum, 420 GB-hours covers about 6,300 one-minute sandboxes, so the 5,000-creation cap binds first. That is ample for a friends-only app, and it cannot generate a bill. One sandbox per room, reused, stretches it further.
- Execution cannot sit safely on the existing 256 MB realtime machine: Judge0 adds Postgres and Redis, and Piston needs privileged access. A crash or an escape would also take the rooms down.
- The fallback must be called from a small authenticated endpoint with per-room rate limits, never with a key in the browser.
- Keeping public Judge0 as a labelled "best effort" C++ option is reasonable at first; hide it behind one `run(language, files, stdin)` interface so it can be swapped.

### Gaps
- No official terms or rate limits for keyless ce.judge0.com were found; the RapidAPI pricing page returned no figures.
- Real sandbox start times were not measured; vendor claims ("milliseconds") carry no conditions.
- Whether Vercel's Hobby terms suit the app's intended use was not checked.

## Multi-file AI-assisted coding round in the browser

### Takeaway
Start with Python projects in Pyodide's virtual file system plus pytest: it is already in the stack, free, and needs no server. Add WebContainers only if real Node projects are required, since it demands isolation headers and a licence for commercial production.

### Cited Findings
- WebContainers run Node.js toolchains such as Vite and Webpack in a tab and are "always free for Open Source" — [WebContainers introduction](https://webcontainers.io/guides/introduction)
- For-profit production use needs a licence; prototypes do not. No price is published; it is a sales conversation — [WebContainers enterprise](https://webcontainers.io/enterprise)
- They require COOP `same-origin` with COEP `require-corp` or `credentialless` — [configuring headers](https://webcontainers.io/guides/configuring-headers)
- Full support in Chromium, beta in Safari 16.4+, alpha/beta in Firefox; blocking third-party cookies can stop it — [browser support](https://webcontainers.io/guides/browser-support)
- Sandpack is Apache-2.0, but its last release was 2.20.0 on 14 Feb 2025 and the last push was April 2025 — [Sandpack GitHub API](https://api.github.com/repos/codesandbox/sandpack). It accepts multiple files, templates and npm dependencies — [Sandpack usage](https://sandpack.codesandbox.io/docs/getting-started/usage)
- pytest 9.0.2 ships as a Pyodide package — [Pyodide packages](https://pyodide.org/en/stable/usage/packages-in-pyodide.html)

### Inferences
- Model a project as a Yjs map of path to `Y.Text`. On Run, write the files into the worker's file system and invoke pytest, returning structured results. The AI assistant gets the same file map and test output.
- JavaScript/TypeScript projects without a server can use a bundler (esbuild-wasm, about 3 MB) and a small in-worker test runner, avoiding both Sandpack's apparent stagnation and WebContainers' constraints.
- Escalate to a hosted sandbox for projects needing a database, a real server or native packages.

### Gaps
- No published WebContainer API price; third-party sites also show "custom".
- pytest start-up time in Pyodide was not found.

## Yjs backends

### Takeaway
The current stack has two dead ends: y-leveldb is archived, and y-websocket 3 no longer includes the server. Hocuspocus 4 with SQLite is the smallest safe move on the existing machine; y-partyserver on Cloudflare Durable Objects is the best fit if near-zero idle cost and no server upkeep matter more.

### Cited Findings
**Current stack**
- y-leveldb was archived on 7 March 2026 and is labelled deprecated. It stores incremental updates; `flushDocument` merges them — [y-leveldb](https://github.com/yjs/y-leveldb)
- y-websocket is at 3.1.0 (6 Aug 2026) — [npm registry](https://registry.npmjs.org/y-websocket). The server now lives in a separate package — [y-websocket](https://github.com/yjs/y-websocket)
- `@y/websocket-server` calls itself a development server, keeps documents in memory by default, and points to YHub or Hocuspocus for persistence, scaling or auth — [y-websocket-server](https://github.com/yjs/y-websocket-server)
- Yjs stable is 13.6.33; version 14 is still a pre-release — [npm registry](https://registry.npmjs.org/yjs)

**Hocuspocus**
- 4.11.0 (16 Dec 2026), MIT, needs Node 22+ — [npm registry](https://registry.npmjs.org/@hocuspocus/server/latest)
- v4 also runs on Bun, Deno and Cloudflare Workers — [v4 release post](https://tiptap.dev/blog/release-notes/hocuspocus-4-stable-release) (read through search extract). v3 and v4 providers and servers interoperate — [upgrade guide](https://tiptap.dev/docs/hocuspocus/getting-started/upgrade) (search extract)
- Recent releases added pre-auth resource limits, an authentication timeout, re-authentication on an open socket and `flushDelay` to batch updates — [releases](https://github.com/ueberdosis/hocuspocus/releases)
- The SQLite extension stores one binary blob per document using better-sqlite3. Its docs describe it as for local development, not production; `fetch` and `store` can be overridden — [SQLite extension](https://tiptap.dev/docs/hocuspocus/server/extensions/sqlite)

**Cloudflare**
- y-partyserver 2.2.0 (24 April 2026) — [npm registry](https://registry.npmjs.org/y-partyserver). `partykit`, the older package, was last released in May 2025 — [npm registry](https://registry.npmjs.org/partykit)
- `onLoad`/`onSave` hooks with a 2 s save debounce (10 s maximum), custom messages, and async `params` for auth tokens — [y-partyserver README](https://github.com/cloudflare/partykit/blob/main/packages/y-partyserver/README.md)
- Its changelog records a fix so Yjs rooms hibernate properly: connection state survives, heartbeats no longer keep the object awake, and clients re-sync the document on wake — [y-partyserver changelog](https://github.com/cloudflare/partykit/blob/main/packages/y-partyserver/CHANGELOG.md)
- Durable Objects free plan: 100,000 requests/day, 13,000 GB-s/day, 100,000 SQLite rows written/day, 5 GB stored. Incoming WebSocket messages bill at 20:1; outgoing are free; hibernating objects incur no duration charge — [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- In-memory state is lost on hibernation while clients stay connected — [WebSocket best practices](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)

**Others**
- y-sweet: MIT, S3-compatible persistence and per-document client tokens — [y-sweet](https://github.com/jamsocket/y-sweet). Its last release was 0.9.1 in Sept 2025 and last push Dec 2025 — [GitHub API](https://api.github.com/repos/jamsocket/y-sweet). Its maker joined Modal — [Jamsocket](https://jamsocket.xyz/blog/y-sweet-offline-support)
- Liveblocks: Free has 500 monthly active rooms, 10 connections and 10 MB per room, 3,000 collaboration minutes and 3,000 anonymous connections a month; Pro is $30/month; collaboration minutes cost $0.002 each — [Liveblocks pricing](https://liveblocks.io/pricing)

| Option | Idle cost | Persistence | Auth | Fit |
|---|---|---|---|---|
| Hocuspocus 4 + SQLite | Existing machine (Fly equivalent $2.19/month) | SQLite file on volume | `onAuthenticate` hook | Least change |
| y-partyserver | $0 within free limits | Object's SQLite via hooks | Token through `params`, checked in Worker | Best idle economics; a rewrite of the server |
| Liveblocks | $0 within caps | Managed | Managed | Minutes cap is tight |
| y-sweet | Own host + S3 | S3 | Built-in tokens | Release activity has stopped for a year |

### Inferences
- Durable Objects room cost: assuming 128 MB per object, one always-active room uses about 461 GB-s an hour, so the free 13,000 GB-s/day allows about 28 room-hours daily. With 20:1 billing, 100,000 requests/day is about 2 million incoming messages. (The 128 MB figure is from general knowledge, not a page read here.)
- Liveblocks' 3,000 free minutes could be only about 25 one-hour, two-person sessions if minutes are counted per person; the counting rule was not confirmed.
- Hocuspocus's SQLite warning is a docs stance; for one small process with backups it is a sound choice. On 256 MB, unload idle documents and cap document size regardless of backend.
- Before migrating, rooms can be treated as short-lived: export needed summaries, then start new rooms on the new store rather than converting LevelDB data.
- Room output, notes, roles and interviewer guidance need server-side authorisation. A plain y-websocket document is readable and writable by anyone holding the room ID, so private interviewer material must not live in the shared document.

### Gaps
- Memory use per room for each server on 256 MB was not found.
- The current state of the hosted Y-Sweet service could not be confirmed.

## Syncing Excalidraw through Yjs

### Takeaway
Replace the whole-scene JSON string with one entry per element, sending only elements whose version changed, throttled, with image files stored separately. Copy the design of `y-excalidraw`, not the dependency.

### Cited Findings
- `y-excalidraw` syncs per element, not per property: a `Y.Array` of `Y.Map`s holding `el` and an ordering string `pos`, with a separate `Y.Map` for files, awareness for cursors and per-user undo. It lists tests and benchmarks as still to do — [y-excalidraw](https://github.com/RahulBadenkal/y-excalidraw)
- Its last release was 2.0.12 on 10 Dec 2024 and it peer-depends on Excalidraw `^0.17.6`, not 0.18 — [npm registry](https://registry.npmjs.org/y-excalidraw/latest)
- Excalidraw's `onChange` supplies the full canvas state with no diff — [y-excalidraw](https://github.com/RahulBadenkal/y-excalidraw)
- Each element has a `version` that increments on change and a `versionNonce` used in reconciliation; deleted elements stay as tombstones, purged after 14 days in Excalidraw+ — [Excalidraw+ scene schema](https://plus.excalidraw.com/docs/api/scene-content-schema) (search extract)
- `restoreElements` accepts `localElements` so versions are handled correctly; leave `refreshDimensions` off during collaboration because it is costly — [Excalidraw restore](https://plus.excalidraw.com/docs/sdk/excalidraw/api/utils/restore)
- Repeated writes to a `Y.Map` make documents grow: 100,000 operations on 10 keys produced 524 KB with `Y.Map` versus 271 bytes with `YKeyValue` (from `y-utility`) — [Liveblocks Yjs guide](https://liveblocks.io/guides/yjs-best-practices-and-tips). A forum user reported a map updated about once a second reaching 6 MB — [Yjs forum](https://discuss.yjs.dev/t/document-growing-unbounded/3729) (search extract; page returned an error)

### Inferences
- Traffic illustration, not a measurement: a 200-element scene at about 1 KB per element means about 200 KB re-sent for each change; per-element sync sends about 1 KB.
- A whole-scene string also loses work: two people drawing at once overwrite each other, since the last write wins for the entire scene.
- Suggested shape: `YKeyValue` or `Y.Map` keyed by element ID with plain JSON values; keep a local `id -> version` table; write only changed elements in one transaction every 50 to 100 ms and on pointer-up; let Excalidraw's fractional index set order; keep pointers in awareness. `YKeyValue` limits growth from the many updates during a freehand stroke.
- Store pasted images in object storage with only a URL or ID in the document.
- The same growth concern applies to any shared key written often, such as a ticking timer. Store a start timestamp and compute the display locally.

### Gaps
- No benchmark comparing string, map and array layouts for Excalidraw was found; a small scripted test would settle it.
- Excalidraw's reconcile source could not be fetched (GitHub returned errors).

## Front-end loading

### Takeaway
The largest quick win is splitting Excalidraw out of the main bundle; then self-host a trimmed Monaco. Moving to CodeMirror 6 saves more, especially on phones, but is a rewrite rather than a tweak.

### Cited Findings
**Local observations** (this repository; existing build dated 18 July)
- The main entry script is 4.22 MB, 1.17 MB gzipped, plus a 1.82 MB (740 KB gzipped) Excalidraw chunk and mermaid/katex chunks — [local build](file:///Users/rajatsavdekar/Documents/GitHub/mockpad/client/dist/assets)
- `Whiteboard.jsx` and `SummaryModal.jsx` import Excalidraw statically, and I found no `lazy()` or `import()` calls in the client source. Monaco comes from jsDelivr at 0.55.1 through the loader's default — [client source](file:///Users/rajatsavdekar/Documents/GitHub/mockpad/client/src/components)

**Monaco and CodeMirror**
- Monaco 0.58.0 compressed (measured): editor core 734 KB, contributions 254 KB, CSS 109 KB, editor worker 88 KB; the TypeScript worker adds 1.22 MB when a JS/TS model opens — [jsDelivr](https://cdn.jsdelivr.net/npm/monaco-editor@0.58.0/min/vs/editor-CG9c2pE-.js)
- CodeMirror basic setup with one language: about 135 KB gzipped; minimal: about 75 KB — [CodeMirror bundling](https://codemirror.net/examples/bundle/)
- Sourcegraph cut its search page JavaScript from 6 MB to 3.4 MB by replacing Monaco, which was 2.4 MB (October 2022) — [Sourcegraph](https://sourcegraph.com/blog/migrating-monaco-codemirror)
- Collaborative bindings: `y-codemirror.next` 0.3.6 was released 18 Aug 2026 — [npm registry](https://registry.npmjs.org/y-codemirror.next); `y-monaco` 0.1.6 dates from 31 July 2024 — [npm registry](https://registry.npmjs.org/y-monaco)
- `@monaco-editor/react` loads from a CDN by default; `loader.config({ monaco })` with Vite `?worker` imports bundles it instead — [monaco-react](https://github.com/suren-atoyan/monaco-react)

**Excalidraw, JSON and caching**
- Excalidraw 0.18.1 (April 2026) loads fonts from a CDN by default; self-host by copying the fonts folder and setting `window.EXCALIDRAW_ASSET_PATH` — [Excalidraw installation](https://plus.excalidraw.com/docs/sdk/excalidraw/installation). Its production files total 17.7 MB, of which 13.1 MB is fonts (measured) — [jsDelivr file list](https://data.jsdelivr.com/v1/packages/npm/@excalidraw/excalidraw@0.18.1?structure=flat)
- Vite's `import.meta.glob` lazy-loads each matching file as its own chunk, and Vite preloads shared chunks to remove a round trip — [Vite features](https://vite.dev/guide/features.html)
- Workbox precaching skips files over 2 MB by default; `runtimeCaching` supports `CacheFirst` — [Workbox](https://developer.chrome.com/docs/workbox/modules/workbox-build)
- `vite-plugin-pwa` is at 2.0.0 (3 Oct 2026) — [npm registry](https://registry.npmjs.org/vite-plugin-pwa)

### Inferences
Priority order:
1. `React.lazy` for the room route and for the whiteboard, and `await import()` for `exportToSvg` at summary time. Both static imports must go, or Excalidraw stays in the main bundle.
2. Self-host Monaco with only the editor worker and the languages offered. This removes a third-party connection and the version tie to the loader. Leave the TypeScript worker off unless autocomplete is wanted, which is arguably unwanted in an interview.
3. Split the 300 questions: a small index (ID, title, tags, difficulty) and one JSON file per question, fetched on open and prefetched on hover. Solutions and interviewer notes go in separate files so the candidate view never downloads them. On static hosting this hides them from view, not from a determined user.
4. Service worker: precache the shell and question index; runtime `CacheFirst` for versioned Pyodide, Monaco, compiler and font files. Pyodide's 3.4 MB WASM (larger uncompressed) exceeds the default precache limit anyway. Never cache the WebSocket or API calls.
5. Reconsider CodeMirror only if phones matter: about 1.1 MB of Monaco against about 135 KB, at the cost of redoing cursors, themes and paste tracking.
- "20x faster" is realistic for specific actions (repeat code runs avoiding queue and polling; the home page's script weight; whiteboard traffic), not for every measure. Set budgets per action.

### Gaps
- No measurement of the deployed site's load time or interaction delay was made. The 18 July build may differ from the current code.
- `import.meta.glob` for 300 files adds many small chunks; plain fetched JSON files may be simpler. Not benchmarked.

## Showing a YouTube channel's videos

### Takeaway
Fetch the channel's list at build time (or on a schedule), save it as JSON, and render thumbnails with lite-youtube. Viewers then make no API calls and the player loads only on click.

### Cited Findings
- The channel RSS feed (`/feeds/videos.xml?channel_id=...`) needs no key. Measured: a sample channel returned 15 entries, a 15-minute cache lifetime and no CORS header; a `HEAD` request minutes earlier returned 503 — [sample feed](https://www.youtube.com/feeds/videos.xml?channel_id=UC_x5XG1OV2P6uZZ5FSM9Ttw)
- YouTube Data API: 10,000 units a day by default; `channels.list`, `playlistItems.list` and `videos.list` cost 1 unit each. `search.list` has a separate limit of 100 calls a day — [quota costs](https://developers.google.com/youtube/v3/determine_quota_cost)
- `playlistItems.list` returns up to 50 items a page and needs no OAuth for public playlists — [playlistItems.list](https://developers.google.com/youtube/v3/docs/playlistItems/list)
- A facade weighs 3 KB versus 540 KB for the player, which loads on interaction — [Chrome Lighthouse docs](https://developer.chrome.com/docs/lighthouse/performance/third-party-facades)
- `lite-youtube-embed` 0.4.0 (16 Nov 2026) — [npm registry](https://registry.npmjs.org/lite-youtube-embed). It uses youtube-nocookie.com, claims "approximately 224× faster" without a method, and on iPhone and iPad may create the player early so sound works in one tap — [lite-youtube-embed](https://github.com/paulirish/lite-youtube-embed)
- Privacy-enhanced mode keeps views from shaping recommendations and ads elsewhere. Embeds must send a referrer or playback fails with error 153 — [YouTube Help](https://support.google.com/youtube/answer/171780?hl=en)

### Inferences
- The missing CORS header means a browser on another origin cannot read the feed directly; fetch it in the build or a scheduled job, and keep the last good copy when the feed fails.
- RSS suffices for "latest videos". Use the API at build time for the full back catalogue, durations or playlists. Fifty videos cost one or two units. Keep the key in the build environment.
- Do not set `Referrer-Policy: no-referrer`, and keep video pages outside any COEP-isolated route.
- Link videos to question IDs in the question data so a walkthrough appears after an attempt, which is more useful than a separate gallery alone.

### Gaps
- The feed's 15-item cap was observed on one channel, and I found no official page documenting it or any uptime commitment.
