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
  tg.setHeaderColor("#0b0d12");
  tg.setBackgroundColor("#0b0d12");
}
const icons = {
  market: "M3 19V5m0 14h18M6 14l5-5 4 3 6-7m-5 0h5v5",
  bag: "M3 8h18v12H3zM4 8V5l13-2v5m4 4h-6v4h6",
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
  money = (v) => num(v) + " $",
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
const line = (a, b) =>
  `<div class="line"><span class="dim">${a}</span><b>${b}</b></div>`;
const seg = (map, current, cmd, cls = "seg") =>
  `<div class="${cls}">${Object.entries(map)
    .map(([k, v]) => action(cmd + ":" + k, v, k == current ? "on" : ""))
    .join("")}</div>`;
let D,
  tab = "market",
  key = "mia",
  group = "all",
  hours = 24,
  candles = false,
  busy = false,
  timer,
  confirmAction;
const asset = (k = key) => D.assets.find((a) => a.key === k),
  delta = (h) => h.at(-1) / h[0] - 1;
function series(a) {
  const h = [...a.history];
  h[h.length - 1] = a.price;
  return h.slice(-1 - (hours * 3600) / D.tick);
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
  const color = delta(h) < 0 ? "#ff7988" : "#57e7b0";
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
        const paint = c >= o ? "#57e7b0" : "#ff7988";
        body += `<path stroke="${paint}" stroke-width="2" d="M${cx} ${y(Math.max(...block))}V${y(Math.min(...block))}"/><rect x="${cx - w / 2}" y="${Math.min(y(o), y(c))}" width="${w}" height="${Math.max(2, Math.abs(y(o) - y(c)))}" rx="2" fill="${paint}"/>`;
      }
    } else {
      body += `<defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".29"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${path}V200H3Z" fill="url(#wash)"/><circle cx="${x(h.length - 1)}" cy="${y(h.at(-1))}" r="6" fill="${color}"/>`;
    }
    body =
      [16, 72, 128, 184]
        .map(
          (v) =>
            `<path d="M0 ${v}H600" stroke="#333741" stroke-dasharray="5 6"/>`,
        )
        .join("") + body;
  }
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${body}</svg>`;
}
function identity(a, caption) {
  return `<div class="row">${coin(a.key)}<div>${a.name}<small>${caption}</small></div></div>`;
}
function market() {
  const a = asset(),
    h = series(a),
    v = delta(h),
    count = h.length - 1,
    span = (count * D.tick) / 3600;
  const watch = D.assets
    .filter((b) => group === "all" || b.group === group)
    .map((b) => {
      const data = series(b),
        d = delta(data);
      return action(
        "asset:" + b.key,
        identity(b, b.key.toUpperCase()) +
          graph(data, true) +
          `<div class="right">${price(b.price)} $<small class="${tone(d)}">${pct(d)}</small></div>`,
        "instrument" + (b.key === key ? " active" : ""),
      );
    })
    .join("");
  return `<div class="grid"><div><section class="hero stack">
 <div class="line"><h2>${identity(a, a.key.toUpperCase() + " / $")}</h2><span class="mini">${groups[a.group].toUpperCase()}</span></div>
 <div class="line"><h1>${price(a.price)} $</h1><span class="badge ${tone(v)}">${pct(v)}</span></div>
 <div id="plot">${graph(h)}<div hidden id="cursor"></div><div hidden id="tip"></div></div>
 <div class="line"><small>Мин. ${price(Math.min(...h))}</small><small>${span ? "≈ " + num(span) + " ч" : "Первая цена"}</small><small>Макс. ${price(Math.max(...h))}</small></div>
 <div class="line">${seg({ 1: "1 ч", 6: "6 ч", 12: "12 ч", 24: "24 ч" }, hours, "hours")}
 ${action("chart", icon(candles ? "market" : "candle"), "ghost")}</div>
 <div class="pair">${action("buy", "Купить", "buy")}${action("sell", "Продать", "sell", !a.units)}</div>
 ${a.units ? line("В портфеле • " + num(a.units, 5) + " шт.", money(Math.floor(a.units * a.price))) : line("Доступно", money(Math.max(0, Math.min(D.balance, D.limit - D.cost))))}
 </section>
 </div><section class="watch"><div class="line"><h2>Котировки</h2><small>за период</small></div>${seg(groups, group, "group", "filter")}${watch}</section></div>
 <section class="stack"><h3>${a.name} • о бумаге</h3>
 <p>${a.vol ? "Обычный размах за день около " + num(a.vol * 100) + "%. Новости могут резко изменить цену." : "Вклад растёт с каждым обновлением. Комиссии нет."} Типичный рост за сутки до комиссий ${pct(a.growth)}.</p>
 ${line("Покупка / продажа", num(a.buyFee * 100) + "% / " + num(a.sellFee * 100) + "%")}
 ${a.hours && a.vol ? line("Через " + a.hours + " ч продажа за", num(D.longFee * 100) + "%") : ""}</section>`;
}
function portfolio() {
  const positions = D.assets.filter((a) => a.units),
    orders = Object.values(D.orders || {}),
    gain = D.value - D.cost;
  const orderLabel = (o) =>
    o.side === "buy"
      ? "Покупка • " + money(o.amount)
      : "Продажа • " + o.amount + "%";
  return `<div class="grid"><div><section class="hero stack"><span class="dim">Стоимость портфеля</span>
 <h1>${money(D.value)}</h1><div class="${tone(gain)}">${gain > 0 ? "+" : ""}${money(gain)} ${D.cost ? "(" + pct(gain / D.cost) + ")" : ""} до продажи</div>
 <div class="bar">${positions.map((a) => `<i style="background:${colors[a.key]};width:${(100 * a.units * a.price) / Math.max(D.value, 1)}%"></i>`).join("")}</div>
 ${line("Баланс с картой", money(D.balance))}${line("Вложено • ур. " + D.level, money(D.cost) + " / " + money(D.limit))}</section>
 <section><h2>Мои бумаги</h2>${
   positions
     .map((a) => {
 const profit = Math.floor(a.units * a.price) - a.cost;
 return action(
   "asset:" + a.key,
   identity(
     a,
     num(a.units, 5) + " шт. • ср. " + price(a.cost / a.units),
   ) +
     `<div class="right">${money(Math.floor(a.units * a.price))}<small class="${tone(profit)}">${profit > 0 ? "+" : ""}${money(profit)}</small></div>`,
   "line item ghost full",
 );
     })
     .join("") ||
   '<p class="item">Пока пусто. Выбери первую бумагу на рынке.</p>'
 }</section>
 <section><h2>Заявки • ${orders.length}</h2>${orders.map((o) => `<div class="line item"><div><b>${asset(o.key).name}• ${price(o.target)}$</b><small>${orderLabel(o)}<br>до ${time(o.expires, true)}</small></div>${action("cancel:" + o.key, "Отменить")}</div>`).join("") || '<p class="item">Открытых заявок нет.</p>'}</section></div>
 <section><h2>История сделок</h2>${(D.log || []).map((o) => `<div class="item"><div class="line"><b>${asset(o.key).name}</b><small>${time(o.time, true)}</small></div><div class="line"><span>${orderLabel(o)}</span><b class="${o.side === "buy" ? "neg" : "pos"}">${o.status ? "" : (o.side === "buy" ? "-" : "+") + money(o.money)}</b></div><small>${o.status || num(o.units, 6) + " шт. по " + price(o.price) + " $ • сбор " + money(o.fee)}</small></div>`).join("") || '<p class="item">Здесь появятся сделки из терминала.</p>'}</section></div>`;
}
let pick = "mia";
function pulse() {
  const ranked = D.assets
    .filter((a) => a.vol)
    .map((a) => ({ ...a, d: delta(a.history) }))
    .sort((a, b) => b.d - a.d);
  const growing = ranked.filter((a) => a.d > 0).length,
    falling = ranked.filter((a) => a.d < 0).length;
  return `<section class="stack"><h2>Пульс рынка</h2>
 <div class="line"><b class="pos">Растут ↑ ${growing}</b><b class="neg">Падают ↓ ${falling}</b></div>
 <div class="bar"><i style="width:${(100 * growing) / ranked.length}%;background:var(--green)"></i><i style="margin-left:auto;width:${(100 * falling) / ranked.length}%;background:var(--red)"></i></div>
 ${[ranked[0], ranked.at(-1)].map((a, i) => action("asset:" + a.key, identity(a, i ? "Худший результат" : "Лучший результат") + `<span class="badge ${tone(a.d)}">${pct(a.d)}</span>`, "line full item ghost")).join("")}
 <small>За последние ${num(((ranked[0].history.length - 1) * D.tick) / 3600)} ч • без вклада</small></section>`;
}
function feed() {
  const f = D.forecast,
    last = D.last,
    wait = D.next > Date.now() / 1000;
  let form =
    "<p>Устройся журналистом, чтобы делать прогнозы и зарабатывать на точных попаданиях.</p>";
  if (D.journalist) {
    form = `<p>Куда пойдёт цена за ${D.horizon} обновления? За точный прогноз получишь ${money(D.reward)}. Одна попытка в ${D.cooldown / 3600} ч. Сохрани профессию до проверки.</p>`;
    if (f)
      form +=
        line(
          asset(f.key).name + " от " + price(f.price) + " $",
          f.up ? "Рост ↑" : "Падение ↓",
        ) + line("Осталось обновлений", f.left);
    else if (wait) form += line("Следующий прогноз", time(D.next, true));
    else
      form += `<select aria-label="Бумага для прогноза" id="pick">${D.assets
        .filter((a) => a.vol)
        .map(
          (a) =>
            `<option value="${a.key}"${pick === a.key ? "selected" : ""}>${a.name}• ${price(a.price)}$</option>`,
        )
        .join(
          "",
        )}</select><div class="pair">${action("up", "Рост ↑", "buy")}${action("down", "Падение ↓", "sell")}</div>`;
  }
  return `<div class="grid"><div><section class="hero stack"><div class="line"><h2>Редакция</h2><span class="badge" style="color:var(--accent);background:#bb99ff19">Журналист</span></div>${form}
 ${last ? line("Точных прогнозов", (D.hits || 0) + " из " + D.total) + `<p>Последний • ${asset(last.key).name}${last.up ? "↑" : "↓"}<br>${price(last.price)}→ ${price(last.end)}$ • ${last.hit ? "+" + money(D.reward) : "Без гонорара"}</p>` : ""}</section>
 ${pulse()}</div><section><h2>Новости рынка</h2>${D.news.map((n) => action("asset:" + n.key, `<small>${time(n.time, true)}• ${asset(n.key).name}</small>${n.text}`, "item ghost full")).join("") || '<p class="item">Новостей пока нет. Сюда попадают события после изменения цены.</p>'}</section></div>`;
}
function render() {
  $("main").innerHTML = { market, bag: portfolio, feed }[tab]();
  $("nav").hidden = false;
  $("nav").innerHTML = Object.entries({
    market: "Рынок",
    bag: "Портфель",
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
  plot.onpointermove = plot.onpointerdown = (e) => {
    const box = plot.getBoundingClientRect(),
      h = series(asset()),
      p = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
      i = Math.round(p * (h.length - 1));
    const tip = $("#tip"),
      cursor = $("#cursor");
    tip.hidden = cursor.hidden = false;
    tip.textContent =
      time(
        D.times.at(i - h.length) ??
          D.updated - (h.length - 1 - i) * D.tick,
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
  plot.onpointerleave = plot.onpointercancel = () => {
    $("#tip").hidden = $("#cursor").hidden = true;
  };
}
function clock() {
  if (!D) return;
  const left = Math.ceil(D.updated + D.tick - Date.now() / 1000);
  $("#clock").classList.toggle("late", left <= 0);
  $("#clock").textContent =
    left > 0
      ? "Тик " +
        Math.floor(left / 60) +
        ":" +
        String(left % 60).padStart(2, "0")
      : "Ждём цену";
}
function modal(title, content) {
  dialog.innerHTML = `<div class="stack"><div class="line"><h2>${title}</h2>${action("close", icon("close"), "ghost")}</div>${content}</div>`;
  dialog.querySelector(".ghost").ariaLabel = "Закрыть";
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function ticket(side, limit = false) {
  const a = asset(),
    buy = side === "buy",
    max = buy ? Math.max(0, Math.min(D.balance, D.limit - D.cost)) : 100;
  const fee = buy ? a.buyFee : a.sellFee;
  modal(
    (buy ? "Купить" : "Продать") + " • " + a.name,
    seg(
      { now: "По рынку", limit: "Лимитная" },
      limit ? "limit" : "now",
      "type",
    ) +
      line(
        buy ? "Доступно" : "В портфеле",
        buy ? money(max) : num(a.units, 6) + " шт.",
      ) +
      (limit
        ? `<label>Цена заявки, $ • сейчас ${price(a.price)}<input id="target" inputmode="decimal" placeholder="${buy ? "Ниже" : "Выше"} текущей"></label>`
        : "") +
      `<label>${buy ? "Сумма с комиссией, $" : "Доля позиции, %"}<input id="amount" inputmode="numeric" placeholder="${buy ? "От " + D.minimum : "От 1 до 100"}"></label>
 <div class="pair">${[25, 50, 75, 100].map((v) => action("part:" + v, v + "%")).join("")}</div>
 <div id="calc" class="stack"></div>${action("review", "Проверить", buy ? "buy" : "sell solid", true)}`,
  );
  const amount = $("#amount"),
    target = $("#target"),
    review = $('[data-cmd="review"]');
  function calculate() {
    const n = Number(amount.value),
      q = limit ? Number(target.value.replace(",", ".")) : a.price;
    const gross = buy
        ? n
        : (n === 100 ? a.units : (a.units * n) / 100) * q,
      charge = fee ? Math.max(1, Math.floor(gross * fee)) : 0;
    const result = buy ? (n - charge) / q : Math.floor(gross) - charge;
    const valid =
      Number.isInteger(n) &&
      n >= (buy ? D.minimum : 1) &&
      n <= max &&
      q > 0 &&
      q <= 1e9 &&
      result > 0 &&
      (!limit || (buy ? q < a.price : q > a.price));
    review.disabled = !valid;
    $("#calc").innerHTML =
      line(
        "Комиссия " + num(fee * 100) + "%",
        valid ? money(charge) : "…",
      ) +
      line(
        "Получишь ≈",
        valid ? (buy ? num(result, 6) + " шт." : money(result)) : "…",
      ) +
      (limit
        ? `<p>На ${D.ttl / 3600} ч, без резерва. При достижении цены или лучше проверим баланс, позицию и лимит. Доля берётся на момент продажи.</p>`
        : "");
    review.onclick = () =>
      confirmTrade(
        { key, action: side, amount: n, target: limit ? q : null },
        (buy ? "Купить на " + money(n) : "Продать " + n + "%") +
          " • " +
          a.name,
        line(limit ? "Цена заявки" : "Цена", price(q) + " $") +
          $("#calc").innerHTML,
      );
  }
  amount.oninput = calculate;
  if (target) target.oninput = calculate;
  for (const b of dialog.querySelectorAll("[data-cmd]")) {
    const [cmd, arg] = b.dataset.cmd.split(":");
    if (cmd === "part")
      b.onclick = () => {
        amount.value = Math.floor((max * arg) / 100);
        calculate();
      };
    if (cmd === "type") b.onclick = () => ticket(side, arg === "limit");
  }
  calculate();
}
function confirmTrade(data, title, info) {
  confirmAction = { ...data, revision: D.revision };
  modal(title, info + action("confirm", "Подтвердить", "primary"));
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
  "https://raw.githubusercontent.com/AIisik/elfi-miniapp-data/main/data/forecast.json";
function toState(json) {
  const assets = (json.assets || []).map((a) => ({
    key: a.key,
    name: a.name,
    group: a.group,
    price: a.price,
    history: (a.history || []).map((p) => p.price),
    units: 0,
    cost: 0,
    buyFee: 0,
    sellFee: 0,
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
    balance: 0,
    cost: 0,
    value: 0,
    limit: 0,
    level: 0,
    minimum: 1,
    longFee: 0,
    ttl: 86400,
    revision: updated,
    orders: {},
    log: [],
    forecast: null,
    last: null,
    journalist: false,
    horizon: json.horizon_hours || 0,
    cooldown: 0,
    reward: 0,
    next: 0,
    hits: 0,
    total: 0,
    news: (json.news || []).map((n) => ({
      key: n.key,
      time: Math.floor(Date.parse(n.time) / 1000),
      text: n.text,
    })),
  };
}
async function request(payload = { action: "state" }) {
  if (busy) return;
  busy = true;
  const write = payload.action !== "state";
  if (write) dialog.close();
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
    }
    if (write) {
      if (tg?.isVersionAtLeast("6.1"))
        tg.HapticFeedback?.notificationOccurred("success");
      toast(
        payload.action === "cancel"
          ? "Заявка отменена"
          : payload.target
            ? "Заявка в портфеле"
            : payload.amount
              ? "Сделка исполнена"
              : "Прогноз принят",
      );
    }
  } catch (e) {
    const msg =
      e.name === "Error"
        ? e.message
        : write
          ? "Нет ответа. Проверь историю в портфеле."
          : "Связь прервалась. Обнови данные.";
    if (!D) {
      $("main").innerHTML =
        '<section class="stack"><h2>Биржа Мии</h2><p></p>' +
        action("retry", "Повторить", "primary") +
        "</section>";
      $("main p").textContent = msg;
      $("#clock").textContent = "Нет связи";
    } else toast(msg);
    if (write) setTimeout(() => request(), 450);
  } finally {
    busy = false;
  }
}
$("#help").innerHTML = icon("help");
$("#help").onclick = () =>
  modal(
    "Как играть",
    `<p>Это игровой рынок Мии. Общие цены меняются раз в 15 минут. График показывает последние котировки, свеча объединяет до четырёх шагов. Проведи по графику, чтобы посмотреть цену.</p>
