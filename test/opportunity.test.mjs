import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { profileItems, priority, assess } from '../opportunity.mjs';

const job = { description: 'Required: build Python reports and automate SQL analysis.', profile: 'Skills: Python, JavaScript\nProjects: Sales dashboard' };
const scout = {
  requirements: ['build Python reports', 'invented requirement'],
  skills: ['Python', 'SQL', 'Rust'],
  ideas: [
    { title: 'Report builder', kind: 'automation', requirement: 'build Python reports', benefit: 'Reduce reporting time', skills: ['Python'] },
    { title: 'SQL report', kind: 'dashboard', requirement: 'build Python reports', benefit: 'Show results', skills: ['SQL'] },
    { title: 'Invented', kind: 'utility', requirement: 'invented requirement', benefit: 'Improve results' },
    { title: 'Unsupported skill', kind: 'analysis', requirement: 'build Python reports', benefit: 'Compare results', skills: ['Rust'] }
  ]
};

test('profile accepts explicit lists, not prose, credentials or URLs', () => {
  assert.deepEqual(profileItems('Skills: ' + ' '.repeat(9000) + '\n- JavaScript'), ['JavaScript']);
  assert.deepEqual(profileItems('I know Go.\nSkills: Python, SQL; https://example.com\nProjects:\n- Sales dashboard\nEducation: Degree'), ['Python', 'SQL', 'Sales dashboard']);
});

test('priority is deterministic and rewards matches and actionable language', () => {
  assert.equal(priority(job), 30);
  assert.equal(priority(job), priority(job));
  assert.equal(priority({ description: 'Required: build Python reports', profile: 'Skills: SQL' }), 0);
  assert.equal(priority({}), 0);
});

test('assessment rejects invented evidence and ranks supported ideas first', () => {
  const result = assess(job, profileItems(job.profile), { status: 'Retrieved', excerpt: 'We build tools.' }, { ...scout, quotes: ['We build tools.'] });
  assert.deepEqual(result.requirements, ['build Python reports']);
  assert.deepEqual(result.matched, ['Python']);
  assert.deepEqual(result.gaps, ['SQL']);
  assert.deepEqual(result.ideas.map(idea => idea.title), ['Report builder', 'SQL report']);
  assert.ok(result.ideas[0].score > result.ideas[1].score);
  assert.equal(result.selected.title, 'Report builder');
  assert.equal(result.confidence, 100);
});

test('legacy scout and unverified quotes are handled safely', () => {
  const result = assess(job, [], { status: 'Unavailable', excerpt: 'We build tools.' }, { brief: 'Legacy', quotes: ['We build tools.'] });
  assert.deepEqual(result.ideas, []);
  assert.equal(result.selected, null);
  assert.equal(result.confidence, 25);
});
