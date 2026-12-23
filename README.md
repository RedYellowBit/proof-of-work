# ProofOfWork

**Don't just send a résumé. Send proof.**

I once built a working hiring pitch for a startup instead of just sending my résumé. I liked having something I could show. I wanted to automate the parts I’d have to repeat for every role, like reading up on the company, choosing a small problem and checking whether the demo actually works.

[Try the public demo](https://redyellowbit.github.io/proof-of-work/) · [The Morning Proof](runs/public/morning.md) · [Run log](runs/public/mobility.jsonl)

![The studio starts with a job description](docs/overview.png)

[Tirion and Omega evidence](docs/verification.md) · [Recovery log](runs/public/handoffs.jsonl) · [Forecast comparison](docs/follow-up.md) · [SonarCloud](https://sonarcloud.io/dashboard?id=RedYellowBit_proof-of-work)

## Try this experiment

I used a [Domyn AI Engineering and Research internship listing](https://www.linkedin.com/jobs/view/ai-engineering-and-research-intern-at-domyn-4440447395) as a brief. The role involved evaluating models on financial data. [Domyn describes](https://www.domyn.com/) how important it is to trace decisions in regulated industries.

Choose **AI research intern**. Set the threshold to 0.95 and run it. Watch what happens to recall. The evaluator uses synthetic predictions so you can explore missed flags without anyone’s financial records. It’s my independent example. I haven’t trained a model or worked with Domyn’s data.

![The interactive risk flag evaluator and its measured precision and recall](docs/evaluator.png)

For something completely different, choose **Accessibility intern**. It checks an article outline for missing titles and skipped heading levels. I used a fictional student publishing role for this one.

[Phone screenshot](docs/mobile.png) · [The Morning Proof](docs/report.png) · [Design notes and licenses](DESIGN.md)

For a third example, run `node --test test/podcast.test.mjs`. The [podcast benchmark and pitch checks](docs/verification.md#hiring-pitch-and-podcast-follow-up) are available offline.

## How it works

Try **Energy dashboard** on the public site. Paste spreadsheet rows with the headers name, actual and budget, separated by tabs. Run the tool, filter overruns and download CSV. Open Research for the ranked ideas or Pitch for an editable application ZIP with an offline app, source, checks and interview notes.

Paste a role, your skills and optionally a public company page. Scout gathers evidence. Architect narrows it down to one problem and writes acceptance cases. Builder writes a JavaScript function. Reviewer runs it in fresh QuickJS WebAssembly contexts and can ask for two rounds of fixes. Pitcher drafts a message and **The Morning Proof**, including what failed.

[Omega](https://github.com/future-agi/omega) coordinates the handoffs. SQLite stores checkpoints. If the worker dies, completed steps replay from disk. The interrupted call can run again. [Tirion](https://www.tirioncode.com/reference/automate/headless/) generated the prototypes, report formatter, reference oracle and rolling prediction baseline. I used OpenAI Codex for research, implementation, review and testing, and Tirion with a ChatGPT subscription for development and runtime responses.

The first two tools passed 12 and 8 checks respectively. [CI](https://github.com/RedYellowBit/proof-of-work/actions) replays both tools and kills a fixture worker to test recovery. The public site ships [reviewed examples](examples). It can save a new brief to your device. Generating your own project runs locally so the public site never needs access to your subscription or files. No applications are sent.

[SonarQube Cloud](https://sonarcloud.io/dashboard?id=RedYellowBit_proof-of-work) analyzed main automatically. Omega fetched 18 initial findings and sent a Git executable lookup issue to Tirion. After review and fixes, Omega confirmed that issue was closed as fixed. The studio revision passed the gate with zero open issues. Cloud did not report test coverage.

## What changed

Tirion wrote the workflow, ranking, cache, queue, table editor and application package through Omega. Codex integrated and tested them. Two jobs can run together. Research and profile parsing start in parallel. Successful public pages are cached locally for 30 minutes. Scores reflect text matches and available evidence. They cannot verify a skill or predict a hiring decision. Larger jobs get an extra Reviewer case before Builder starts. The repository gate shown with a run covers main only.

I compared the same two synthetic briefs (site budgets and solar inspections) on this laptop against 48a5072. Both versions passed 10 additional QuickJS checks. The [dashboard](examples/energy.json) includes its five extra cases and actual handoffs.

| Two jobs | Elapsed | Tirion calls | Prompt characters | Approved |
| --- | ---: | ---: | ---: | ---: |
| Stable, serial | 73.6 s | 10 | 51,439 | 2 |
| First parallel attempt | 88.6 s | 16 | 60,965 | 1 |
| After fixing review | 52.9 s | 12 | 39,196 | 2 |

Reviewer kept changing its mind about empty site names. Tirion changed it to check the resolved contract. One run per version, including network waits. The company page was unavailable. No token counts were measured.

## Setup

Use Node 26 and Tirion CLI. Choose OpenAI and ChatGPT sign-in with the profile named `chatgpt`. The CLI uses your subscription allowance.

```sh
tirion auth login --setup
npm ci --ignore-scripts
npm test
npm run build
npm start
```

Visit http://127.0.0.1:4188, paste a job and choose **Build my proof**. Your skills, résumé text, GitHub profile link and company page are optional. Leave out sensitive details. Model requests include what you enter and any public page excerpt. Private runs stay under `runs/`. Use the app to try generated code instead of running it directly on your machine.

For batch jobs use `node worker.mjs runs/jobs.json` with an array of objects containing `description`, `profile` and optional `url`. Restart with `node worker.mjs`. **Save profile** downloads your skills and GitHub link as a private JSON file. Choose **Load profile** to reuse it. Résumé text is excluded. For more precise draft pitches, separate skills with commas. A malformed final response retries only Pitcher. Review every draft before sharing. The source ZIP includes test data, so review it before sharing. See [security checks](SECURITY.md).

## Overnight runs

I tried two more briefs, a support queue prioritizer and a bike availability warning tool. Both went through research, generation, review and repairs. I killed a separate worker during Architect. The [handoff log](runs/public/handoffs.jsonl) shows Scout restored from its checkpoint. Run `node --test --test-name-pattern="hard kill" test/core.test.mjs` for the repeatable offline version with fixture responses.

Omega ran the station tool on changing [Citi Bike data](https://citibikenyc.com/system-data). From 22:28:38 IST on Dec 22 to 04:44:09 on Dec 23, 361 tested batches produced 879,538 station predictions. Of those, 845,131 could be compared with later observations. There were 142,702 false warnings. I would tune that tradeoff before using the tool outside a demo. The window includes scheduled waits. Two other CI experiments stopped early after errors.

Run `node verify-run.mjs` to check the published timestamps, handoffs and totals offline. Tirion wrote the verifier and I used Codex to adapt it to the recorded schema. Three trailing completion messages are preserved and counted separately from the work. The log contains aggregates only. It does not contain station records, résumés or model transcripts.

[Read the follow-up](docs/follow-up.md) or run `node validation.mjs`. Tirion wrote the candidate rules, queue fixes and tests through Omega. Codex coordinated the run, adapted the code and checked the results. Halving the projected trend cut false warnings by 4,631 on historical validation but missed 238 more events. I kept the running field experiment unchanged.

For quality work, `node sonar.mjs propose` reads public findings, asks Tirion for a candidate edit if applicable and tests the current checkout. Set PROOF_PR to a PR number to inspect that change instead. Proposals and gate snapshots stay under runs/quality locally. Inspect the candidate before applying it. [PR 6](https://github.com/RedYellowBit/proof-of-work/pull/6) used that path for a profile parser performance warning. Recheck the actual gate after pushing.

[MIT license](LICENSE)
