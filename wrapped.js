/* «Итоги года» в стиле сторис. Подключается перед app.js (только объявления): пользуется state, TOPICS, ITEMS и помощниками.
   Считается всё на телефоне по state.days за год; место среди друзей — по таблице ru_scores. */
const WR_SLIDE_MS = 6500;
const WR_MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const WR_MONTHS_P = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];
const WR_MONTHS_G = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

/* В декабре и первой половине января показываем баннер на главной; итоги — за текущий (или прошлый, если январь) год */
function wrapYear() { const d = new Date(); return d.getMonth() === 0 && d.getDate() <= 20 ? d.getFullYear() - 1 : d.getFullYear(); }
function wrapSeason() { const d = new Date(); return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 20); }
function wrapDays(y) { return Object.entries(state.days).filter(([k]) => k.startsWith(y + "-")); }

function wrapStats(y) {
  const days = wrapDays(y);
  const n = days.reduce((a, [, d]) => a + (d.n || 0), 0), ok = days.reduce((a, [, d]) => a + (d.ok || 0), 0);
  const pts = days.reduce((a, [, d]) => a + (d.pts || 0), 0), sec = Math.round(days.reduce((a, [, d]) => a + (d.sec || 0), 0));
  const les = days.reduce((a, [, d]) => a + (d.les || 0), 0);
  const months = Array(12).fill(0), msec = Array(12).fill(0);
  for (const [k, d] of days) { const m = +k.slice(5, 7) - 1; months[m] += d.n || 0; msec[m] += d.sec || 0; }
  const topM = months.indexOf(Math.max(...months)), topSecM = msec.indexOf(Math.max(...msec));
  const bestDay = days.reduce((b, [k, d]) => (d.pts || 0) > (b ? b[1].pts : 0) ? [k, d] : b, null);
  // самая длинная серия за год
  let best = 0, cur = 0, prev = null;
  for (const [k, d] of days.sort((a, b) => a[0] < b[0] ? -1 : 1)) {
    if ((d.n || 0) < GOAL) { cur = 0; prev = null; continue; }
    const before = dayKey(new Date(new Date(k + "T12:00").getTime() - DAY));
    cur = prev === before ? cur + 1 : 1; prev = k; best = Math.max(best, cur);
  }
  // уроки по темам: с версии 38 копим по годам; до этого — общий счётчик (он весь пришёлся на первый год игры)
  const firstYear = Math.min(...Object.keys(state.days).map(k => +k.slice(0, 4)));
  const ly = (state.yl || {})[y] || {};
  const lessonsBy = firstYear >= y ? Object.assign({}, state.lessons, ...Object.keys(ly).map(id => ({ [id]: Math.max(ly[id], state.lessons[id] || 0) }))) : ly;
  const topics = TOPICS.map(t => {
    let tn = 0, tok = 0; for (const it of t.list) { const s = state.items[it.key]; if (s) { tn += s.n; tok += s.ok; } }
    return { t, les: lessonsBy[t.id] || 0, n: tn, acc: tn ? Math.round(tok / tn * 100) : 0 };
  }).filter(x => x.les || x.n).sort((a, b) => b.les - a.les || b.n - a.n);
  // слово-враг: больше всего ошибок, коротко записывается
  const foes = [...ITEMS.values()].map(it => ({ it, s: state.items[it.key] })).filter(x => x.s && x.s.bad >= 2)
    .map(x => ({ ...x, txt: correctText(x.it) })).filter(x => x.txt.length <= 26)
    .sort((a, b) => b.s.bad - a.s.bad || b.s.n - a.s.n).slice(0, 4);
  const learned = Object.values(state.items).filter(s => s.b >= 2).length;
  // время суток: по часам уроков (с версии 38) или по журналу последних ответов
  const hrs = Array(24).fill(0);
  const yh = (state.yh || {})[y];
  if (yh && yh.reduce((a, b) => a + b, 0) >= 5) yh.forEach((v, i) => hrs[i] = v);
  else for (const l of state.log || []) { const d = new Date(l.t); if (d.getFullYear() === y) hrs[d.getHours()]++; }
  const hsum = hrs.reduce((a, b) => a + b, 0) || 1;
  const share = (a, b) => { let s = 0; for (let h = a; h !== b; h = (h + 1) % 24) s += hrs[h]; return s / hsum; };
  const medals = Object.entries(state.medalAt || {}).filter(([id, t]) => MEDAL[id] && state.medals?.[id] && new Date(t).getFullYear() === y).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const perfect = (state.cnt?.night || 0) + (state.cnt?.morning || 0);
  return { y, days: days.length, n, ok, acc: n ? Math.round(ok / n * 100) : 0, pts, sec, les, months, topM, topSecM, bestDay, best, topics, foes, learned,
    night: share(22, 4), morning: share(5, 10), medals, perfect, blitz: state.blitzBest || 0, lvl: lvl().L };
}

