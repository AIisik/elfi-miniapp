"use strict";
const $ = (s) => document.querySelector(s),
  tg = window.Telegram?.WebApp,
  dialog = $("dialog");
tg?.ready();
tg?.expand();
window.tgFullscreen?.(
  tg,
  /^(tdesktop|macos|unigram)$/.test(tg?.platform),
);
if (tg?.isVersionAtLeast("6.9")) {
  tg.setHeaderColor("#161B22");
  tg.setBackgroundColor("#161B22");
}
const icons = {
  market: "M3 19V5m0 14h18M6 14l5-5 4 3 6-7m-5 0h5v5",
  feed: "M3 4h15v16H5a2 2 0 0 1-2-2zM18 9h3v9a2 2 0 0 1-2 2h-1M7 8h7M7 12h7M7 16h4",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1",
  close: "M6 6l12 12M6 18 18 6",
  candle: "M7 3v4m0 9v5M4 7h6v9H4zm13-4v8m0 6v4m-3-10h6v6h-6z",
  mia: "M3 18 5 5l7 8 7-8 2 13M9 18l3-3 3 3",
  elf: "M4 20 19 5M6 17Q1 7 20 4q-1 18-12 15M11 13V9m0 4h5",
  gold: "M3 18 7 7h11l3 11zM7 7l4 4h8M11 11l-2 7",
  silver: "M3 8l9-4 9 4-9 4zM3 12l9 4 9-4M3 16l9 4 9-4",
  bank: "M3 9l9-6 9 6zM6 12v5m6-5v5m6-5v5M3 20h18",
  taxi: "M3 17h18v-5l-3-6H6l-3 6zM4 11h16M7 14h1m8 0h1M6 17v2m12-2v2M10 3h4",
  build: "M3 20h18M5 20V8l8-5v17m0-10h6v10M9 10v1m0 4v1",
  deposit: "M12 3 4 6v6q0 5 8 9 8-4 8-9V6zM8 12l3 3 5-6",
};
const colors = {
  mia: "#9470f9",
  elf: "#25b891",
  gold: "#ecaa38",
  silver: "#8e9db5",
  bank: "#578af6",
  taxi: "#ec8241",
  build: "#e35f80",
  deposit: "#439baa",
};
const groups = {
  all: "Все",
  crypto: "Крипта",
  metals: "Металлы",
  stocks: "Акции",
  deposit: "Вклад",
};
const icon = (k) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
const coin = (k) =>
  `<span class="coin" style="background:linear-gradient(145deg,${colors[k]},${colors[k]}99);color:white">${icon(k)}</span>`;
const num = (v, n = 2) =>
    v.toLocaleString("ru-RU", { maximumFractionDigits: n }),
  price = (v) => num(v, v < 10 ? 6 : 2);
const pct = (v) => (v > 0 ? "+" : "") + num(100 * v, 3) + "%",
  tone = (v) => (v < 0 ? "neg" : "pos");
const time = (t, day = false) =>
  new Date(t * 1000).toLocaleString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    ...(day ? { day: "numeric", month: "short" } : {}),
  });
const action = (cmd, text, cls = "", disabled = false) =>
  `<button data-cmd="${cmd}" class="${cls}" ${disabled ? "disabled" : ""}>${text}</button>`;
const seg = (map, current, cmd, cls = "seg") =>
  `<div class="${cls}">${Object.entries(map)
    .map(([k, v]) => action(cmd + ":" + k, v, k == current ? "on" : ""))
    .join("")}</div>`;
let D,
  tab = "market",
  key = null,
  group = "all",
  hours = 24,
  viewHours = null,
  viewOffsetHours = 0,
  selectedNews = null,
  showAllNews = false,
  zoomMarker = null,
  candles = false,
  busy = false,
  timer,
  staleRefresh = 0,
  channelPromptShown = false;
const asset = (k = key) => D.assets.find((a) => a.key === k),
  delta = (h) => h.at(-1) / h[0] - 1,
  deltaForHours = (a, periodHours) => {
    const history = a.history;
    const samples = Math.max(1, Math.round((periodHours * 3600) / D.tick));
    const base = history[Math.max(0, history.length - 1 - samples)] || a.price;
    return a.price / base - 1;
  },
  delta24 = (a) => deltaForHours(a, 24),
  periodLabel = (period) => ({ 24: "1 дн", 168: "7 дн", 720: "1 мес" })[period] || `${period} ч`;
