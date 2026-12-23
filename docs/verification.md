# Verification notes · 23 December 2026

The [original morning report](../runs/public/morning.md), [field log](../runs/public/mobility.jsonl) and [handoffs](../runs/public/handoffs.jsonl) are the overnight evidence. This page covers later development. Times below are UTC, taken from local checkpoints. They are self-reported records, not third-party attestations. Prompts, credentials and private assignments stay local.

## What the tools did

| Time | Recorded action | Evidence |
| --- | --- | --- |
| 01:53:46 | Omega Scout read a failing SonarCloud analysis of PR 1. JavaScript rule S2871 flagged key ordering. | [Quality workflow](../sonar.mjs) · [PR](https://github.com/RedYellowBit/proof-of-work/pull/1) |
| 01:53:55 | Builder received Tirion’s comparator proposal. Codex reviewed and adapted tie handling. | [Applied fix and Unicode regression](https://github.com/RedYellowBit/proof-of-work/commit/fb888754b504960cca4564ad7a79e2f35a0bd621) |
| 05:59:40–06:00:01 | Omega Builder used headless Tirion to write a holdout filter and five tests. | [Builder input](../crew.mjs) · [Tirion tests](../test/hidden-input.test.mjs) |
| 06:00:31–06:00:40 | Tirion supplied two more conservative forecast rules for historical evaluation. | [Grouped validation data](station-counts.json) |
| 06:01:17 | Omega Reviewer completed local tests and build. The inspected main snapshot at e5f3fec passed with no open issues. | [SonarCloud](https://sonarcloud.io/dashboard?id=RedYellowBit_proof-of-work) |

Previously a reordered duplicate could reveal the expected answer to Builder. An unrelated failure could reveal it again on repair. Builder now receives no matching case or measured result until that input fails. Older failed checkpoints without individual test results retain the original repair path. This protects structured test fields. An agent could still mention an example in prose. The [workflow regression](../test/builder-flow.test.mjs) exercises the real Omega graph with deterministic fixture responses.

For live generation, follow the [setup](../README.md#setup). To check recovery without a model, run `node --test --test-name-pattern="hard kill" test/core.test.mjs`. The fixture kills a child process during Builder. The earlier live [recovery log](../runs/public/handoffs.jsonl) records a separate interruption during Architect. Neither is a video.

## Why the experimental forecast missed warnings

Of 238 extra misses from the [half-trend experiment](follow-up.md), 213 occurred with two bikes or docks remaining. On the same 231,564 historical pairs, both new rules preserve the original alerts below three units. The second applies damping only at the one-unit projected boundary.

| Historical rule | False alarms | Misses | Recall | F1 |
| --- | ---: | ---: | ---: | ---: |
| Original | 37,096 | 3,160 | 90.82% | 60.85% |
| Half trend | 32,465 | 3,398 | 90.13% | 63.38% |
| Damping from three units | 35,412 | 3,185 | 90.75% | 61.82% |
| Boundary only from three units | 35,973 | 3,178 | 90.77% | 61.49% |

Run `node --test test/recall.test.mjs` to replay the [two candidate rules](../test/recall.test.mjs). The inputs and outcomes are reused validation data. The extra rules passed a 0.2 percentage point recall-loss limit here. They were checked in QuickJS against an independent formula and have not been evaluated prospectively. No change was made to the frozen field rule. The six-hour evidence concerns a scheduled observation workflow. The number of predictions is not a count of AI calls.

## Hiring pitch and podcast follow-up

This later check is separate from the overnight [report](../runs/public/morning.md). The overnight queue completed two tools, including the station tool after two repairs and a checkpoint restore. Two CI studies stopped after repeated errors. The longest observation window contained scheduled feed waits. The public log supports elapsed time, not six hours of continuous model activity.

**What changed.** Previously the last agent could supply a polished pitch with an invented skill or a passing claim about a rejected prototype. Tirion wrote the initial and revised evidence filters. Codex adapted the checks to the actual boolean test result and reviewed the output. Pitcher now picks a short task and a profile item. The app checks them against the supplied text and calculates the test claim from the review and individual results. Missing evidence produces a cautious draft. This trades some writing variety for traceability. Exact text matches cannot prove that a profile is truthful or that a phrase is relevant. Check the editable draft yourself.

**Independent assignment.** On December 23, from 06:11:58 to 06:12:32 UTC, five Omega stages called Tirion for a fictional podcast production internship. Scout retrieved a [W3C reference](https://www.w3.org/TR/media-frags/) and checked a quote. The job supplied the requirements. The W3C is not the employer. Architect specified a chapter checker. Builder received two of three planned examples. Reviewer ran all three successfully. Pitcher used Python from the profile and did not claim Rust, an optional job skill.

**What worked.** The tool counts uncovered seconds and seconds covered by at least two chapters. A triple overlap counts only once. Producers can spot timing problems before export, but the tool cannot identify their locations or inspect actual audio. An independent per-second calculation matched all 89 extra timelines on two runs. Six invalid inputs were rejected. These checks use the [sanitized generated function](../examples/podcast.json) in QuickJS. Run `node --test test/podcast.test.mjs test/pitch.test.mjs` to [replay the benchmark](../test/podcast.test.mjs) and [check the pitch safeguards](../test/pitch.test.mjs).

**Development accounting.** Through this benchmark, the local Omega Builder recorded 13 development responses for the product and experiments. Twelve contained candidate code, prompts for agent roles or tests. One returned no usable edit. Separately, the quality workflow recorded three Tirion repair proposals through PR 1. Three test files match Tirion output after trimming whitespace and normalizing line endings ([holdout](../test/hidden-input.test.mjs), [contracts](../test/contract.test.mjs), [comparison](../test/comparison.test.mjs)). These counts exclude forecasts. They measure recorded responses, not code ownership or a percentage of work. Codex also implemented substantial parts of the platform.
