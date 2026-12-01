const { join } = require('node:path');
const { Worker } = require('node:worker_threads');

class Compiler {
  constructor({ idle = 30_000, timeout = 10_000, create = () => new Worker(join(__dirname, 'd2-worker.mjs')) } = {}) {
    Object.assign(this, { idle, timeout, create });
  }

  async run(source, signal) {
    signal.throwIfAborted();
    clearTimeout(this.idleTimer);
    if (!this.worker) {
      const created = this.worker = this.create();
      // Keep an error listener even between jobs, when there is no caller to reject.
      created.on('error', () => {});
      created.once('exit', () => { if (this.worker === created) this.worker = undefined; });
    }
    const worker = this.worker;
    try {
      return await new Promise((resolve, reject) => {
        const finish = (error, value) => {
          clearTimeout(timer);
          signal.removeEventListener('abort', abort);
          worker.off('message', message).off('error', finish).off('exit', exit);
          if (error) reject(error);
          else resolve(value);
        };
        const abort = () => finish(signal.reason);
        const message = (value) => finish(null, value);
        const exit = () => finish(Error('Worker stopped before returning a result.'));
        const timer = setTimeout(() => finish(Error(`Compilation exceeded ${this.timeout / 1000} s.`)), this.timeout);
        signal.addEventListener('abort', abort, { once: true });
        worker.once('message', message).once('error', finish).once('exit', exit);
        try { worker.postMessage(source); }
        catch (error) { finish(error); }
      });
    } catch (error) {
      await this.dispose();
      throw error;
    } finally {
      if (this.worker === worker) {
        this.idleTimer = setTimeout(() => void this.dispose(), this.idle);
        this.idleTimer.unref?.();
      }
    }
  }

  async dispose() {
    clearTimeout(this.idleTimer);
    const worker = this.worker;
    this.worker = undefined;
    await worker?.terminate();
  }
}

module.exports = { Compiler };
