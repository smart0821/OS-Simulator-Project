(function (root) {
  "use strict";

  function schedule(processes, algorithm, quantum) {
    const pending = processes.map((process, index) => ({
      ...process, index, remaining: process.burst, finish: 0
    }));
    pending.sort((a, b) => a.arrival - b.arrival || a.index - b.index);

    const ready = [];
    const segments = [];
    let next = 0;
    let time = 0;

    function enqueueArrivals() {
      while (next < pending.length && pending[next].arrival <= time) {
        ready.push(pending[next++]);
      }
    }

    while (next < pending.length || ready.length > 0) {
      enqueueArrivals();
      if (ready.length === 0) {
        const end = pending[next].arrival;
        segments.push({ id: "Idle", index: -1, start: time, end, ready: [] });
        time = end;
        enqueueArrivals();
      }
      if (algorithm === "SJF") {
        ready.sort((a, b) => a.burst - b.burst || a.arrival - b.arrival || a.index - b.index);
      }

      const running = ready.shift();
      const duration = algorithm === "RR" ? Math.min(quantum, running.remaining) : running.remaining;
      segments.push({
        id: running.id, index: running.index, start: time, end: time + duration,
        ready: ready.map(process => process.id)
      });
      time += duration;
      running.remaining -= duration;
      // Arrivals at the end of a time slice enter before the preempted process.
      enqueueArrivals();
      if (running.remaining > 0) ready.push(running);
      else running.finish = time;
    }

    const rows = pending.sort((a, b) => a.index - b.index).map(process => {
      const turnaround = process.finish - process.arrival;
      return { ...process, turnaround, waiting: turnaround - process.burst };
    });
    const average = key => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
    return { segments, rows, waiting: average("waiting"), turnaround: average("turnaround") };
  }

  function setupSync(useMutex) {
    return {
      useMutex, counter: 0, owner: null, queue: [],
      threads: [{ step: 0, value: null }, { step: 0, value: null }],
      log: []
    };
  }

  function tickSync(state, index) {
    const thread = state.threads[index];
    if (thread.step >= 3 || state.queue.includes(index)) return;
    const label = "T" + (index + 1);

    if (state.useMutex && state.owner !== index) {
      if (state.owner !== null) {
        state.queue.push(index);
        state.log.push(label + " 等待 Mutex");
        return;
      }
      state.owner = index;
    }

    if (thread.step === 0) {
      thread.value = state.counter;
      state.log.push(label + " LOAD → 暫存值 " + thread.value);
    } else if (thread.step === 1) {
      thread.value++;
      state.log.push(label + " ADD → 暫存值 " + thread.value);
    } else {
      state.counter = thread.value;
      let message = label + " STORE → counter = " + state.counter;
      if (state.useMutex) {
        state.owner = state.queue.shift() ?? null;
        message += state.owner === null
          ? "，釋放 Mutex"
          : "，Mutex 交給 T" + (state.owner + 1);
      }
      state.log.push(message);
    }
    thread.step++;
  }

  function replacePages(references, capacity, algorithm) {
    const frames = Array(capacity).fill(null);
    const loadedAt = Array(capacity).fill(-1);
    const usedAt = Array(capacity).fill(-1);
    let hits = 0;

    const steps = references.map((page, time) => {
      let slot = frames.indexOf(page);
      const hit = slot !== -1;
      let evicted = null;
      if (hit) {
        hits++;
      } else {
        slot = frames.indexOf(null);
        if (slot === -1) {
          const ages = algorithm === "FIFO" ? loadedAt : usedAt;
          slot = ages.indexOf(Math.min(...ages));
          evicted = frames[slot];
        }
        frames[slot] = page;
        loadedAt[slot] = time;
      }
      usedAt[slot] = time;
      return { page, hit, evicted, slot, frames: [...frames], hits, faults: time + 1 - hits };
    });

    return { steps, hits, faults: references.length - hits };
  }

  const api = { schedule, setupSync, tickSync, replacePages };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OSLab = api;
})(globalThis);