function wrapPersona(S) {
  if (S.night >= .3) return ["Ночной грамотей", `${Math.round(S.night * 100)}% занятий — после 22:00. Пока все спят, ты ставишь запятые.`];
  if (S.morning >= .3) return ["Утренний отличник", `${Math.round(S.morning * 100)}% занятий — до 10 утра. Русский вместо кофе.`];
  if (S.acc >= 90 && S.n >= 200) return ["Перфекционист", `Точность ${S.acc}% на ${fmt(S.n)} ответах. Ошибкам тут неуютно.`];
  if (S.best >= 14) return ["Железная воля", `${S.best} ${plural(S.best, "день", "дня", "дней")} подряд без пропусков. Огонёк не гас.`];
  if (S.blitz >= 30) return ["Скорострел", `Рекорд блица — ${S.blitz} ${plural(S.blitz, "ответ", "ответа", "ответов")} за минуту. Думаешь быстрее, чем пишешь.`];
  if (S.topics.length >= 12) return ["Универсал", `Занятия в ${S.topics.length} темах из ${TOPICS.length}. Ни одно правило не ушло от тебя.`];
  return ["Упорный ученик", `${fmt(S.n)} ${plural(S.n, "ответ", "ответа", "ответов")} за год — шаг за шагом к ЕГЭ.`];
}

const wrHi = it => {
  const txt = correctText(it);
  if (it.kind === "stress") return [...txt].map(c => c !== c.toLowerCase() ? `<u>${esc(c)}</u>` : esc(c)).join("");
  if (it.kind === "choice") return esc(it.pre) + `<u>${esc(it.opts[0])}</u>` + esc(it.post);
  return esc(txt);
};