function series(a) {
  const h = [...a.history];
  h[h.length - 1] = a.price;
  const count = Math.max(2, Math.floor(((viewHours ?? hours) * 3600) / D.tick) + 1);
  const offset = Math.round((viewOffsetHours * 3600) / D.tick);
  const end = Math.max(1, h.length - offset);
  return h.slice(Math.max(0, end - count), end);
}
function graph(h, mini = false) {
  const low = Math.min(...h),
    high = Math.max(...h),
    span = high - low || 1;
  const W = mini ? 100 : 600,
    H = mini ? 32 : 200,
    pad = mini ? 3 : 16;
  const x = (i) => (i * (W - 6)) / Math.max(1, h.length - 1) + 3,
    y = (v) =>
      high === low ? H / 2 : pad + ((high - v) / span) * (H - 2 * pad);
  const path = h
    .map(
      (v, i) => (i ? "L" : "M") + x(i).toFixed(2) + " " + y(v).toFixed(2),
    )
    .join("");
  const color = delta(h) < 0 ? "#E27D87" : "#69C7A7";
  let body = `<path d="${path}" stroke="${color}" fill="none" stroke-width="${mini ? 1.7 : 2.5}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  if (!mini) {
    if (candles && h.length > 1) {
      body = "";
      for (let i = 0; i < h.length - 1; i += 4) {
        const block = h.slice(i, i + 5),
          o = block[0],
          c = block.at(-1),
          cx = (x(i) + x(i + block.length - 1)) / 2,
          w = Math.min(30, 0.65 * (x(i + block.length - 1) - x(i)));
        const paint = c >= o ? "#69C7A7" : "#E27D87";
        body += `<path stroke="${paint}" stroke-width="2" d="M${cx} ${y(Math.max(...block))}V${y(Math.min(...block))}"/><rect x="${cx - w / 2}" y="${Math.min(y(o), y(c))}" width="${w}" height="${Math.max(2, Math.abs(y(o) - y(c)))}" rx="2" fill="${paint}"/>`;
      }
    } else {
      body += `<defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".29"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${path}V200H3Z" fill="url(#wash)"/><circle cx="${x(h.length - 1)}" cy="${y(h.at(-1))}" r="6" fill="${color}"/>`;
    }
    const ticks = [16, 72, 128, 184];
    body = ticks.map((v) => `<path d="M0 ${v}H600" stroke="#2B3139" stroke-dasharray="5 6"/>`).join("") + body;
  }
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${body}</svg>`;
}
function priceAxis(h) {
  const low = Math.min(...h), high = Math.max(...h), span = high - low || 1;
  return `<div class="price-axis" aria-label="Шкала стоимости">${[0, 1 / 3, 2 / 3, 1].map((p) => `<span>${price(high - span * p)}</span>`).join("")}</div>`;
}
function timeAxis(h) {
  const startIndex = Math.max(0, D.times.length - h.length - Math.round((viewOffsetHours * 3600) / D.tick));
  const labels = [0, 0.5, 1].map((part) => {
    const i = Math.round(part * (h.length - 1));
    const stamp = D.times[startIndex + i] || D.updated - (h.length - 1 - i + Math.round((viewOffsetHours * 3600) / D.tick)) * D.tick;
    const options = (viewHours ?? hours) > 24
      ? { day: "2-digit", month: "2-digit" }
      : { hour: "2-digit", minute: "2-digit" };
    const label = new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", ...options }).format(new Date(stamp * 1000));
    return `<span>${label}</span>`;
  }).join("");
  return `<div class="time-axis"><span aria-hidden="true"></span><div class="time-axis-labels">${labels}</div></div>`;
}
function identity(a, caption) {
  return `<div class="row">${coin(a.key)}<div>${a.name}<small>${caption}</small></div></div>`;
}
function landing() {
  const rows = D.assets.map((a) => {
    const d = delta24(a);
    return action(
      "asset:" + a.key,
      `${identity(a, groups[a.group] || a.group)}<div class="landing-price">${price(a.price)} $<small class="${tone(d)}">${pct(d)}</small></div><span class="landing-arrow ${d > 0 ? "up" : d < 0 ? "down" : "flat"}" aria-label="${d > 0 ? "Курс растёт" : d < 0 ? "Курс падает" : "Курс без изменений"}">${d > 0 ? "↗" : d < 0 ? "↘" : "→"}</span>`,
      "landing-card",
    );
  }).join("");
  return `<section class="landing-panel"><div class="landing-intro"><span class="eyebrow">МИРОВОЙ РЫНОК</span><h1>Выберите валюту</h1><p>Изменение цен показано за 24 часа. Нажмите на актив, чтобы открыть курс и историю.</p></div><div class="landing-list">${rows}</div></section>`;
}
function newsImpact(a, news) {
  if (!news) return "";
  const index = D.times.findIndex((stamp) => stamp >= news.time);
  if (index <= 0 || index >= a.history.length) {
    return `<section class="news-impact stack"><h3>Новость и курс</h3><p>${news.text}</p><small>${time(news.time, true)} · Нет котировки до и после публикации, чтобы сравнить реакцию.</small></section>`;
  }
  const before = a.history[index - 1];
  const after = a.history[index];
  const change = after / before - 1;
  return `<section class="news-impact stack"><div class="line"><h3>Реакция курса на новость</h3><small>${time(news.time, true)}</small></div><p>${news.text}</p><div class="news-reaction"><div><small>До публикации</small><b>${price(before)} $</b></div><span aria-hidden="true">→</span><div><small>Первая котировка после</small><b>${price(after)} $</b></div><div class="right"><small>Изменение</small><b class="${tone(change)}">${pct(change)}</b></div></div><small>Сравнение соседних котировок вокруг времени публикации; совпадение по времени не подтверждает, что причиной движения была только эта новость.</small></section>`;
}
function market() {
  if (!key) return landing();
  const a = asset(),
    h = series(a),
    v = deltaForHours(a, hours);
  return `<div class="rate-page">${action("back", "← Вернуться", "back-button")}<section class="hero stack rate-hero">
 <div class="line"><h2>${identity(a, a.key.toUpperCase() + " / $")}</h2><span class="mini">${groups[a.group].toUpperCase()}</span></div>
 <div class="line"><h1>${price(a.price)} $</h1><div class="right"><span class="badge ${tone(v)}">${pct(v)}</span><small>за ${periodLabel(hours)}</small></div></div>
 <div class="plot-layout">${priceAxis(h)}<div id="plot">${graph(h)}<div hidden id="cursor"></div><div hidden id="tip"></div></div></div>
 ${timeAxis(h)}
 <div class="chart-legend"><span>Стоимость, $</span><span>Время, МСК</span></div>
 <div class="line chart-controls">${seg({ 24: "1 дн", 168: "7 дн", 720: "1 мес" }, hours, "hours")}
 ${action("chart", icon(candles ? "market" : "candle"), "ghost")}</div>
 </section>
 ${newsImpact(a, selectedNews)}
 <section class="stack rate-about"><h3>${a.name} • о бумаге</h3>
 <p>${a.vol ? "Обычный размах за день около " + num(a.vol * 100) + "%. Новости могут резко изменить цену." : "Вклад растёт с каждым обновлением."} Типичный рост за сутки ${pct(a.growth)}.</p></section>`;
}
function pulse() {
  const ranked = D.assets
    .filter((a) => a.vol)
    .map((a) => ({ ...a, d: delta24(a) }))
    .sort((a, b) => b.d - a.d);
  const growing = ranked.filter((a) => a.d > 0).length,
    falling = ranked.filter((a) => a.d < 0).length;
  return `<section class="stack"><h2>Пульс рынка · 24 ч</h2>
 <div class="line"><b class="pos">Растут ↑ ${growing}</b><b class="neg">Падают ↓ ${falling}</b></div>
 <div class="bar"><i style="width:${(100 * growing) / ranked.length}%;background:var(--green)"></i><i style="margin-left:auto;width:${(100 * falling) / ranked.length}%;background:var(--red)"></i></div>
 ${[ranked[0], ranked.at(-1)].map((a, i) => action("asset:" + a.key, identity(a, i ? "Худший результат" : "Лучший результат") + `<span class="badge ${tone(a.d)}">${pct(a.d)}</span>`, "line full item ghost")).join("")}
 <small>Изменение за 24 ч • без вклада</small></section>`;
}
function feed() {
  const sorted = D.news.map((news, index) => ({ news, index })).sort((a, b) => b.news.time - a.news.time);
  const visible = showAllNews ? sorted : sorted.slice(0, 3);
  const items = visible.map(({ news, index }) => action("news:" + index, `<small>${time(news.time, true)} • ${asset(news.key).name}</small>${news.text}<small>Открыть реакцию курса →</small>`, "item ghost full")).join("");
  const more = sorted.length > 3 ? action("more", showAllNews ? "Скрыть новости" : "Открыть больше", "more-news") : "";
  return `<div class="grid"><div>${pulse()}</div><section><h2>Новости рынка</h2>${items || '<p class="item">Новостей пока нет. Сюда попадают события после изменения цены.</p>'}${more}</section></div>`;
}
function render() {
  $("main").innerHTML = { market, feed }[tab]();
  $("nav").hidden = false;
  $("nav").innerHTML = Object.entries({
    market: "Рынок",
    feed: "Лента",
  })
    .map(([k, v]) =>
      action("tab:" + k, icon(k) + v, tab === k ? "on" : ""),
    )
    .join("");
  clock();
  const plot = $("#plot");
  if (!plot) return;
  $('[data-cmd="chart"]').ariaLabel = candles ? "Линия" : "Часовые свечи";
  let touchPoints = new Map(), pinchDistance = 0, lastGesture = 0;
  const zoom = (direction, anchor = 0.5) => {
    const selectedAsset = asset();
    const dataHours = Math.max(D.tick / 3600, (selectedAsset.history.length - 1) * D.tick / 3600);
    const maxHours = Math.min(hours, dataHours);
    const minHours = Math.min(maxHours, Math.max(D.tick / 3600, 0.1));
    const current = viewHours ?? maxHours;
    const zoomFactor = 0.8;
    const next = Math.max(minHours, Math.min(maxHours, current * (direction < 0 ? zoomFactor : 1 / zoomFactor)));
    if (next !== current) {
      const anchoredAgo = viewOffsetHours + (1 - anchor) * current;
      viewHours = next;
      const available = (asset().history.length * D.tick) / 3600;
      const maxOffset = Math.max(0, available - next);
      viewOffsetHours = Math.max(0, Math.min(maxOffset, anchoredAgo - (1 - anchor) * next));
      zoomMarker = anchor;
      render();
    }
  };
  plot.addEventListener("wheel", (e) => {
    e.preventDefault();
    const box = plot.getBoundingClientRect();
    zoom(e.deltaY > 0 ? 1 : -1, Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)));
  }, { passive: false });
  plot.onpointerdown = (e) => {
    if (e.pointerType === "touch") {
      touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPoints.size === 2) {
        const points = [...touchPoints.values()];
        pinchDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      }
    }
    showPlotTip(e);
  };
  plot.onpointermove = (e) => {
    if (touchPoints.has(e.pointerId)) {
      touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPoints.size === 2) {
        const points = [...touchPoints.values()];
        const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        if (Math.abs(distance - pinchDistance) > 35 && Date.now() - lastGesture > 350) {
          const direction = distance > pinchDistance ? -1 : 1;
          const box = plot.getBoundingClientRect();
          const anchor = Math.max(0, Math.min(1, ((points[0].x + points[1].x) / 2 - box.left) / box.width));
          touchPoints.clear(); pinchDistance = 0; lastGesture = Date.now();
          zoom(direction, anchor);
          return;
        }
      }
    }
    showPlotTip(e);
  };
  plot.onpointerup = plot.onpointercancel = (e) => touchPoints.delete(e.pointerId);
  function showPlotTip(e) {
    const box = plot.getBoundingClientRect(),
      h = series(asset()),
      p = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
      i = Math.round(p * (h.length - 1));
    const tip = $("#tip"),
      cursor = $("#cursor");
    tip.hidden = cursor.hidden = false;
    tip.textContent =
      time(
        D.times[Math.max(0, D.times.length - h.length - Math.round((viewOffsetHours * 3600) / D.tick) + i)] ??
          D.updated - (h.length - 1 - i + Math.round((viewOffsetHours * 3600) / D.tick)) * D.tick,
      ) +
      " • " +
      price(h[i]) +
      " $";
    if (candles && h.length > 1) {
      const start = Math.min(
        Math.floor(i / 4) * 4,
        Math.floor((h.length - 2) / 4) * 4,
      );
      const block = h.slice(start, start + 5);
      tip.textContent =
        "Откр. " +
        price(block[0]) +
        " • Закр. " +
        price(block.at(-1)) +
        " • Мин. " +
        price(Math.min(...block)) +
        " • Макс. " +
        price(Math.max(...block));
    }
    cursor.style.left = (100 * i) / Math.max(1, h.length - 1) + "%";
    tip.style.left =
      Math.max(
        0,
        Math.min(
          box.width - tip.offsetWidth,
          p * box.width - tip.offsetWidth / 2,
        ),
      ) + "px";
  };
  plot.onpointerleave = () => {
    $("#tip").hidden = $("#cursor").hidden = true;
    zoomMarker = null;
  };
  if (zoomMarker !== null) {
    const box = plot.getBoundingClientRect();
    showPlotTip({ clientX: box.left + zoomMarker * box.width });
  }
}
function clock() {
  if (!D) return;
  const left = Math.ceil(D.updated + D.tick - Date.now() / 1000);
  $("#clock").classList.toggle("late", left <= 0);
  $("#clock").textContent =
    left > 0
      ? "Обновление через " +
        Math.floor(left / 60) +
        ":" +
        String(left % 60).padStart(2, "0")
      : "Ждём цену";
  if (left <= 0 && Date.now() - staleRefresh > 10000) {
    staleRefresh = Date.now();
    refresh();
  }
}
function modal(title, content) {
  dialog.innerHTML = `<div class="stack"><div class="line"><h2>${title}</h2>${action("close", icon("close"), "ghost")}</div>${content}</div>`;
  dialog.querySelector(".ghost").ariaLabel = "Закрыть";
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function offerChannelSubscription() {
  if (channelPromptShown) return;
  const promptKey = "elfi-channel-subscription-prompt-v1";
  try {
    if (localStorage.getItem(promptKey)) { channelPromptShown = true; return; }
    localStorage.setItem(promptKey, "shown");
  } catch {}
  channelPromptShown = true;
  modal(
    "Новости о боте",
    `<p>Подпишитесь на канал <b>@elfi_stocks</b> — там публикуются все новости и обновления о боте.</p>${action("subscribe", "Подписаться на канал", "primary")}${action("later", "Позже", "ghost")}`,
  );
}
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (el.hidden = true), 3000);
}
// Статический источник данных вместо POST к бэкенду.
// Берём только рыночные данные (цены, история, новости) из forecast.json;
// поля прогнозов (forecast/checkpoints/scenarios) не используем.
const DATA_URL =
  "https://elfi-forecast-api.alisik.workers.dev";
function toState(json) {
  const assets = (json.assets || []).map((a) => ({
    key: a.key,
    name: a.name,
    group: a.group,
    price: a.price,
    history: (a.history || []).map((p) => p.price),
    vol: (a.vol_pct || 0) / 100,
    growth: (a.change_pct || 0) / 100,
  }));
  const times = (json.assets?.[0]?.history || []).map((p) =>
    Math.floor(Date.parse(p.ts) / 1000),
  );
  let tick = 900;
  if (times.length > 1) {
    const diffs = [];
    for (let i = 1; i < times.length; i++) diffs.push(times[i] - times[i - 1]);
    diffs.sort((x, y) => x - y);
    tick = diffs[Math.floor(diffs.length / 2)] || 900;
  }
  const updated =
    Math.floor(Date.parse(json.generated_at) / 1000) || times.at(-1) || 0;
  return {
    assets,
    times,
    tick,
    updated,
    news: (json.news || []).map((n) => ({
      key: n.key,
      time: Math.floor(Date.parse(n.time) / 1000),
      text: n.text,
    })),
  };
}
async function request() {
  if (busy) return;
  busy = true;
  try {
    const res = await fetch(DATA_URL + "?t=" + Date.now(), {
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const json = await res.json();
    if (!res.ok) throw Error(json.error || "Не удалось обновить данные.");
    if (!dialog.open) {
      D = toState(json);
      render();
      offerChannelSubscription();
    }
  } catch (e) {
    const msg =
      e.name === "Error" ? e.message : "Связь прервалась. Обнови данные.";
    if (!D) {
      $("main").innerHTML =
        '<section class="stack"><h2>Биржа Мии</h2><p></p>' +
        action("retry", "Повторить", "primary") +
        "</section>";
      $("main p").textContent = msg;
      $("#clock").textContent = "Нет связи";
    } else toast(msg);
  } finally {
    busy = false;
  }
}
$("#help").innerHTML = icon("help");
$("#help").onclick = () =>
  modal(
    "Как играть",
    `<p>Это игровой рынок Мии. Общие цены меняются раз в 15 минут. График показывает последние котировки, свеча объединяет до четырёх шагов. Проведи по графику, чтобы посмотреть цену.</p>
