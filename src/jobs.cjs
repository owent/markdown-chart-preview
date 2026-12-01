class ResultCache {
  constructor(maxEntries = 128, maxBytes = 64 * 1024 * 1024) {
    Object.assign(this, { maxEntries, maxBytes, bytes: 0, entries: new Map() });
  }

  get(key) {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.result;
  }

  delete(key) {
    const entry = this.entries.get(key);
    if (entry) this.bytes -= entry.size;
    this.entries.delete(key);
  }

  set(key, result) {
    this.delete(key);
    const size = Buffer.byteLength(key) + Buffer.byteLength(result.svg ?? result.source ?? result.error ?? '') + (result.sourceHash?.length ?? 0);
    if (size > this.maxBytes) return;
    this.entries.set(key, { result, size });
    this.bytes += size;
    while (this.entries.size > this.maxEntries || this.bytes > this.maxBytes) this.delete(this.entries.keys().next().value);
  }
}

const deferredResult = { error: 'Preview work was deferred. Run “Markdown Chart Preview: Retry Sources” to retry.' };
const needsCompiler = ({ mode }) => mode === 'd2' || mode === 'plantuml';

class Jobs {
  constructor({ run, refresh, watch, log = () => {}, maxActive = 2, maxPending = 32, maxDocuments = 32, debounce = 250, refreshDelay = 120, cache = new ResultCache() }) {
    Object.assign(this, { run, refresh, watch, log, maxActive, maxPending, maxDocuments, debounce, refreshDelay, cache });
    this.documents = new Map();
    this.pending = new Map();
    this.active = new Map();
    this.watchers = new Map();
    this.dirty = new Set();
    this.force = new Set();
    this.peakPending = 0;
    this.peakActive = 0;
    this.peakCacheBytes = 0;
  }

  begin(document, version) {
    return { document, version, wanted: new Map(), waiting: new Set(), shownPending: new Set(), deferred: new Set(), settled: new Set() };
  }

  request(batch, input) {
    const { key } = input;
    const previous = this.documents.get(batch.document);
    const sameVersion = previous?.version === batch.version;
    if (batch.wanted.size >= 128 && !batch.wanted.has(key)) return { error: 'This preview supports at most 128 distinct sources per document.' };
    batch.wanted.set(key, input);
    const cached = !this.dirty.has(key) && this.cache.get(key);
    if (cached) {
      batch.settled.add(key);
      return cached;
    }
    if (sameVersion && (previous.settled.has(key) || previous.deferred.has(key))) {
      batch.deferred.add(key);
      return deferredResult;
    }
    batch.waiting.add(key);
    batch.shownPending.add(key);
    return {};
  }

  end(batch) {
    if (this.closed) return;
    if (batch.wanted.size) {
      this.documents.delete(batch.document);
      this.documents.set(batch.document, batch);
      while (this.documents.size > this.maxDocuments) this.documents.delete(this.documents.keys().next().value);
    } else this.documents.delete(batch.document);
    this.reconcile();
    for (const key of batch.waiting) this.enqueue(batch, key);
    this.armRefresh();
    this.pump();
  }

  enqueue(batch, key) {
    const active = this.active.get(key);
    if ((active && !active.controller.signal.aborted) || this.pending.has(key)) return;
    if (this.pending.size >= this.maxPending) {
      this.defer(batch, key);
      return;
    }
    this.pending.set(key, { ...batch.wanted.get(key), owner: batch.document });
    this.peakPending = Math.max(this.peakPending, this.pending.size);
  }

  defer(batch, key) {
    batch.waiting.delete(key);
    batch.deferred.add(key);
    batch.stale = true;
  }

  setLimits({ maxActive, maxPending }) {
    Object.assign(this, { maxActive, maxPending });
    for (const key of [...this.pending.keys()].slice(maxPending)) {
      this.pending.delete(key);
      for (const batch of this.documents.values()) if (batch.waiting.has(key)) this.defer(batch, key);
    }
    this.pump();
  }

  reconcile() {
    const wanted = new Map();
    const needed = new Set();
    for (const batch of this.documents.values()) {
      for (const [key, input] of batch.wanted) wanted.set(key, input);
      if (!batch.suspended) for (const key of batch.waiting) needed.add(key);
    }
    for (const key of this.pending.keys()) if (!needed.has(key)) this.pending.delete(key);
    for (const [key, active] of this.active) if (!needed.has(key)) active.controller.abort();
    for (const [key, watcher] of this.watchers) {
      if (!wanted.has(key)) {
        clearTimeout(watcher.timer);
        watcher.dispose();
        this.watchers.delete(key);
        this.dirty.delete(key);
        this.force.delete(key);
        // Revalidate the dependency if a later preview opens after a gap in watching.
        this.cache.delete(key);
      }
    }
    for (const [key, input] of wanted) {
      if (this.watchers.has(key)) continue;
      this.watchers.set(key, { dispose: this.watch(input, () => this.invalidate(key)) });
    }
  }

