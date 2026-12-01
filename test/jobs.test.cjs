const assert = require('node:assert/strict');
const test = require('node:test');
const { setTimeout: pause } = require('node:timers/promises');
const { Jobs, ResultCache } = require('../src/jobs.cjs');
const { Compiler } = require('../src/compiler.cjs');
const { EventEmitter } = require('node:events');

function harness(t, options = {}) {
  let refreshes = 0;
  let disposed = 0;
  const work = [];
  const watchers = new Map();
  const jobs = new Jobs({
    refreshDelay: 5,
    debounce: 5,
    watch({ key }, notify) {
      watchers.set(key, notify);
      return () => { disposed++; watchers.delete(key); };
    },
    run: ({ key }, signal) => new Promise((resolve, reject) => {
      work.push({ key, signal, resolve });
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }),
    refresh: () => { refreshes++; },
    ...options,
  });
  t.after(() => jobs.dispose());
  function render(document, version, ...keys) {
    const batch = jobs.begin(document, version);
    const results = keys.map((key) => jobs.request(batch, { key }));
    jobs.end(batch);
    return results;
  }
  return { jobs, work, watchers, render, refreshes: () => refreshes, disposed: () => disposed };
}

test('deduplicates across previews and publishes one refresh for the batch', async (t) => {
  const h = harness(t);
  assert.deepEqual(h.render('one', 1, 'a', 'a', 'b'), [{}, {}, {}]);
  h.render('two', 1, 'a');
  assert.equal(h.work.length, 1);
  h.work[0].resolve({ svg: 'A' });
  await pause(20);
  assert.deepEqual(h.work.map(({ key }) => key), ['a', 'b']);
  assert.equal(h.refreshes(), 0);
  h.work[1].resolve({ error: 'D2: malformed' });
  await pause(20);
  assert.equal(h.refreshes(), 1);
  assert.deepEqual(h.render('one', 1, 'a', 'b'), [{ svg: 'A' }, { error: 'D2: malformed' }]);
  await pause(20);
  assert.equal(h.refreshes(), 1);
});

test('cancels obsolete work and coalesces dependency changes', async (t) => {
  const h = harness(t);
  h.render('one', 1, 'old');
  h.jobs.suspend('one');
  assert.ok(h.work[0].signal.aborted);
  h.render('one', 2, 'current');
  await pause(20);
  assert.deepEqual(h.work.map(({ key }) => key), ['old', 'current']);
  h.watchers.get('current')();
  h.watchers.get('current')();
  await pause(20);
  assert.ok(h.work[1].signal.aborted);
  h.work[2].resolve({ svg: 'new' });
  await pause(20);
  assert.deepEqual(h.render('one', 2, 'current'), [{ svg: 'new' }]);
  assert.equal(h.refreshes(), 1);
  h.jobs.clear();
  assert.equal(h.disposed(), 2);
  assert.deepEqual(h.render('one', 2, 'current'), [{}]);
});

test('queue and LRU limits defer without repeated work and allow retry', async (t) => {
  const cache = new ResultCache(1, 10);
  const h = harness(t, { cache, maxPending: 2 });
  h.render('one', 1, 'a', 'b', 'c');
  assert.ok(h.jobs.pending.size <= 2);
  h.work[0].resolve({ svg: 'visibleA' });
  await pause(10);
  h.work[1].resolve({ svg: 'visibleB' });
  await pause(20);
  assert.equal(cache.bytes, 9);
  const results = h.render('one', 1, 'a', 'b', 'c');
  assert.match(results[0].error, /deferred/);
  assert.deepEqual(results[1], { svg: 'visibleB' });
  assert.match(results[2].error, /deferred/);
  assert.equal(h.work.length, 2);
  h.jobs.retry();
  assert.equal(h.work.length, 3);
});

test('late duplicate file events do not republish an unchanged result', async (t) => {
  const h = harness(t);
  const result = { svg: 'A', sourceHash: 'a' };
  h.render('one', 1, 'a');
  h.work[0].resolve(result);
  await pause(20);
  assert.deepEqual(h.render('one', 1, 'a'), [result]);
  h.watchers.get('a')();
  await pause(20);
  h.work[1].resolve(result);
  await pause(20);
  assert.equal(h.refreshes(), 1);
  assert.deepEqual(h.render('one', 1, 'a'), [result]);
});

test('alternates among three document owners while retaining each document’s queue order', async (t) => {
  const h = harness(t);
  h.render('a', 1, 'a1', 'a2', 'a3');
  h.render('b', 1, 'b1', 'b2');
  h.render('c', 1, 'c1', 'c2');
  const order = ['a1', 'b1', 'c1', 'a2', 'b2', 'c2', 'a3'];
  for (const [index, key] of order.entries()) {
    assert.equal(h.work[index].key, key);
    h.work[index].resolve({ svg: key });
    await Promise.resolve();
  }
});

test('worker timeout terminates a hanging worker before accepting the next job', async () => {
  let workers = 0;
  let terminated = 0;
  const compiler = new Compiler({ timeout: 15, create() {
    const id = ++workers;
    return Object.assign(new EventEmitter(), {
      postMessage() { if (id > 1) queueMicrotask(() => this.emit('message', { svg: 'ok' })); },
      async terminate() { terminated++; this.emit('exit'); },
    });
  } });
  try {
    const signal = new AbortController().signal;
    await assert.rejects(compiler.run('hang', signal), /exceeded/);
    assert.equal(terminated, 1);
    assert.deepEqual(await compiler.run('next', signal), { svg: 'ok' });
  } finally { await compiler.dispose(); }
});
