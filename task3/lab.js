"use strict";

const examples = {
  sampleA: { sequence: "1 2 3 1 4 1 2 3 4", capacity: 3 },
  sampleB: { sequence: "7 7 8 7 8 9", capacity: 2 }
};
let result;
let method;

const reset = player({
  steps: () => result.steps.length, slider: get("step"), previous: get("previous"),
  next: get("next"), toggle: get("play"),
  render(index) {
    const step = result.steps[index];
    metrics(get("metrics"), [["累計 Page Hit", step.hits], ["累計 Page Fault", step.faults]]);
    get("frames").replaceChildren(...step.frames.map((page, slot) => {
      const frame = element("div", "", "frame");
      if (slot === step.slot) frame.classList.add("active");
      frame.append(element("small", "Frame " + (slot + 1)), element("b", page ?? "—"));
      return frame;
    }));
    let reason = "Hit：頁面已在頁框內。";
    if (!step.hit && step.evicted === null) reason = "Fault：放入空頁框。";
    if (step.evicted !== null) {
      const policy = method === "FIFO" ? "最早載入" : "最久未被存取";
      reason = "Fault：淘汰" + policy + "的頁面 " + step.evicted + "。";
    }
    get("status").textContent = "第 " + (index + 1) + "／" + result.steps.length +
      " 次存取，頁面 " + step.page + "。 " + reason;

    const table = get("details");
    table.querySelector(".active")?.classList.remove("active");
    const row = table.rows[index];
    row.classList.add("active");
    get("history").scrollTop = row.offsetTop - table.rows[0].offsetTop;
  }
});

function run() {
  try {
    const tokens = get("sequence").value.trim().split(/[\s,，]+/).filter(Boolean);
    const capacity = get("capacity").valueAsNumber;
    if (!tokens.length || tokens.length > 120 || tokens.some(token => !/^\d{1,4}$/.test(token))) {
      throw new Error("請輸入 1～120 筆頁碼，每個頁碼須為 0～9999 的整數。");
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 12) {
      throw new Error("頁框數量須為 1～12 的整數。");
    }

    const reference = tokens.map(Number);
    method = get("algorithm").value;
    const comparison = ["FIFO", "LRU"].map(name =>
      [name, OSLab.replacePages(reference, capacity, name)]);
    result = comparison.find(([name]) => name === method)[1];
    get("error").textContent = "";
    tableRows(get("compare"), comparison.map(([name, item]) => [name, item.hits, item.faults]),
      comparison.findIndex(([name]) => name === method));
    tableRows(get("details"), result.steps.map((step, index) => [
      index + 1, step.page, step.hit ? "Hit" : "Fault",
      step.evicted ?? "—", step.frames.map(page => page ?? "—").join(" · ")
    ]));
    reset();
  } catch (error) {
    get("error").textContent = error.message;
  }
}

get("configuration").onsubmit = event => { event.preventDefault(); run(); };
get("algorithm").onchange = run;
for (const [buttonId, sample] of Object.entries(examples)) {
  get(buttonId).onclick = () => {
    get("sequence").value = sample.sequence;
    get("capacity").value = sample.capacity;
    run();
  };
}
get("sampleA").click();