<p>Выбери бумагу в списке котировок и период на графике. Новости выходят для всех одновременно.</p>`,
  );
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-cmd]");
  if (!button) return;
  const [cmd, arg] = button.dataset.cmd.split(":");
  if (cmd === "close") return dialog.close();
  if (busy) return;
  switch (cmd) {
    case "subscribe": {
      dialog.close();
      const channelUrl = "https://t.me/elfi_stocks";
      if (tg?.openTelegramLink) tg.openTelegramLink(channelUrl);
      else window.open(channelUrl, "_blank", "noopener,noreferrer");
      return;
    }
    case "later":
      dialog.close();
      return;
    case "retry":
      return request();
    case "more":
      showAllNews = !showAllNews;
      break;
    case "back":
      key = null;
      selectedNews = null;
      tab = "market";
      group = "all";
      break;
    case "tab":
      tab = arg;
      if (arg === "market") { key = null; selectedNews = null; }
      break;
    case "news": {
      selectedNews = D.news[Number(arg)];
      if (!selectedNews) return;
      key = selectedNews.key;
      viewHours = Math.min(hours, Math.max(D.tick / 3600, (asset().history.length - 1) * D.tick / 3600));
      viewOffsetHours = 0;
      tab = "market";
      group = "all";
      break;
    }
    case "group":
      group = arg;
      break;
    case "asset":
      zoomMarker = null;
      key = arg;
      selectedNews = null;
      viewHours = Math.min(hours, Math.max(D.tick / 3600, (asset().history.length - 1) * D.tick / 3600));
      viewOffsetHours = 0;
      tab = "market";
      if (group !== "all") group = asset().group;
      break;
    case "hours":
      zoomMarker = null;
      hours = Number(arg);
      viewHours = key ? Math.min(hours, Math.max(D.tick / 3600, (asset().history.length - 1) * D.tick / 3600)) : hours;
      viewOffsetHours = 0;
      break;
    case "chart":
      candles = !candles;
      break;
    default:
      return;
  }
  render();
  if (cmd === "tab" || cmd === "asset") {
    $("#toast").hidden = true;
    window.scrollTo(0, 0);
  }
});
tg?.BackButton?.show();
tg?.BackButton?.onClick(() => {
  if (dialog.open) dialog.close();
  else if (tab !== "market") {
    tab = "market";
    render();
  } else tg.close();
});
function refresh() {
  if (D && !document.hidden && !dialog.open) request();
}
let pendingAppUpdate = false;
const currentAssetVersions = () => ({
  script: new URL($("script[src*='js/app.js']")?.getAttribute("src") || "", location.href).searchParams.get("v"),
  style: new URL($("link[rel='stylesheet']")?.getAttribute("href") || "", location.href).searchParams.get("v"),
});
async function checkForAppUpdate() {
  if (document.hidden || busy) return;
  try {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("_version_check", Date.now());
    const response = await fetch(url, { cache: "no-store", headers: { "Cache-Control": "no-cache" } });
    if (!response.ok) return;
    const html = await response.text();
    const latest = new DOMParser().parseFromString(html, "text/html");
    const script = latest.querySelector("script[src*='js/app.js']")?.getAttribute("src");
    const style = latest.querySelector("link[rel='stylesheet']")?.getAttribute("href");
    if (!script || !style) return;
    const current = currentAssetVersions();
    const version = (value) => new URL(value, location.href).searchParams.get("v");
    if (version(script) !== current.script || version(style) !== current.style) {
      if (dialog.open) pendingAppUpdate = true;
      else location.reload();
    }
  } catch (error) {
    console.warn("Не удалось проверить обновления приложения", error);
  }
}
dialog.addEventListener("close", () => {
  if (pendingAppUpdate) location.reload();
});
document.addEventListener("visibilitychange", () => {
  refresh();
  if (!document.hidden) checkForAppUpdate();
});
window.addEventListener("focus", checkForAppUpdate);
tg?.onEvent?.("activated", checkForAppUpdate);
setInterval(clock, 1000);
setInterval(refresh, 30000);
setInterval(checkForAppUpdate, 60000);
request();
    
