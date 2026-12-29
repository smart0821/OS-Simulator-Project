"use strict";

const get = id => document.getElementById(id);

function element(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function tableRows(target, values, activeIndex = -1) {
  target.replaceChildren();
  values.forEach((cells, index) => {
    const row = target.insertRow();
    if (index === activeIndex) row.className = "active";
    cells.forEach(value => {
      row.insertCell().textContent = value;
    });
  });
}

function metrics(target, values) {
  target.replaceChildren(...values.map(([name, value]) => {
    const metric = element("div", name, "metric");
    metric.append(element("b", value));
    return metric;
  }));
}

function player({ steps, slider, previous, next, toggle, render }) {
  let timer;
  let position = 0;

  function stop() {
    clearInterval(timer);
    timer = undefined;
    toggle.textContent = "播放";
  }

  function show(index) {
    position = index;
    slider.value = index;
    previous.disabled = index === 0;
    next.disabled = index === steps() - 1;
    render(index);
    if (next.disabled) stop();
  }

  previous.onclick = () => { stop(); show(position - 1); };
  next.onclick = () => { stop(); show(position + 1); };
  slider.oninput = () => { stop(); show(Number(slider.value)); };
  toggle.onclick = () => {
    if (timer !== undefined) {
      stop();
      return;
    }
    if (steps() < 2) return;
    if (position === steps() - 1) show(0);
    toggle.textContent = "暫停";
    timer = setInterval(() => show(position + 1), 750);
  };

  return () => {
    stop();
    slider.max = steps() - 1;
    toggle.disabled = steps() < 2;
    show(0);
  };
}
