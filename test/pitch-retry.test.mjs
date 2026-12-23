import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open } from '../store.mjs';
import { fixture, job } from './fixture.mjs';

test('retries a malformed pitcher response without repeating earlier work', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pitch-test-'));
  const store = open(root);
  try {
    const id = store.enqueue(job);
    const counts = new Map();
    let beforePitch;
    let pitches = 0;
    await store.drain(async (role, prompt) => {
      counts.set(role, (counts.get(role) || 0) + 1);
      if (role === 'pitcher') {
        pitches++;
        if (pitches === 1) {
          beforePitch = new Map(counts);
          return null;
        }
        return { skill: 'JS', task: 'product prices' };
      }
      return fixture(role, prompt);
    });
    assert.equal(pitches, 2);
    for (const [role, count] of beforePitch) {
      if (role !== 'pitcher') assert.equal(counts.get(role), count, role);
    }
    const snapshot = store.snapshot(id);
    assert.equal(snapshot.status, 'verified');
    assert.deepEqual(snapshot.events.filter(e => e.role === 'pitcher' && /^attempt [0-9]+$/.test(e.event)).map(e => e.event), ['attempt 1', 'attempt 2']);
    assert.ok(snapshot.events.some(e => e.role === 'pitcher' && e.event === 'attempt failed'));
    assert.ok(snapshot.events.some(e => e.role === 'pitcher' && e.event === 'completed'));
  } finally {
    store.close();
    rmSync(root, { recursive: true, force: true });
  }
});
