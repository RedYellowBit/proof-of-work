# The Morning Proof | Follow-up, 23 December

[Original morning report](../runs/public/morning.md) · [Original log](../runs/public/mobility.jsonl) · [Review](https://github.com/RedYellowBit/proof-of-work/pull/1) · [Quality gate](https://sonarcloud.io/dashboard?id=RedYellowBit_proof-of-work)

## Where the warnings came from

From 22:28:38 to 04:44:09 IST, 361 tested batches covered 879,538 forecasts. The 6h 15m 32s window included scheduled feed waits. Recorded Scout, Architect and Reviewer stages totaled 931 seconds including network I/O. The two other studies that stopped early are excluded.

The [Citi Bike feed](https://citibikenyc.com/system-data) yielded 362 snapshots including setup, 882,380 station-time observations and 2,446 distinct stations. No consecutive snapshots were identical. 769,288 of 879,892 successive station readings had unchanged bike and dock counts. The feed timestamp was 3–65 seconds old on receipt. Individual station reporting timestamps were not retained, so unchanged stock cannot establish staleness.

The collector selected the latest previous snapshot 900–1,050 seconds earlier. Intervals between snapshots ranged from 40 to 121 seconds, usually 60. Actual evaluation horizons ranged from 900 to 983 seconds. Reusing a forecast across later snapshots produced 77,948 repeat comparisons among 845,131 joins. Only 767,183 distinct station forecasts had an outcome. I kept all joins for reproduction and counted only the first eligible comparison per forecast in the primary follow-up. Station windows overlap and are correlated.

Each comparison tests two events, empty and full. Only 8.16% of the original binary labels were positive. Across all joins the original tool produced 125,870 hits, 142,702 false warnings, 12,126 misses and 1,409,564 correct negatives. The often quoted 16.22% divides false alerts by all issued forecasts. False alerts per matched pair were 16.89%. Among issued alerts with outcomes 53.13% were wrong. The statistical false-positive rate was 9.19%. The model emits binary decisions, so probability calibration is unavailable.

The tool projects the last change forward and warns at one remaining bike or dock. One unit remained at the origin for 92,424 false warnings. Even when the bike count was unchanged over the lookback, one remaining bike triggered 50,401 false empty warnings. Some lookbacks are cold starts. Near-empty stock signals risk but does not guarantee that the last bike will leave. Dock projections also assume constant usable capacity.

## A smaller change survived validation

Omega Scout summarized stock and failure counts. Architect and Builder used authenticated Tirion. Reviewer ran the proposed functions in QuickJS. The first three rules lowered validation recall from 90.82% to 82.70%, 85.23% and 88.30%. All failed the two percentage point limit. After one repair, the chosen rule suppresses only empty alerts when at least four bikes remain and the extrapolation lands exactly at the one-bike threshold. It leaves full alerts unchanged. No evidence supports a 5% target at this recall floor.

The first 70% of snapshot times informed development. Validation used the later 30%, excluding pairs crossing the split. The reviewer required fewer false alarms, higher F1 and at most two points of recall loss. The rule was frozen at 07:12:32 IST before fresh collection. All historical results are development data. The field sample is the only new test. No post-test tuning.

| Sample | Pairs | False | Missed | Precision | Recall | F1 | FPR | FNR |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Overnight, all | 845,131 | 142,702 | 12,126 | 46.87% | 91.21% | 61.92% | 9.19% | 8.79% |
| Overnight, unique | 767,183 | 129,427 | 10,961 | 46.94% | 91.26% | 62.00% | 9.19% | 8.74% |
| Validation, baseline | 231,564 | 37,096 | 3,160 | 45.75% | 90.82% | 60.85% | 8.65% | 9.18% |
| Validation, candidate | 231,564 | 36,880 | 3,160 | 45.89% | 90.82% | 60.97% | 8.60% | 9.18% |
| Validation, half trend | 231,564 | 32,465 | 3,398 | 48.88% | 90.13% | 63.38% | 7.57% | 9.87% |

## Follow-up before travel

I asked Tirion through Omega to try damping the projected change for nonzero stock. Its half-trend rule removed 4,631 false alarms at a cost of 238 extra missed warnings on the same historical validation rows. A narrower buffer-only rule removed 4,070 at a cost of 231. These are exploratory results on reused validation data. The half-trend rule needs a new prospective sample. It was never substituted into the running trial.

Run `node validation.mjs` from the repository root with Node 26. The [grouped observations](station-counts.json) contain current bikes, current docks, earlier bikes, later outcome (0 for neither, 1 for empty, 2 for full) and multiplicity, in that order. There are no station identifiers. The counts reproduce the comparison, not the upstream time joins.

At 11:19:57 IST the separate field snapshot included 44 batches, 107,232 forecasts and 38,990 uniquely matched outcomes. On that partial sample the frozen rule reduced false positives from 4,756 to 4,754. Both missed 144. The sample includes an observation gap of over three hours across Windows standby. It cannot establish continuous execution or a reliable improvement.

## Reliability

The GIS validator and pantry shopping planner exposed contract problems with numeric bounds. One build exhausted retries. Another passed ordinary cases but failed review. After Tirion clarified JavaScript numeric limits, both fresh runs passed review and 61 GIS plus 101 pantry checks in independent QuickJS contexts. A blocked job no longer prevents the next assignment from running unless the failure affects shared access. One acceptance case stays hidden from the initial build.

SonarCloud flagged key sorting in the [review](https://github.com/RedYellowBit/proof-of-work/pull/1). Omega retrieved the finding. Tirion proposed a comparator, Codex reviewed the tie handling, and the Unicode regression test and quality gate passed. The original supervisor stopped when Windows returned no exit code. A replacement used the saved decision before field collection started. After standby one cycle failed and the same worker resumed. A separate recovery drill restored a copy of the 44-batch snapshot, regenerated the report and verified both cohorts.