  suspend(document) {
    const batch = this.documents.get(document);
    if (batch && !batch.suspended) {
      batch.suspended = true;
      this.reconcile();
    }
  }

  forget(document) {
    this.documents.delete(document);
    this.reconcile();
  }

  clear() {
    this.documents.clear();
    this.reconcile();
  }

  invalidate(key) {
    const watcher = this.watchers.get(key);
    if (!watcher) return;
    clearTimeout(watcher.timer);
    watcher.timer = setTimeout(() => this.rebuild(key), this.debounce);
    watcher.timer.unref?.();
  }

  rebuild(key) {
    this.dirty.add(key);
    this.pending.delete(key);
    this.active.get(key)?.controller.abort();
    for (const batch of this.documents.values()) {
      if (!batch.wanted.has(key)) continue;
      batch.settled.delete(key);
      batch.deferred.delete(key);
      if (batch.suspended) continue;
      batch.waiting.add(key);
      this.enqueue(batch, key);
    }
    this.pump();
  }

  retry() {
    const retryable = new Set();
    for (const batch of this.documents.values()) {
      for (const key of batch.wanted.keys()) {
        if (batch.deferred.has(key) || this.cache.get(key)?.error) retryable.add(key);
      }
    }
    for (const key of retryable) {
      this.force.add(key);
      this.rebuild(key);
    }
  }

  pump() {
    if (this.closed) return;
    while (this.active.size < this.maxActive && this.pending.size) {
      const compilerBusy = [...this.active.values()].some((item) => item.compiles);
      const available = [...this.pending.values()].filter((job) => !this.active.has(job.key) && (!compilerBusy || !needsCompiler(job)));
      if (!available.length) break;
      const owners = [...new Set(available.map((job) => job.owner))].sort();
      const owner = owners.find((item) => this.lastOwner === undefined || item > this.lastOwner) ?? owners[0];
      this.start(available.find((job) => job.owner === owner));
    }
    this.armRefresh();
  }

  start(next) {
    const { key } = next;
    this.lastOwner = next.owner;
    const controller = new AbortController();
    const previous = this.cache.get(key);
    const retry = this.force.delete(key);
    this.pending.delete(key);
    this.active.set(key, { controller, compiles: needsCompiler(next) });
    this.peakActive = Math.max(this.peakActive, this.active.size);
    void (async () => {
      let result;
      try { result = await this.run(next, controller.signal, retry ? undefined : previous); }
      catch (error) { result = { error: String(error.message ?? error).slice(0, 2000) }; }
      if (!controller.signal.aborted) {
        this.dirty.delete(key);
        this.cache.set(key, result);
        this.peakCacheBytes = Math.max(this.peakCacheBytes, this.cache.bytes);
        const changed = result !== previous && !(previous?.error && result.error === previous.error);
        for (const batch of this.documents.values()) {
          if (!batch.waiting.delete(key)) continue;
          batch.settled.add(key);
          if (changed || batch.shownPending.has(key)) batch.stale = true;
          batch.shownPending.delete(key);
        }
      }
      this.active.delete(key);
      this.pump();
    })();
  }

  armRefresh() {
    if (this.refreshTimer || this.active.size || this.pending.size || this.closed) return;
    if (![...this.documents.values()].some((batch) => this.needsRefresh(batch))) return;
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = undefined;
      if (this.active.size || this.pending.size || this.closed) return;
      const ready = [...this.documents.values()].filter((batch) => this.needsRefresh(batch));
      if (!ready.length) return;
      for (const batch of ready) {
        batch.waiting.clear();
        batch.stale = false;
      }
      this.log(`Preview batch refresh (${ready.length} document(s))`);
      Promise.resolve().then(() => this.refresh()).catch((error) => this.log(`Preview refresh failed: ${error.message}`));
    }, this.refreshDelay);
    this.refreshTimer.unref?.();
  }

  needsRefresh(batch) {
    return !batch.suspended && batch.stale;
  }

  diagnostics() {
    return {
      active: this.active.size, peakActive: this.peakActive, maxActive: this.maxActive,
      pending: this.pending.size, peakPending: this.peakPending, maxPending: this.maxPending,
      trackedSources: this.watchers.size, cacheEntries: this.cache.entries.size,
      cacheBytes: this.cache.bytes, peakCacheBytes: this.peakCacheBytes,
    };
  }

  dispose() {
    this.closed = true;
    clearTimeout(this.refreshTimer);
    this.clear();
  }
}

module.exports = { Jobs, ResultCache };