function wrapSlides(S) {
  const name = me.name || "Друг";
  const hrs = Math.round(S.sec / 360) / 10, timeBig = S.sec >= 3600 ? `${hrs >= 10 ? Math.round(hrs) : String(hrs).replace(".", ",")} ч` : `${Math.round(S.sec / 60)} мин`;
  const sl = [];
  sl.push(`<section class="wr-s wr-1"><div class="wr-k">Итоги года</div><div class="wr-h">${esc(name)}, твой ${S.y} в «Орфографе»</div><div class="wr-p">Посмотрим, как прошёл твой год с русским языком. Нажимай справа, чтобы листать.</div><div class="wr-deco">Ё</div></section>`);
  if (S.sec >= 60) sl.push(`<section class="wr-s wr-2"><div class="wr-k">Время</div><div class="wr-h">Время в учёбе</div><div class="wr-big">${S.sec >= 3600 && hrs >= 10 ? `<span data-num="${Math.round(hrs)}" data-suf=" ч">${timeBig}</span>` : S.sec < 3600 ? `<span data-num="${Math.round(S.sec / 60)}" data-suf=" мин">${timeBig}</span>` : timeBig}</div><div class="wr-p">Это <b>${fmt(Math.round(S.sec / 60))} ${plural(Math.round(S.sec / 60), "минута", "минуты", "минут")}</b>${S.sec >= 2400 ? ` — как ${fmt(Math.round(S.sec / 2400))} ${plural(Math.round(S.sec / 2400), "урок", "урока", "уроков")} русского в школе` : ""}. Больше всего — в ${WR_MONTHS_P[S.topSecM]}.</div></section>`);
  sl.push(`<section class="wr-s wr-3"><div class="wr-k">Ответы</div><div class="wr-h">Ответов за год</div><div class="wr-big"><span data-num="${S.n}">${fmt(S.n)}</span></div><div class="wr-p">${plural(S.n, "карточка", "карточки", "карточек")}, и <b><span data-num="${S.acc}" data-suf="%">${S.acc}%</span></b> из них — верно. Выучено <b>${fmt(S.learned)}</b> из ${fmt(ITEMS.size)} заданий.</div></section>`);
  if (S.topics.length) sl.push(`<section class="wr-s wr-4"><div class="wr-k">Твои топ-темы</div><div class="wr-h">Как топ-артисты, только темы</div><div class="wr-list">${S.topics.slice(0, 5).map((x, i) =>
    `<div class="wr-row" style="--d:${i}"><span class="wr-n">${i + 1}</span><div>${esc(x.t.name)}<small>${x.les ? `${x.les} ${plural(x.les, "урок", "урока", "уроков")} · ` : ""}точность ${x.acc}%</small></div></div>`).join("")}</div></section>`);
  if (S.foes.length) { const f = S.foes[0];
    sl.push(`<section class="wr-s wr-5"><div class="wr-k">Слово года</div><div class="wr-h">Больше всего крови тебе попортило</div><div class="wr-word">${wrHi(f.it)}</div><div class="wr-p"><b>${f.s.bad} ${plural(f.s.bad, "ошибка", "ошибки", "ошибок")}</b>${f.s.b >= 2 ? ", но в итоге слово сдалось: сейчас ты отвечаешь верно." : ". Оно всё ещё сопротивляется — ждёт тебя на повторении."}</div>${S.foes.length > 1 ? `<div class="wr-p wr-sm">Ещё в списке врагов: ${S.foes.slice(1).map(x => `<span class="wr-chip">${esc(x.txt)}</span>`).join("")}</div>` : ""}</section>`); }
  const mx = Math.max(...S.months) || 1;
  sl.push(`<section class="wr-s wr-6"><div class="wr-k">Твой ритм</div><div class="wr-h">Самый жаркий месяц — ${WR_MONTHS[S.topM]}</div><div class="wr-heat">${S.months.map((v, i) => `<div style="height:${Math.max(3, Math.round(v / mx * 100))}%;--d:${i}"${i === S.topM ? ' class="top"' : ""}></div>`).join("")}</div><div class="wr-heat wr-lab">${"яфмамииасонд".split("").map(c => `<span>${c}</span>`).join("")}</div>
    <div class="wr-p">${S.best ? `Самая длинная серия — <b>${S.best} ${plural(S.best, "день", "дня", "дней")} подряд</b>. ` : ""}${S.bestDay ? `Лучший день — ${+S.bestDay[0].slice(8)} ${WR_MONTHS_G[+S.bestDay[0].slice(5, 7) - 1]}: <b>${fmt(S.bestDay[1].pts)} ${plural(S.bestDay[1].pts, "очко", "очка", "очков")}</b>.` : ""} Всего ${S.days} ${plural(S.days, "день", "дня", "дней")} с занятиями.</div></section>`);
  const [pn, pd] = wrapPersona(S);
  sl.push(`<section class="wr-s wr-7"><div class="wr-k">Твой типаж</div><div class="wr-h">По стилю игры ты —</div><div class="wr-pers">${pn}</div><div class="wr-p">${pd}</div></section>`);
  sl.push(`<section class="wr-s wr-8"><div class="wr-k">Награды</div>${S.medals.length ? `<div class="wr-h">Медалей за год</div><div class="wr-big"><span data-num="${S.medals.length}">${S.medals.length}</span></div><div class="wr-p" style="margin-top:0">и <b>${S.lvl}-й уровень</b>` : `<div class="wr-h">Твой уровень</div><div class="wr-big"><span data-num="${S.lvl}">${S.lvl}</span></div><div class="wr-p" style="margin-top:0">Медали ещё впереди`}${S.blitz ? `. Рекорд блица — <b>${S.blitz} ${plural(S.blitz, "ответ", "ответа", "ответов")}</b> за минуту` : ""}.</div>${S.medals.length ? `<div class="wr-medals">${S.medals.slice(0, 6).map((id, i) => `<img style="--d:${i}" src="${medalImg(id, state.medals[id])}" alt="${esc(MEDAL[id].name)}">`).join("")}</div>` : ""}</section>`);
  if (me.name) sl.push(`<section class="wr-s wr-9" id="wrFr"><div class="wr-k">Среди друзей</div><div class="wr-h">Место по очкам за год</div><div class="wr-big wr-gold" id="wrPl">…</div><div class="wr-p" id="wrPt">Считаем очки друзей…</div></section>`);
  sl.push(`<section class="wr-s wr-10"><div class="wr-k">Итог</div><div class="wr-card"><div class="wr-k">Орфограф · ${S.y}</div><div class="wr-ttl">${esc(name)} — ${pn}</div>
    <div class="wr-g"><div><b>${timeBig}</b><small>время</small></div><div><b>${fmt(S.n)}</b><small>ответов</small></div><div><b>${S.acc}%</b><small>точность</small></div><div><b>${S.best} ${plural(S.best, "день", "дня", "дней")}</b><small>лучшая серия</small></div>
    <div><b>${S.topics[0] ? esc(S.topics[0].t.name) : "—"}</b><small>тема №1</small></div><div><b>${S.foes[0] ? esc(S.foes[0].txt) : "—"}</b><small>слово года</small></div></div></div>
    <div class="wr-btns"><button class="wr-btn" id="wrShare">Поделиться</button><button class="wr-btn gh" id="wrAgain">Ещё раз</button></div></section>`);
  return { html: sl.join(""), timeBig, pn };
}

