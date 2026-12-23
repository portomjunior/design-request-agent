import { checkBrief, fieldsFor } from "./lib/brief.js";
import { prioritize } from "./lib/priority.js";

const ICONS = {
  "social-post": "💬", video: "🎬", deck: "📊", "one-pager": "📄", image: "🖼️",
  screen: "📱", "ux-flow": "🧭", "new-product": "💡", "landing-page": "🌐", other: "✳️",
};
const $ = (s) => document.querySelector(s);
const today = new Date().toISOString().slice(0, 10);
const config = await (await fetch("lib/brief.config.json")).json();

let type = null;
const brief = { impact: "internal" };

// 1. Type cards, built from the config: change the config, the form follows.
for (const [key, t] of Object.entries(config.requestTypes)) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "type";
  b.setAttribute("role", "radio");
  b.setAttribute("aria-checked", "false");
  b.dataset.type = key;
  const n = fieldsFor(key, config).filter((f) => !f.optional).length;
  b.innerHTML = `<span class="ic">${ICONS[key] ?? "◆"}</span><span class="tl"></span><span class="ct">${n} questions</span>`;
  b.querySelector(".tl").textContent = t.label;
  b.addEventListener("click", () => pick(key));
  $("#types").append(b);
}

function pick(key) {
  type = key;
  brief.type = key;
  for (const b of document.querySelectorAll(".type")) b.setAttribute("aria-checked", String(b.dataset.type === key));
  renderFields();
  $("#form").hidden = false;
  $("#side").hidden = false;
  history.replaceState(null, "", `#${key}`);
  update();
  if (matchMedia("(max-width:900px)").matches) $("#form").scrollIntoView({ behavior: "smooth", block: "start" });
}

// 2. Fields for the chosen type: common fields first, then the type's own.
function renderFields() {
  const box = $("#fields");
  box.replaceChildren();
  for (const f of fieldsFor(type, config)) {
    const wrap = document.createElement("div");
    wrap.className = "field";
    wrap.dataset.key = f.key;
    const id = `f-${f.key}`;
    wrap.innerHTML = `<label for="${id}"><span class="lb"></span>${f.optional ? '<span class="opt">optional</span>' : ""}<span class="tick" aria-hidden="true">✓</span></label><p class="q"></p>`;
    wrap.querySelector(".lb").textContent = f.label;
    wrap.querySelector(".q").textContent = f.question;

    let input;
    if (f.type === "choice") {
      input = document.createElement("div");
      input.className = "seg";
      input.id = id;
      for (const o of f.options) {
        const ob = document.createElement("button");
        ob.type = "button";
        ob.textContent = o;
        ob.classList.toggle("on", brief[f.key] === o);
        ob.addEventListener("click", () => {
          brief[f.key] = o;
          for (const x of input.children) x.classList.toggle("on", x === ob);
          update();
        });
        input.append(ob);
      }
    } else {
      const long = f.type === "links" || (f.minWords ?? 0) >= 6;
      input = document.createElement(long ? "textarea" : "input");
      if (!long) input.type = f.type === "date" ? "date" : "text";
      if (f.type === "date") input.min = today;
      if (f.type === "links") input.placeholder = "https://...";
      input.id = id;
      input.value = brief[f.key] ?? "";
      input.addEventListener("input", () => { brief[f.key] = input.value; update(); });
      input.addEventListener("blur", () => wrap.classList.add("touched"));
    }
    wrap.append(input);
    const err = document.createElement("p");
    err.className = "err";
    wrap.append(err);
    box.append(wrap);
  }
}

for (const b of document.querySelectorAll("#f-impact button")) {
  b.addEventListener("click", () => {
    brief.impact = b.dataset.v;
    for (const x of document.querySelectorAll("#f-impact button")) x.classList.toggle("on", x === b);
    update();
  });
}

const REASONS = {
  missing: "Missing", "too vague": "Too vague, please be specific", "too short": "A bit short, add a few words",
  "not a date": "Please pick a date", "in the past": "This date is in the past", "no link": "Add at least one link",
  "not one of the options": "Pick one of the options",
};

// 3. Live check with the agent's own rules.
function update() {
  const r = checkBrief(brief, config, { today });
  const byKey = Object.fromEntries(r.missing.map((m) => [m.key, m]));
  for (const wrap of document.querySelectorAll(".field[data-key]")) {
    const m = byKey[wrap.dataset.key];
    const has = brief[wrap.dataset.key] != null && String(brief[wrap.dataset.key]).trim() !== "";
    wrap.classList.toggle("good", has && !m);
    const showErr = m && has && m.reason !== "missing" && wrap.classList.contains("touched");
    wrap.classList.toggle("bad", Boolean(showErr));
    wrap.querySelector(".err").textContent = showErr ? REASONS[m.reason] ?? m.reason : "";
  }
  const pct = Math.round(r.score * 100);
  $("#pct").textContent = `${pct}%`;
  $("#ring").style.strokeDashoffset = String(326.7 * (1 - r.score));
  $(".card").classList.toggle("done", r.complete);
  const required = r.missing.filter((m) => !fieldsFor(type, config).find((f) => f.key === m.key)?.optional);
  $("#status").textContent = r.complete ? "Ready for the design team" : `${required.length} thing${required.length === 1 ? "" : "s"} left`;
  $("#send").disabled = !r.complete;

  const prio = $("#prio");
  if (brief.deadline && !byKey.deadline) {
    const p = prioritize(brief, config, { today });
    prio.hidden = false;
    prio.innerHTML = `<b class="${p.level}">${p.level}</b><span>${p.reasons.join(" · ")}</span>`;
  } else prio.hidden = true;

  const list = $("#missing");
  list.replaceChildren();
  for (const m of required) {
    const li = document.createElement("li");
    li.innerHTML = "<span><b></b> <span class='rs'></span></span>";
    li.querySelector("b").textContent = m.label;
    li.querySelector(".rs").textContent = `· ${(REASONS[m.reason] ?? m.reason).toLowerCase()}`;
    li.addEventListener("click", () => {
      const el = document.getElementById(`f-${m.key}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      (el?.querySelector?.("button") ?? el)?.focus({ preventScroll: true });
    });
    list.append(li);
  }
}

// 4. Output: a readable message for Slack or Teams, or JSON for the agent.
function asText() {
  const t = config.requestTypes[type];
  const p = prioritize(brief, config, { today });
  const lines = [`*Design request: ${brief.title}*`, `Type: ${t.label} · Priority: ${p.level} (${p.reasons.join(", ")})`, ""];
  for (const f of fieldsFor(type, config)) if (brief[f.key]) lines.push(`*${f.label}:* ${brief[f.key]}`);
  return lines.join("\n");
}
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); } catch { prompt("Copy:", text); return; }
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 1800);
}
$("#send").addEventListener("click", () => copy(asText(), "Brief copied. Paste it in your design channel."));
$("#json").addEventListener("click", () => copy(JSON.stringify(brief, null, 2), "JSON copied. Run it with npm run check."));

const fromHash = location.hash.slice(1);
if (config.requestTypes[fromHash]) pick(fromHash);
