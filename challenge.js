"use strict";

function makeQuestions(engine) {
  const jobs = values => values.map(([id, arrival, burst]) => ({ id, arrival, burst }));
  const cpuTrace = run => run.segments.map(({start, end, id, ready}) =>
    start + "–" + end + "｜" + id + "｜派送後就緒佇列：" + (ready.join(" → ") || "空"));
  const rr = engine.schedule(jobs([["A", 0, 4], ["B", 2, 1]]), "RR", 2);
  const sjf = engine.schedule(jobs([["A", 0, 3], ["B", 1, 4], ["C", 3, 1]]), "SJF");
  const unlocked = engine.setupSync(false);
  [0, 1, 0, 1, 0, 1].forEach(thread => engine.tickSync(unlocked, thread));
  const locked = engine.setupSync(true);
  [0, 1, 0, 1, 0, 1].forEach(thread => engine.tickSync(locked, thread));
  const mutexRead = locked.threads[1].value;
  [1, 1].forEach(thread => engine.tickSync(locked, thread));
  const references = [1, 2, 3, 1, 4, 1];
  const fifo = engine.replacePages(references, 3, "FIFO");
  const lru = engine.replacePages(references, 3, "LRU");
  const pagingEvent = step => step.hit ? "Hit" : "Fault" +
    (step.evicted === null ? "" : "（淘汰 " + step.evicted + "）");
  return [
    {
      title: "RR 的時間片交接",
      scenario: "A 在時間 0 到達，需要 4 單位。B 在時間 2 到達，需要 1 單位。時間片為 2，恰好抵達的程序會先入列。",
      prompt: "A 用完第一個時間片時，下一個執行的是誰？",
      options: ["A", "B", "CPU 閒置"], answer: rr.segments[1].id, trace: cpuTrace(rr),
      why: "時間 2 時 B 先進入就緒佇列，A 才排到它後面，所以 B 先執行。"
    },
    {
      title: "非搶先 SJF 的選擇",
      scenario: "A、B、C 的到達／執行時間分別為 A(0,3)、B(1,4)、C(3,1)。採用非搶先 SJF。",
      prompt: "A 在時間 3 完成後，下一個執行的是誰？",
      options: ["B", "C", "CPU 閒置"], answer: sjf.segments[1].id, trace: cpuTrace(sjf),
      why: "時間 3 時 B 和 C 都已就緒，C 的執行時間較短。"
    },
    {
      title: "兩次加一，會得到多少？",
      scenario: "counter 初值為 0。無鎖時依序執行 T1 LOAD、T2 LOAD、T1 ADD、T2 ADD、T1 STORE、T2 STORE。",
      prompt: "兩個 Thread 都完成後，counter 是多少？",
      options: ["0", "1", "2"], answer: String(unlocked.counter), trace: unlocked.log,
      why: "兩個 Thread 都先讀到 0，各自算出 1，再把 1 寫回。後一次 STORE 蓋過前一次的結果。"
    },
    {
      title: "鎖交接後讀到了什麼？",
      scenario: "counter 初值為 0，啟用 Mutex。T1 先 LOAD。T2 試著 LOAD 時鎖被 T1 持有，於是等待 T1 完成。",
      prompt: "輪到 T2 成功執行 LOAD 時，會讀到多少？",
      options: ["0", "1", "2"], answer: String(mutexRead), trace: locked.log,
      why: "T1 先 STORE，把 counter 更新為 1，才把鎖交給 T2。T2 取得鎖後讀到的是 1。"
    },
    {
      title: "FIFO 會淘汰哪一頁？",
      scenario: "有 3 個頁框，依序存取 1、2、3、1、4、1，採用 FIFO。",
      prompt: "第一次存取頁面 4 時，哪一頁被淘汰？",
      options: ["1", "2", "3"], answer: String(fifo.steps[4].evicted),
      why: "再次存取 1 只算一次 Hit，載入順序維持原樣，所以 FIFO 仍淘汰最早載入的 1。",
      trace: fifo.steps.map(step => "存取 " + step.page + "｜" + pagingEvent(step) +
        "｜頁框 " + step.frames.map(page => page ?? "—").join(" · "))
    },
    {
      title: "同樣的存取順序，缺頁差幾次？",
      scenario: "有 3 個頁框，依序存取 1、2、3、1、4、1。比較 FIFO 和 LRU。",
      prompt: "跑完整個序列，哪一種方法的 Page Fault 比較少？",
      options: ["FIFO", "兩者相同", "LRU"],
      answer: fifo.faults === lru.faults ? "兩者相同" : fifo.faults < lru.faults ? "FIFO" : "LRU",
      why: "第 5 步 FIFO 淘汰頁面 1，LRU 保留剛用過的 1。第 6 步再存取 1 時，FIFO 缺頁、LRU 命中。",
      trace: fifo.steps.map((step, i) => {
        const other = lru.steps[i];
        return "存取 " + step.page + "｜FIFO " + pagingEvent(step) + "，累計缺頁 " + step.faults +
          "｜LRU " + pagingEvent(other) + "，累計缺頁 " + other.faults;
      })
    }
  ];
}

