"use strict";

const instructions = ["LOAD", "ADD", "STORE"];
const threadName = index => "T" + (index + 1);
let state;
let timer;

function render() {
  metrics(get("metrics"), [
    ["共享 counter", state.counter],
    ["鎖持有者", state.owner === null ? "—" : threadName(state.owner)],
    ["等待佇列", state.queue.map(threadName).join(" → ") || "空"]
  ]);

  state.threads.forEach((thread, index) => {
    const waiting = state.queue.includes(index);
    get("card" + index).classList.toggle("active", state.owner === index);
    get("register" + index).textContent = "暫存值 " + (thread.value ?? "—");
    const button = get("thread" + index);
    button.disabled = waiting || thread.step === instructions.length || timer !== undefined;
    button.textContent = waiting ? "等待 Mutex" : instructions[thread.step] || "已完成";
  });

  const done = state.threads.every(thread => thread.step === instructions.length);
  get("outcome").textContent = !done ? "預期兩個執行緒完成後，counter 為 2。"
    : state.counter === 1 ? "結果為 1：兩次 STORE 都寫入 1，發生 Lost Update。"
    : "結果為 2：兩次遞增都已寫回 counter。";
  const log = get("log");
  log.replaceChildren(...state.log.map(line => element("li", line)));
  log.scrollTop = log.scrollHeight;
}

function stop() {
  clearInterval(timer);
  timer = undefined;
  get("demo").textContent = "逐步重播交錯案例";
}

function reset() {
  stop();
  state = OSLab.setupSync(get("mode").value === "mutex");
  render();
}

get("reset").onclick = reset;
get("mode").onchange = reset;
[0, 1].forEach(index => {
  get("thread" + index).onclick = () => {
    OSLab.tickSync(state, index);
    render();
  };
});

get("demo").onclick = () => {
  if (timer !== undefined) {
    stop();
    render();
    return;
  }
  reset();
  const attempts = state.useMutex ? [0, 1, 0, 1, 0, 1, 1, 1] : [0, 1, 0, 1, 0, 1];
  let position = 0;
  get("demo").textContent = "暫停重播";
  timer = setInterval(() => {
    OSLab.tickSync(state, attempts[position++]);
    if (position === attempts.length) stop();
    render();
  }, 550);
  render();
};

reset();
