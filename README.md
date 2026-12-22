# ProofOfWork

**Don't just send a résumé. Send proof.**

I once made a working hiring pitch for a startup instead of just sending my résumé. I liked having something concrete to talk about. I built ProofOfWork to make that approach easier to repeat for a different role.

[Try the public demo](https://redyellowbit.github.io/proof-of-work/) · [Submission notes](SUBMISSION.md)

![ProofOfWork overview with a verified Domyn assignment](docs/overview.png)

## Try this experiment

I used a [Domyn AI Engineering and Research internship listing](https://www.linkedin.com/jobs/view/ai-engineering-and-research-intern-at-domyn-4440447395) as a brief. The role involved evaluating models on financial data. [Domyn describes](https://www.domyn.com/) how important it is to trace decisions in regulated industries.

Open **Workspace → Prototype**. Set the threshold to 0.95 and run it. Watch what happens to recall. The evaluator uses synthetic predictions so you can explore missed flags without anyone’s financial records. It’s my independent example. I haven’t trained a model or worked with Domyn’s data.

![The interactive risk flag evaluator and its measured precision and recall](docs/evaluator.png)

## How it works

Paste a role, your skills and optionally a public company page. Scout gathers evidence. Architect narrows it down to one problem and writes acceptance cases. Builder writes a JavaScript function. Reviewer runs it in fresh QuickJS WebAssembly contexts and can ask for two rounds of fixes. Pitcher drafts a message and **The Morning Proof**, including what failed.

[Omega](https://github.com/future-agi/omega) coordinates the handoffs. SQLite stores checkpoints. If the worker dies, completed steps replay from disk. The interrupted call can run again. [Tirion](https://www.tirioncode.com/reference/automate/headless/) generated the prototypes, report formatter, reference oracle and rolling prediction baseline. I used OpenAI Codex for research, implementation, review and testing, and Tirion with a ChatGPT subscription for development and runtime responses.

The Domyn example passed six acceptance cases plus six independent checks. [CI](https://github.com/RedYellowBit/proof-of-work/actions) reruns them and kills a fixture worker to test recovery. The public site only ships [reviewed example data](examples/domyn.json). The full workflow runs locally. No applications are sent.

## Setup

Use Node 26 and Tirion CLI. Choose OpenAI and ChatGPT sign-in with the profile named `chatgpt`. The CLI uses your subscription allowance.

```sh
tirion auth login --setup
npm ci --ignore-scripts
npm test
npm run build
npm start
```

Visit http://127.0.0.1:4188 and choose **New assignment**. Keep sensitive details out of the brief. Model requests include the profile and page excerpt. Private runs stay under `runs/`. Preview generated code through the app. Don’t execute it directly on your machine.

For batch jobs use `node worker.mjs runs/jobs.json` with an array of objects containing `description`, `profile` and optional `url`. Restart with `node worker.mjs`. See [recovery notes](PROGRESS.md) and [security checks](SECURITY.md).

## What I’m still checking

The overnight studies record changing workflow data and evaluate prospective CI predictions. Observation time includes waiting. A six-hour window alone doesn’t prove continuous work.

SonarQube Cloud project analysis is pending. The local `node sonar.mjs propose` workflow needs a public main analysis. It reads real findings, asks Tirion for a candidate edit and runs tests against the checked-out code. Candidate edits require inspection before applying. A skipped scanner gives no gate evidence.

[MIT license](LICENSE)
