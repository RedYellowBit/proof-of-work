# Dec 22 · ProofOfWork
Node 26, Omega 1.9, signed Tirion 0.6.0.998 with ChatGPT. Manual access, trace sharing off.
Verified npm test (10 including hard-kill recovery), npm run build, npm run demo, four viewport checks.
Live demo 15:40–15:42 UTC used real company-page research, one repair, 5/5 tests.
Overnight field study began 15:46 UTC. First public Omega CI snapshot passed independent comparison.
Recovery: npm start for UI and workers. Preserve runs/. Resume the study with
node watch.mjs 4e703b4ac0db7271218c28895b7e1ec88e47d66093fd6f628cfdfacc42c15bf9
Check night/state.json and events.jsonl. Never infer continuous work from elapsed time.
Second study began 16:15 UTC. Run node experiment.mjs to resume only if stopped.
It forecasts pending CI outcomes before resolution, compares the Domyn evaluator against
an independent calculation, and applies threshold updates only to subsequent forecasts.
Check runs/experiment/state.json and events.jsonl. Both studies include idle sampling intervals.
Dashboard http://127.0.0.1:4188 · public https://redyellowbit.github.io/proof-of-work/
Domyn passed 6 + 6 tests. Publishing passed 5 + 3 checks. Verified mobile, desktop, offline app and GitHub Pages.
Secret incident reviewed in SECURITY.md. Gitleaks hook and CI enabled. No rewrite.
SonarCloud redyellowbit / RedYellowBit_proof-of-work automatic analysis passed for 37ed316 with zero open issues.
Omega confirmed the Tirion fix via node sonar.mjs verify 1797956650158. Keep default gate rules intact.
The private exporter node proof-log.mjs --follow periodically updates runs/submission/morning.md and evidence.jsonl.
Run node proof-log.mjs for a fresh snapshot. Verify finished flags, errors, waits and actual work before any duration claim.
Pending final overnight evidence review, video, feedback and submission. See SUBMISSION.md.
