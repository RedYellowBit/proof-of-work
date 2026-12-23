import { agent, agentStep, defineWorkflow, createOmega } from '@future-agi/omega-core';
import { research } from './research.mjs';
import { profileItems } from './opportunity.mjs';

export async function adaptive(job, store, ask, step) {
  async function workflow(role, input, work) {
    const worker = agent({ name: role === 'challenge' ? 'reviewer' : role, instructions: role, model: 'dispatch' });
    const graph = defineWorkflow({ name: `adaptive-${role}`, steps: [agentStep('stage', worker)] });
    let failure;
    let calls = 0;
    const provider = {
      id: 'dispatch',
      supports: ['text'],
      async generate() {
        calls++;
        try {
          return { content: JSON.stringify(await work(input)) };
        } catch (error) {
          failure = error;
          throw error;
        }
      }
    };
    const app = createOmega({ providers: [provider], agents: [worker] });
    let result;
    try {
      result = await app.runWorkflow(graph, JSON.stringify(input));
    } catch (error) {
      throw failure ?? error;
    }
    if (failure) throw failure;
    if (result.status !== 'succeeded' || calls !== 1) throw Error(`Omega workflow failed: ${role}`);
    return JSON.parse(result.output);
  }

  const prepared = store.hasScout ? [{value:null},{value:[]}] : await Promise.allSettled([
    workflow('research', job, () => typeof store.prepare === 'function' ? store.prepare(job.url) : research(job.url)),
    workflow('profile', job, () => typeof store.profile === 'function' ? store.profile(job.profile) : profileItems(job.profile))
  ]);
  const errors = prepared.filter(result => result.status === 'rejected').map(result => result.reason);
  if (errors.length) {
    const urgent = errors.find(error => /quota|cancel|abort/i.test(`${error?.name ?? ''} ${error?.message ?? ''}`));
    throw urgent ?? errors[0];
  }

  let state = { job, source: prepared[0].value, items: prepared[1].value };
  const history = [];
  const note = async (role, event) => {
    if (typeof store.note === 'function') await store.note(role, event);
  };
  async function stage(n, role) {
    state = await workflow(role, state, current =>
      store.once(n, role, () => step(role, structuredClone(current), ask), current)
    );
  }
  function measure(candidate) {
    const results = Array.isArray(candidate.tests?.results) ? candidate.tests.results : [];
    const passed = results.filter(result => result.passed === true).length;
    const errors = results.filter(result => result.passed !== true).length;
    return { approved: candidate.review?.approved === true, passed, errors };
  }
  function better(a, b) {
    return Number(a.approved) > Number(b.approved) ||
      (a.approved === b.approved && (a.passed > b.passed ||
        (a.passed === b.passed && a.errors < b.errors)));
  }
  function record(candidate, reason) {
    const score = measure(candidate);
    history.push({ passed: score.passed, errors: score.errors, approved: score.approved, repairReason: reason });
    return score;
  }

  await stage(0, 'scout');
  if (state.opportunity?.needsClarification) {
    state.question = 'Architect needs a verbatim requirement and two feasible ideas tied to the exact brief. If vague, identify what needs confirmation before prototyping.'
    await note('adaptive', 'Architect requested better evidence from Scout.')
    await stage(-1, 'scout')
    delete state.question
  }
  if(state.opportunity?.selected) await note('adaptive',state.opportunity.complexity+' '+state.opportunity.selected.kind)
  await stage(1, 'architect');
  if (state.opportunity?.complexity === 'extended' && state.plan.cases.length < 12) {
    await stage(-2, 'challenge')
  }
  await stage(2, 'builder');
  await stage(3, 'reviewer');
  let best = structuredClone(state);
  let bestScore = record(state, null);

  for (const n of [4, 6]) {
    if (state.review?.approved) break;
    const reason = typeof state.review?.findings === 'string' ? state.review.findings : 'Review rejected the candidate.';
    await note('adaptive', 'Reviewer requested a targeted repair.');
    await stage(n, 'builder');
    await stage(n + 1, 'reviewer');
    const score = record(state, reason);
    if (better(score, bestScore)) {
      best = structuredClone(state);
      bestScore = score;
    }
  }

  if (better(bestScore, measure(state))) {
    state = best;
    await note('adaptive', 'Selected the strongest reviewed candidate.');
  }
  state.iterations = history;
  if(store.quality){
    state.quality = await workflow('quality', {}, store.quality)
    await note('quality','Repository main gate '+state.quality.status)
  }
  await stage(8, 'pitcher');
  state.iterations = history;
  return state;
}