<p>Покупка идёт за наличные, затем с карты. Лимит зависит от карьеры. Комиссия уже в сумме, при продаже деньги округляются вниз. Портфель показывает результат до продажи.</p>
<p>Лимитная заявка действует сутки, по одной на бумагу. Проверяем её при обновлении цены. Если не хватит денег, бумаг или лимита, она закроется без сделки. Итог смотри в портфеле.</p>
<p>Журналист делает прогнозы в ленте. Новости выходят для всех одновременно.</p>`,
  );
document.addEventListener("change", (e) => {
  if (e.target.id === "pick") pick = e.target.value;
});
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-cmd]");
  if (!button) return;
  const [cmd, arg] = button.dataset.cmd.split(":");
  if (cmd === "close") return dialog.close();
  if (busy) return;
  switch (cmd) {
    case "retry":
      return request();
    case "tab":
      tab = arg;
      break;
    case "group":
      group = arg;
      break;
    case "asset":
      key = arg;
      tab = "market";
      if (group !== "all") group = asset().group;
      break;
    case "hours":
      hours = Number(arg);
      break;
    case "chart":
      candles = !candles;
      break;
    case "buy":
    case "sell":
      return ticket(cmd);
    case "cancel":
      return confirmTrade(
        { action: cmd, key: arg },
        "Отменить заявку?",
        line(asset(arg).name, price(D.orders[arg].target) + " $"),
      );
    case "up":
    case "down":
      return confirmTrade(
        { action: cmd, key: pick },
        asset(pick).name + " • " + (cmd === "up" ? "рост" : "падение"),
        "<p>После подтверждения изменить прогноз нельзя.</p>",
      );
    case "confirm":
      return request(confirmAction);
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
document.addEventListener("visibilitychange", refresh);
setInterval(clock, 1000);
setInterval(refresh, 30000);
request();
    
