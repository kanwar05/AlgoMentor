export class ExecutionQueue {
  constructor({
    concurrency = Number(process.env.EXECUTION_CONCURRENCY) || 2,
    maxPending = Number(process.env.EXECUTION_QUEUE_LIMIT) || 50
  } = {}) {
    this.concurrency = concurrency;
    this.maxPending = maxPending;
    this.active = 0;
    this.pending = [];
  }

  add(task) {
    if (this.pending.length >= this.maxPending)
      return Promise.reject(Object.assign(new Error("Execution queue is full"), { status: 503 }));
    return new Promise((resolve, reject) => {
      this.pending.push({ task, resolve, reject });
      this.drain();
    });
  }

  drain() {
    while (this.active < this.concurrency && this.pending.length) {
      const item = this.pending.shift();
      this.active += 1;
      Promise.resolve()
        .then(item.task)
        .then(item.resolve, item.reject)
        .finally(() => {
          this.active -= 1;
          this.drain();
        });
    }
  }

  stats() {
    return { active: this.active, pending: this.pending.length, capacity: this.maxPending };
  }
}

export const executionQueue = new ExecutionQueue();
