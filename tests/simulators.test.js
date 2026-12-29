"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { schedule, setupSync, tickSync, replacePages } = require("../assets/algorithms");

function checkSchedule(spec, expected) {
  const jobs = spec.map(([id, arrival, burst]) => ({ id, arrival, burst }));
  for (const [algorithm, [segments, waiting, turnaround]] of Object.entries(expected)) {
    const result = schedule(jobs, algorithm, 2);
    assert.equal(result.segments.map(step => step.id + ":" + step.start + "-" + step.end).join(" "), segments);
    assert.deepEqual(result.rows.map(row => row.waiting), waiting);
    assert.equal(result.waiting, waiting.reduce((sum, value) => sum + value, 0) / jobs.length);
    assert.equal(result.turnaround, turnaround);
  }
}

test("CPU A: arrival at RR quantum boundary and shortest ready job", () => {
  checkSchedule([["P1", 0, 7], ["P2", 2, 4], ["P3", 2, 1]], {
    FCFS: ["P1:0-7 P2:7-11 P3:11-12", [0, 5, 9], 26 / 3],
    SJF: ["P1:0-7 P3:7-8 P2:8-12", [0, 6, 5], 23 / 3],
    RR: ["P1:0-2 P2:2-4 P3:4-5 P1:5-7 P2:7-9 P1:9-11 P1:11-12", [5, 3, 2], 22 / 3]
  });
});

test("CPU B: initial idle and simultaneous arrival", () => {
  checkSchedule([["A", 2, 3], ["B", 5, 2], ["C", 5, 1]], {
    FCFS: ["Idle:0-2 A:2-5 B:5-7 C:7-8", [0, 0, 2], 8 / 3],
    SJF: ["Idle:0-2 A:2-5 C:5-6 B:6-8", [0, 1, 0], 7 / 3],
    RR: ["Idle:0-2 A:2-4 A:4-5 B:5-7 C:7-8", [0, 0, 2], 8 / 3]
  });
});

test("Synchronization A: interleaving without Mutex loses an update", () => {
  const state = setupSync(false);
  [0, 1, 0, 1, 0, 1].forEach(index => tickSync(state, index));
  assert.equal(state.counter, 1);
  assert.deepEqual(state.threads.map(thread => thread.value), [1, 1]);
});

test("Synchronization B: blocked Mutex waiter cannot LOAD until handoff", () => {
  const state = setupSync(true);
  [0, 1, 0, 1].forEach(index => tickSync(state, index));
  assert.deepEqual(state.queue, [1]);
  assert.equal(state.threads[1].value, null);
  tickSync(state, 0);
  assert.equal(state.owner, 1);
  assert.equal(state.counter, 1);
  [1, 1, 1].forEach(index => tickSync(state, index));
  assert.equal(state.counter, 2);
  assert.equal(state.owner, null);
  assert.deepEqual(state.queue, []);
});

test("Paging A: FIFO and LRU differ after refreshing page 1", () => {
  const reference = [1, 2, 3, 1, 4, 1, 2, 3, 4];
  const fifo = replacePages(reference, 3, "FIFO");
  const lru = replacePages(reference, 3, "LRU");
  assert.deepEqual([fifo.hits, fifo.faults, fifo.steps[4].evicted], [1, 8, 1]);
  assert.deepEqual(fifo.steps.map(step => step.frames), [
    [1, null, null], [1, 2, null], [1, 2, 3], [1, 2, 3], [4, 2, 3],
    [4, 1, 3], [4, 1, 2], [3, 1, 2], [3, 4, 2]
  ]);
  assert.deepEqual([lru.hits, lru.faults, lru.steps[4].evicted], [2, 7, 2]);
  assert.deepEqual(lru.steps.map(step => step.frames), [
    [1, null, null], [1, 2, null], [1, 2, 3], [1, 2, 3], [1, 4, 3],
    [1, 4, 3], [1, 4, 2], [1, 3, 2], [4, 3, 2]
  ]);
});

test("Paging B: repeated references hit without filling extra frames", () => {
  for (const algorithm of ["FIFO", "LRU"]) {
    const result = replacePages([7, 7, 8, 7, 8, 9], 2, algorithm);
    assert.deepEqual([result.hits, result.faults], [3, 3]);
    assert.deepEqual(result.steps.map(step => step.frames), [
      [7, null], [7, null], [7, 8], [7, 8], [7, 8], [9, 8]
    ]);
  }
});