async function wrapFriends(S) {
  const pl = document.getElementById("wrPl"), pt = document.getElementById("wrPt"); if (!pl) return;
  try {
    const rows = await api(`ru_scores?select=player_id,name,points&day=gte.${S.y}-01-01&day=lte.${S.y}-12-31&limit=20000`) || [];
    const by = new Map();
    for (const r of rows) { const p = by.get(r.player_id) || { id: r.player_id, pts: 0 }; p.pts += r.points; by.set(r.player_id, p); }
    const mine = by.get(me.id) || { id: me.id, pts: 0 }; mine.pts = Math.max(mine.pts, S.pts); by.set(me.id, mine);
    const list = [...by.values()].filter(p => p.pts > 0).sort((a, b) => b.pts - a.pts);
    const i = list.findIndex(p => p.id === me.id), place = i + 1;
    pl.textContent = place + "-й";
    pt.innerHTML = list.length < 2 ? "Пока ты один в рейтинге. Позови друзей — в следующем году будет с кем потягаться."
      : place === 1 ? `из ${list.length}. Ты лучший за год — отрыв от второго места <b>${fmt(list[0].pts - list[1].pts)} ${plural(list[0].pts - list[1].pts, "очко", "очка", "очков")}</b>.`
      : `из ${list.length}. До ${place === 2 ? "первого" : "следующего"} места не хватило <b>${fmt(list[i - 1].pts - list[i].pts)} ${plural(list[i - 1].pts - list[i].pts, "очка", "очков", "очков")}</b>.`;
  } catch { pl.textContent = "?"; pt.textContent = "Нет связи — место среди друзей посмотришь позже."; }
}