if (typeof module === "object" && module.exports) {
  module.exports = makeQuestions;
} else {
  const questions = makeQuestions(OSLab);
  let index = 0;
  let score = 0;
  let attempts = 0;
  let resolved = false;
  let trace = [];
  let items = [];

  const resetPlayer = player({
    steps: () => trace.length, slider: get("step"), previous: get("previous"),
    next: get("next"), toggle: get("play"),
    render(step) {
      get("trace").querySelector(".active")?.classList.remove("active");
      items[step].classList.add("active");
      get("trace").scrollTop = items[step].offsetTop - items[0].offsetTop;
      get("focus-step").textContent = "第 " + (step + 1) + " 步／" + trace.length;
    }
  });

  function updateScore() {
    metrics(get("score"), [["作答進度", attempts + " / " + questions.length], ["答對題數", score]]);
  }

  function loadQuestion(focus = true) {
    const question = questions[index];
    resolved = false;
    get("case-title").textContent = "第 " + (index + 1) + " 題｜" + question.title;
    get("scenario").textContent = question.scenario;
    get("prompt").textContent = question.prompt;
    get("options").disabled = false;
    get("options").replaceChildren(...question.options.map(option => {
      const label = element("label", "");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "answer";
      input.value = option;
      input.required = true;
      label.append(input, element("span", option));
      return label;
    }));
    get("check").hidden = false;
    get("advance").hidden = true;
    get("feedback").textContent = "";
    get("feedback").className = "status";
    get("inspection").hidden = true;
    if (get("play").textContent === "暫停") get("play").click();
    updateScore();
    if (focus) get("case-title").focus();
  }

  get("prediction").onsubmit = event => {
    event.preventDefault();
    if (resolved) return;
    resolved = true;
    const question = questions[index];
    const correct = get("options").querySelector(":checked").value === question.answer;
    attempts++;
    if (correct) score++;
    updateScore();
    get("options").disabled = true;
    get("check").hidden = true;
    const last = index === questions.length - 1;
    get("advance").hidden = last;
    const result = correct ? "答對了。" : "正確答案是「" + question.answer + "」。";
    get("feedback").textContent = result + question.why +
      (last ? " 挑戰完成，答對 " + score + "／" + questions.length + " 題。" : "");
    get("feedback").className = "status " + (correct ? "hit" : "fault");
    trace = question.trace;
    items = trace.map(line => element("li", line, "trace-step"));
    get("trace").replaceChildren(...items);
    get("inspection").hidden = false;
    resetPlayer();
    (last ? get("step") : get("advance")).focus();
  };

  get("advance").onclick = () => { index++; loadQuestion(); };
  get("restart").onclick = () => { index = 0; score = 0; attempts = 0; loadQuestion(); };
  loadQuestion(false);
}
