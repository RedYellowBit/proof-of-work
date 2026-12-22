# ProofOfWork

**Don't just send a résumé. Send proof.**

I once built a working hiring pitch for a startup instead of just sending my résumé. I liked having something I could show. I wanted to automate the parts I’d have to repeat for every role, like reading up on the company, choosing a small problem and checking whether the demo actually works.

[Try the public demo](https://redyellowbit.github.io/proof-of-work/) · [Submission notes](SUBMISSION.md)

![The studio starts with a job description](docs/overview.png)

## Try this experiment

I used a [Domyn AI Engineering and Research internship listing](https://www.linkedin.com/jobs/view/ai-engineering-and-research-intern-at-domyn-4440447395) as a brief. The role involved evaluating models on financial data. [Domyn describes](https://www.domyn.com/) how important it is to trace decisions in regulated industries.

Choose **AI research intern**. Set the threshold to 0.95 and run it. Watch what happens to recall. The evaluator uses synthetic predictions so you can explore missed flags without anyone’s financial records. It’s my independent example. I haven’t trained a model or worked with Domyn’s data.

![The interactive risk flag evaluator and its measured precision and recall](docs/evaluator.png)

For something completely different, choose **Accessibility intern**. It checks an article outline for missing titles and skipped heading levels. I used a fictional student publishing role for this one.

[Phone screenshot](docs/mobile.png) · [The Morning Proof](docs/report.png) · [Design notes and licenses](DESIGN.md)

## How it works

Paste a role, your skills and optionally a public company page. Scout gathers evidence. Architect narrows it down to one problem and writes acceptance cases. Builder writes a JavaScript function. Reviewer runs it in fresh QuickJS WebAssembly contexts and can ask for two rounds of fixes. Pitcher drafts a message and **The Morning Proof**, including what failed.

[Omega](https://github.com/future-agi/omega) coordinates the handoffs. SQLite stores checkpoints. If the worker dies, completed steps replay from disk. The interrupted call can run again. [Tirion](https://www.tirioncode.com/reference/automate/headless/) generated the prototypes, report formatter, reference oracle and rolling prediction baseline. I used OpenAI Codex for research, implementation, review and testing, and Tirion with a ChatGPT subscription for development and runtime responses.

The two tools passed 12 and 8 checks respectively. [CI](https://github.com/RedYellowBit/proof-of-work/actions) replays both tools and kills a fixture worker to test recovery. The public site ships [reviewed examples](examples). It can save a new brief to your device. Generating your own project runs locally so the public site never needs access to your subscription or files. No applications are sent.

[SonarQube Cloud](https://sonarcloud.io/dashboard?id=RedYellowBit_proof-of-work) analyzed main automatically. Omega fetched 18 initial findings and sent a Git executable lookup issue to Tirion. After review and fixes, Omega confirmed that issue was closed as fixed. The studio revision passed the gate with zero open issues. Cloud did not report test coverage.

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

For batch jobs use `node worker.mjs runs/jobs.json` with an array of objects containing `description`, `profile` and optional `url`. Restart with `node worker.mjs`. See [recovery notes](PROGRESS.md) and [security checks](SECURITY.md).

## Overnight runs

The overnight studies record changing workflow data and evaluate prospective CI predictions. Observation time includes waiting. A six-hour window alone doesn’t prove continuous work.

Run `node experiment.mjs` to score pending public CI runs and compare the evaluator with an independent calculation when outcomes arrive. Stop and restart with the same command. The original snapshot study is separate. See [recovery notes](PROGRESS.md) for the local evidence exporter.

For quality work, `node sonar.mjs propose` reads public findings, asks Tirion for a candidate edit if applicable and tests the current checkout. Inspect the candidate before applying it. Recheck the actual gate after pushing.

[MIT license](LICENSE)
