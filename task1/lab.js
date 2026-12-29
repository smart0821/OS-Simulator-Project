"use strict";

const examples = {
  sampleA: "P1, 0, 7\nP2, 2, 4\nP3, 2, 1",
  sampleB: "A, 2, 3\nB, 5, 2\nC, 5, 1"
};
const colors = ["#c6f47c", "#79d7e9", "#ffbc9d", "#c3b0fc", "#f2d277"];
const format = number => number.toFixed(2);
let result;
let blocks = [];

function readProcesses() {
  const lines = get("processes").value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 16) throw new Error("請輸入 1 至 16 筆程序。");
  const ids = new Set();
  return lines.map((line, index) => {
    const fields = line.split(/[,，]/).map(field => field.trim());
    const [id, arrivalText, burstText] = fields;
    if (fields.length !== 3 || !id || id.length > 12 || id.toLowerCase() === "idle" ||
        !/^\d+$/.test(arrivalText) || !/^\d+$/.test(burstText)) {
      throw new Error("第 " + (index + 1) + " 筆格式錯誤，例如 P1, 0, 7。");
    }
    const arrival = Number(arrivalText);
    const burst = Number(burstText);
    if (arrival > 1000 || burst < 1 || burst > 1000 || ids.has(id)) {
      throw new Error("請使用不重複的名稱、0～1000 的到達時間和 1～1000 的執行時間。");
    }
    ids.add(id);
    return { id, arrival, burst };
  });
}

const reset = player({
  steps: () => result.segments.length, slider: get("step"), previous: get("previous"),
  next: get("next"), toggle: get("play"),
  render(index) {
    const segment = result.segments[index];
    const active = get("timeline").querySelector(".active");
    if (active) active.classList.remove("active");
    const block = blocks[index];
    block.classList.add("active");
    get("timeline").scrollLeft = block.offsetLeft - blocks[0].offsetLeft;
    get("status").textContent = "時間 " + segment.start + "–" + segment.end + " ｜ " +
      (segment.index < 0 ? "CPU 閒置" : segment.id + " 執行") +
      " ｜ 派送後就緒佇列：" + (segment.ready.join(" → ") || "空");
  }
});

function run() {
  try {
    const processes = readProcesses();
    const algorithm = get("algorithm").value;
    const quantum = get("quantum").valueAsNumber;
    if (!Number.isInteger(quantum) || quantum < 1 || quantum > 1000) {
      throw new Error("請輸入 1～1000 的整數時間片。");
    }
    const comparison = ["FCFS", "SJF", "RR"].map(name => {
      return [name, OSLab.schedule(processes, name, quantum)];
    });
    result = comparison.find(([name]) => name === algorithm)[1];
    get("error").textContent = "";
    metrics(get("metrics"), [
      ["平均等待時間", format(result.waiting)], ["平均周轉時間", format(result.turnaround)]
    ]);
    tableRows(get("compare"), comparison.map(([name, item]) =>
      [name, format(item.waiting), format(item.turnaround)]),
      comparison.findIndex(([name]) => name === algorithm));
    tableRows(get("details"), result.rows.map(row =>
      [row.id, row.arrival, row.burst, row.finish, row.turnaround, row.waiting]));
    const scale = 120 / Math.max(...result.segments.map(item => item.end - item.start));
    blocks = result.segments.map(item => {
      const block = element("div", item.index < 0 ? "Idle" : item.id, "segment");
      block.style.flex = "0 0 " + Math.max(65, (item.end - item.start) * scale) + "px";
      if (item.index >= 0) block.style.setProperty("--tone", colors[item.index % colors.length]);
      block.append(element("small", item.start + "–" + item.end));
      return block;
    });
    get("timeline").replaceChildren(...blocks);
    reset();
  } catch (error) {
    get("error").textContent = error.message;
  }
}

get("configuration").onsubmit = event => { event.preventDefault(); run(); };
get("algorithm").onchange = run;
for (const [buttonId, data] of Object.entries(examples)) {
  get(buttonId).onclick = () => { get("processes").value = data; run(); };
}
get("sampleA").click();
