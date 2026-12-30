import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRecord, reduceEvents, effectiveStatus, demoEvents } from './model.mjs';
test('validates input and strips unexpected fields', () => {
  const r = validateRecord({
    ...demoEvents[0].record,
    actor: 'fake'
  });
  assert.equal(r.actor, undefined);
  assert.throws(() => validateRecord({
    ...r,
    phone: 'a'
  }));
  assert.throws(() => validateRecord({
    ...r,
    status: 'Suspensão',
    until: '2020-01-01'
  }));
});
test('event log retains original record after revocation', () => {
  const r = demoEvents[0].record;
  const result = reduceEvents([demoEvents[0], {
    type: 'revoke',
    id: r.id,
    actor: 'admin',
    reason: 'Revisão',
    at: 'now'
  }]);
  assert.equal(result[0].status, 'Revogada');
  assert.equal(result[0].revokedBy, 'admin');
  assert.equal(r.status, 'Advertência');
});
test('expired suspensions close automatically', () => assert.equal(effectiveStatus({
  status: 'Suspensão',
  until: '2026-01-01'
}, '2026-02-01'), 'Encerrada'));
