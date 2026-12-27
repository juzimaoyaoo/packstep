# Packstep

[Open the planner](https://juzimaoyaoo.github.io/packstep/) · [Replay a certificate](https://juzimaoyaoo.github.io/packstep/lab.html)

A small shop packing one product at a time can compare a mixed-carton plan against buying a single size. A placement certificate travels to the packing bench. Customer notes stay on the local print sheet.

## Try three decisions

1. Start with 46 tea tins. Each packed unit weighs 156 g. With 3 mm of padding per face the outer envelope is 152 × 57 × 102 mm. Mixed rows fit 21 per layer in L, compared with 18 in a uniform grid. Two layers plus four units in S cost $21.28 at the illustrative rates. The best single-size split costs $27.46.
2. Choose 47 on the chart. A medium carton of seven and a large one of forty cost $23.83. Choose 49. The price stays flat. Use the layer picker and rotate the view.
3. Select Jars. Compare the default ($35.22, three cartons) with “less handling” ($35.28, two cartons) and “less space” ($51.47, nine cartons). The extra six cents and the extra labor are different trade-offs.

Export Proof to get the integer coordinates and rate totals. Open the test bench and replay the JSON without invoking the optimizer. Try a collision or an extra cent. The network drills are fixtures. The planner's second inspection uses two real HTTPS requests and prompts separately for each one.

## Components and limits

- The browser reads agent-manifest.json, links.json, the resolved network, the action catalog and the router weights. The dispatcher interprets an English priority with a small trained 20-hidden-unit intent classifier or takes a direct selection. The planner uses the local solve_cartons action. The optional loadcheck network, published under peer/, delegates from inspector to proofreader, which can only call replay_cartons. Only declarative JSON is retrieved from the external origin. The destination gets no order payload. Both networks execute on the caller's machine. The raw host and the Pages host serve files maintained by the same project.
- The checker replays upright constraints, padded dimensions, containment, full support, non-overlap, gross mass, arithmetic and count. It does not prove global optimality, authenticity or real-world suitability. Rates are hypothetical. No purchase, delivery promise, tax, dimensional surcharge or carrier relationship. Distances in mm, weights in g, prices in USD cents. Each [x,y,z,width,depth,height] describes a padded envelope with origin at the carton floor. Units share dimensions and mass.
- Each orientation has repeated layers. Within a layer a pair of orthogonal strip directions is tried. The solver enumerates integer row splits and uses dynamic programming over quantities to compare all allowed mixtures of S/M/L cartons. This is not unrestricted 3D bin packing. Inspect physical tolerances, wrapping weight and material strength separately.
- The runtime implements a bounded task-specific JSON profile inspired by [Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). A compatible publisher must use these mode tags, interfaces and read actions. Arbitrary LLM instructions, executable peer tools, third-party MCP connections and BYOK are unsupported. The default classifier is a compact neural network, not a general-purpose LLM. Browser callers can supply an alternative local router with an id and async generator infer(text,signal) yielding a goal of cost, space or count. Do not grant an untrusted router access to the page. There is no hosted model service. Prefer the selector for ambiguous requests.
- The per-run limits are one concurrent operation, five graph levels, nine agent calls, eight reads, 90 KB per JSON artifact, twelve model events and 75 seconds including the consent window. The last 32 status events are held in memory. The browser enforces HTTPS and CORS for remote reads with credentials omitted and redirects disabled. No prompts, credentials, conversation or private notes are saved by the app.

## Run and reuse

Serve the repository with Python 3 from its root using python3 -m http.server 8000 --bind 127.0.0.1. Open http://127.0.0.1:8000/ in a browser. No installation or account is required.

For a programmatic call from an ES module use the following example.

```js
import {runtime} from './runtime.js'
const order = {x:146, y:51, z:96, mass:156, gap:3, qty:46, upright:true, goal:'cost'}
const result = await runtime().run({order, request:'cut postage'})
console.log(result.plan.cost, result.local.pairs)
```

There are two read-only [MCP](https://modelcontextprotocol.io/specification/2025-06-18/server/tools) tools. The browser uses an in-memory JSON-RPC transport. In a local MCP client set the command to node and the only argument to the absolute path of stdio.mjs. Use Node 22.18+ or 24. The stdio server supports the 2025-06-18 protocol, initialization, ping, tools/list and tools/call. It has no network, booking, shell or write tools.

Run node test.mjs inside this folder for deterministic regression tests. The example.json file is an independent replay fixture. The optional Python script train.py retrains the text router on synthetic phrases with PyTorch. Developer probes informed training and are not held-out performance measurements. The tests and the rates are demonstrations, not field data.

Built with OpenAI Codex assistance for design, implementation, original vector artwork, synthetic examples, testing and documentation.

The two HTML entry points include the reviewed modules, stylesheet and local JSON snapshots in the document to avoid a serial chain of network fetches on slow connections. The standalone runtime and manifest remain available. External inspection always requests live data after permission. To rebuild the pages after an edit, use python3 build.py in this folder, then run the tests again.