let WR = null;
function openWrapped(y = wrapYear()) {
  const S = wrapStats(y);
  const box = document.createElement("div"); box.className = "wr"; box.id = "wr";
  if (S.n < 20) {
    box.innerHTML = `<div class="wr-ph"><div class="wr-top"><span>Орфограф · Итоги ${y}</span><button class="wr-x" aria-label="Закрыть">✕</button></div><section class="wr-s wr-1 on"><div class="wr-k">Итоги года</div><div class="wr-h">Пока маловато данных</div><div class="wr-p">Реши хотя бы 20 заданий в ${y} году — и здесь появятся твои итоги.</div></section></div>`;
    document.body.appendChild(box); box.querySelector(".wr-x").onclick = closeWrapped; return;
  }
  const { html, timeBig, pn } = wrapSlides(S);
  box.innerHTML = `<div class="wr-ph" data-s="0"><div class="wr-bars"></div><div class="wr-top"><span>Орфограф · Итоги ${y}</span><button class="wr-x" aria-label="Закрыть">✕</button></div>${html}<div class="wr-tap wr-tl"></div><div class="wr-tap wr-tr"></div></div>`;
  document.body.appendChild(box);
  const slides = [...box.querySelectorAll(".wr-s")], bars = box.querySelector(".wr-bars");
  bars.innerHTML = slides.map(() => "<i><b></b></i>").join("");
  WR = { i: 0, tm: 0, slides, bars: [...bars.children], S, timeBig, pn, box };
  box.querySelector(".wr-x").onclick = closeWrapped;
  /* тап — листать, удержание — пауза, как в сторис */
  box.querySelectorAll(".wr-tap").forEach(el => {
    let hold = 0, held = false;
    el.addEventListener("pointerdown", () => { held = false; hold = setTimeout(() => { held = true; wrPause(true); }, 220); });
    const up = () => { clearTimeout(hold); if (held) wrPause(false); };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", up);
    el.addEventListener("click", () => { if (held) return; wrGo(WR.i + (el.classList.contains("wr-tl") ? -1 : 1)); });
  });
  box.querySelector("#wrShare").onclick = wrShare;
  box.querySelector("#wrAgain").onclick = () => wrGo(0);
  document.addEventListener("keydown", wrKey);
  wrGo(0); wrapFriends(S);
  prefs.wrapSeen = y; savePrefs();
}
function wrKey(e) { if (!WR) return; if (e.key === "ArrowRight") wrGo(WR.i + 1); if (e.key === "ArrowLeft") wrGo(WR.i - 1); if (e.key === "Escape") closeWrapped(); }
function wrGo(n) {
  const W = WR; n = Math.max(0, Math.min(W.slides.length - 1, n));
  const back = n < W.i; W.i = n;
  W.slides.forEach((s, k) => { s.classList.toggle("on", k === n); s.classList.toggle("past", k < n); s.classList.toggle("back", back && k === n); });
  W.bars.forEach((b, k) => { b.className = k < n ? "done" : ""; });
  void W.bars[n].offsetWidth; W.bars[n].className = "on";
  W.box.querySelector(".wr-ph").dataset.s = n;
  wrCount(W.slides[n]);
  W.left = WR_SLIDE_MS; wrArm();
}
function wrArm() { const W = WR; clearTimeout(W.tm); W.t0 = Date.now(); if (W.i < W.slides.length - 1) W.tm = setTimeout(() => wrGo(W.i + 1), W.left); }
function wrPause(on) {
  const W = WR; if (!W || W.paused === on) return; W.paused = on; W.box.classList.toggle("paused", on);
  if (on) { clearTimeout(W.tm); W.left -= Date.now() - W.t0; } else wrArm();
}
/* числа «набегают» от нуля */
function wrCount(sl) {
  sl.querySelectorAll("[data-num]").forEach(el => {
    const to = +el.dataset.num, suf = el.dataset.suf || "", t0 = performance.now(), dur = 1400, delay = 350;
    el.textContent = fmt(0) + suf;
    const step = now => { if (!sl.classList.contains("on")) return; const p = Math.min(1, Math.max(0, (now - t0 - delay) / dur)), e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(Math.round(to * e)) + suf; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function closeWrapped() { if (WR) clearTimeout(WR.tm); WR = null; document.removeEventListener("keydown", wrKey); const b = document.getElementById("wr"); if (!b) return; b.classList.add("out"); setTimeout(() => { b.remove(); render(); }, 380); }

/* Картинка 1080×1920 для сторис */
async function wrShare() {
  const { S, timeBig, pn } = WR;
  try { await Promise.all(["800 60px Unbounded", "700 40px 'Golos Text'", "700 60px Lora"].map(f => document.fonts.load(f))); } catch {}
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 1080, 1920); g.addColorStop(0, "#6d28d9"); g.addColorStop(1, "#2E6BFF"); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  x.globalAlpha = .12; x.fillStyle = "#fff"; x.font = "700 900px Lora"; x.fillText("Ё", 520, 1900); x.globalAlpha = 1;
  const fit = (t, max, size, w) => { let s = size; do { x.font = `${w} ${s}px ${w === 800 ? "Unbounded" : "'Golos Text'"}`; s -= 2; } while (x.measureText(t).width > max && s > 20); };
  x.fillStyle = "#fff"; x.font = "700 40px 'Golos Text'"; x.fillText(`ОРФОГРАФ · ИТОГИ ${S.y}`, 90, 200);
  fit(me.name || "Мой год", 900, 96, 800); x.fillText(me.name || "Мой год", 90, 330);
  x.fillStyle = "#FFD84D"; fit(pn, 900, 72, 800); x.fillText(pn, 90, 440);
  x.fillStyle = "#fff"; const r = 44, X = 70, Y = 540, W = 940, H = 1060;
  x.beginPath(); x.roundRect ? x.roundRect(X, Y, W, H, r) : x.rect(X, Y, W, H); x.fill();
  const cells = [[timeBig, "время"], [fmt(S.n), "ответов"], [S.acc + "%", "точность"], [`${S.best} ${plural(S.best, "день", "дня", "дней")}`, "лучшая серия"], [S.topics[0] ? S.topics[0].t.name : "—", "тема №1"], [S.foes[0] ? S.foes[0].txt : "—", "слово года"]];
  cells.forEach(([v, l], i) => {
    const cx = X + 60 + (i % 2) * 450, cy = Y + 150 + Math.floor(i / 2) * 320;
    x.fillStyle = "#111"; fit(String(v), 400, 72, 800); x.fillText(String(v), cx, cy);
    x.fillStyle = "#777"; x.font = "600 36px 'Golos Text'"; x.fillText(l, cx, cy + 60);
  });
  x.fillStyle = "#fff"; x.font = "700 40px 'Golos Text'"; x.fillText("Готовлюсь к ЕГЭ по русскому в «Орфографе»", 90, 1760);
  const blob = await new Promise(res => c.toBlob(res, "image/png"));
  const file = new File([blob], `orfograf-${S.y}.png`, { type: "image/png" });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: `Мои итоги ${S.y}` }); return; } } catch (e) { if (e.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast("Картинка сохранена");
}

/* Точки входа: баннер на главной (декабрь — середина января) и карточка в профиле */
function wrapBannerHTML(profile) {
  const y = wrapYear();
  if (!profile && !wrapSeason()) return "";
  if (wrapDays(y).reduce((a, [, d]) => a + (d.n || 0), 0) < 20) return "";
  return `<button class="wrb" data-wrap="1"><span class="wrb-y">${y}</span><span class="wrb-t"><b>Итоги ${y}</b><small>${prefs.wrapSeen === y ? "Пересмотреть свой год в «Орфографе»" : "Твой год в «Орфографе» — время, темы, слово года"}</small></span><i>›</i></button>`;
}
function bindWrap(root) { root.querySelectorAll("[data-wrap]").forEach(b => b.onclick = () => openWrapped()); }
