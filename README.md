# ProofOfWork
**Don't just send a résumé. Send proof.**

Turn a job description and a developer profile into an original, interactive JavaScript data tool. Try it with your own JSON, inspect acceptance cases and take a draft pitch and morning report to a hiring conversation. No applications or posts are sent.

## Run locally
Use Node 26 and [Tirion](https://www.tirioncode.com/reference/automate/headless/). In Tirion run first-time setup with **OpenAI → ChatGPT sign-in**, profile **chatgpt**, and choose a subscription model. Tested with Tirion 0.6.0.998. Use `tirion auth login --setup` for initial setup. Set TIRION_BIN in your shell for a nonstandard location. No API keys are required. Model requests consume plan allowance.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm start
```

Open http://127.0.0.1:4188. Submitting a job sends its description, profile and any fetched excerpt to Tirion. Keep personal data minimal. The local server has no public authentication layer. Keep it on loopback.

For a queue, put one JSON object or an array in runs/jobs.json and run `node worker.mjs runs/jobs.json` with the dashboard stopped. The worker exits when the queue is empty.

```json
{"description":"Build an audit tool that identifies repeated shipments and missing tracking references.","profile":"TypeScript, fulfillment systems, logistics analytics"}
```

An optional url field accepts a public HTTPS page without query parameters. One bounded HTML fetch, no redirects, IPv4 only. If unavailable, Scout records the gap.

## Architecture and recovery
[Omega](https://github.com/future-agi/omega) AgentSteps pass structured state through a custom model provider invoking Tirion headless with tools denied and bounded requests. Scout extracts evidence. Architect specifies a contract and at least three cases. Builder returns code. Reviewer compares outputs inside fresh QuickJS WebAssembly contexts with no host bindings, memory and time limits, then reviews quality. Two repair rounds are available. Pitcher drafts the pitch and limitations. Only verified means the supplied checks and review passed. It says nothing about production fitness.

SQLite in runs/ records jobs, attempts, timestamped events and successful stage outputs. The input hash deduplicates identical assignments. An OS-released SQLite lock serializes workers. Restart with `node worker.mjs` or `npm start`. Omega replays completed handoffs from checkpoints. An interrupted model call can be reissued. Three attempts per stage persist across restarts. After correcting login, use `node worker.mjs --retry RUN_ID` within the remaining budget. The dashboard supervisor restarts a crashed worker up to three consecutive times. The crash test kills a child process using fixture responses with real Omega and QuickJS.

Private runs/RUN_ID includes events.jsonl, prototype.js and report.json. Treat generated files as untrusted. Use the preview, never execute generated code directly on the host. Logs and artifacts stay local and unencrypted. Review evidence before publishing.

## Overnight study
For the Night Shift demo we built a log-gap analyzer. `node watch.mjs RUN_ID` is specific to this contract in oracle.mjs. It samples [public Omega CI runs](https://github.com/future-agi/omega/actions) every three minutes for a 6h15 window. Omega Scout records changed run IDs and timestamps. Reviewer compares changed rolling snapshots to a separate reference implementation. Pitcher summarizes observations at the end. Unchanged snapshots skip testing. The first sample is a baseline. Records overlap. CI timestamps represent external activity, not time spent by our agents. Report gaps and idle time explicitly.

The process is independent of the dashboard. Keep the machine awake and connected. Restart the same command to resume. Inspect runs/RUN_ID/night/events.jsonl and state.json. Three consecutive sampling errors or a mismatch stop the study. The supervisor retries abnormal process exits three times. A study requires a compatible verified build. It cannot turn arbitrary jobs into six hours of work.

## Quality and disclosure
GitHub Actions tests and builds every push. Import the repository into [SonarQube Cloud](https://sonarcloud.io/). For automatic analysis leave the CI scanner unset. For CI analysis disable automatic analysis and set repository variables SONAR_ORGANIZATION and SONAR_PROJECT_KEY plus secret SONAR_TOKEN. The main scanner waits for the existing quality gate. A skipped scanner gives no gate evidence.

AI tools used include OpenAI Codex for implementation, research and testing, and Sonar Tirion with ChatGPT GPT-6.1 Terra for the morning report module, independent oracle, prototype development and agent responses. Future AGI Omega orchestrates the team. The dashboard is local because it depends on private credentials, local processes and SQLite. MIT licensed.
