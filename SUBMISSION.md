# Night Shift submission draft

[Live case studies](https://redyellowbit.github.io/proof-of-work/) · [Source](https://github.com/RedYellowBit/proof-of-work) · [Checks](https://github.com/RedYellowBit/proof-of-work/actions) · [SonarQube Cloud](https://sonarcloud.io/dashboard?id=RedYellowBit_proof-of-work)

**What did you build?** ProofOfWork turns a job description into a small working experiment and a pitch. My example for an AI engineering internship lets a reviewer change a classifier threshold and see exactly which risk flags get missed. The data is synthetic.

**How did you use the tools?** Omega runs five roles with durable handoffs. Tirion developed the evaluator, outline checker, report formatter, reference oracle and forecast module. QuickJS replays 12 evaluator cases and 8 outline cases. Codex also helped with research, code, testing and documentation. Omega read actual Sonar findings, sent one to Tirion and verified its resolution. Main passed the existing gate with zero open findings on the studio revision.

**What worked and what broke?** Tirion’s headless output worked after interactive profile setup. On a fresh install, direct login needed a provider profile first. With Omega, handling the message envelope took some trial and error. The crash test restored Scout and Architect and retried Builder.

**Overnight evidence.** Review runs/submission/evidence.jsonl and runs/submission/morning.md generated from the two streams described in PROGRESS.md. Report observation windows, changed inputs, predictions, resolved outcomes, errors and idle gaps separately. Do not add overlapping intervals or claim continuous work. Check timestamps and private material before attaching the log.

## Three-minute recording plan

- 0–25s. Show the listing and the experiment question.
- 25–55s. Record real Tirion development without account details. Show the Omega handoff timeline.
- 55–95s. Change the threshold from 0.50 to 0.95, replay, then open Verification.
- 95–125s. Show a worker interrupted and resumed. Label the fixture test if used.
- 125–155s. Show timestamped overnight observations, failed attempts and the gate if confirmed.
- 155–175s. Open The Morning Proof and download the standalone tool.

Before submitting, attach the verified SonarCloud link and gate, reviewed log and video. Complete the [organizer feedback and submission steps](https://www.wemakedevs.org/hackathons/nightshift). No automatic posting.

## Social drafts

**X** — I built ProofOfWork for the @WeMakeDevs Night Shift hackathon with Tirion from @SonarSource and Omega from @FutureAGI_. Try changing a classifier threshold and see which flags it misses. https://redyellowbit.github.io/proof-of-work/

**LinkedIn** — I once made a working pitch for a startup. For the @WeMakeDevs Night Shift hackathon I built a way to repeat that experiment. ProofOfWork uses Tirion from @Sonar and Omega from @Future AGI to turn a role into a tool a hiring team can try. My example explores missed risk flags with synthetic predictions. It passed 12 checks. https://redyellowbit.github.io/proof-of-work/

Tag Sonar, Future AGI and WeMakeDevs in both posts before publishing.
