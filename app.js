const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog"),
  nav = $("nav"),
  error = $("aside"),
  now = Date.now,
  uid = () => crypto.randomUUID(),
  clone = structuredClone;
const esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  nice = (s) => s.replaceAll("_", " "),
  join = (a, f) => a.map(f).join(""),
  days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  date = (t = now()) =>
    new Date(t).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }),
  stamp = (t) => new Date(t).toLocaleString(),
  secs = (n) =>
    Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
const paths = {
  Today: "M3 10L12 3L21 10V21H15V14H9V21H3Z",
  Plan: "M3 6H21V21H3Z M7 3V8M17 3V8M3 11H21M8 16H10M14 16H16",
  Progress: "M4 20V13M11 20V4M18 20V9",
  Settings: "M4 7H8M12 7H20M4 17H12M16 17H20M8 4H12V10H8ZM12 14H16V20H12Z",
  next: "M9 6L15 12L9 18",
  go: "M4 12H20M13 5L20 12L13 19",
  play: "M7 4L20 12L7 20Z",
};
const icon = (k) =>
  '<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>';
let oneDay = {},
  actions = [],
  events = [],
  P,
  E,
  G,
  db,
  S,
  page = "Today",
  tab = "A",
  type,
  d,
  i,
  j,
  r,
  editing = false,
  ready = "Checking offline…",
  reg,
  pending,
  review,
  guide,
  phase = 0,
  playing = false,
  lastTap = 0;
function act(fn) {
  return actions.push(fn) - 1;
}
const btn = (label, fn, cls = "") =>
    '<button class="' +
    cls +
    '" data-a="' +
    act(fn) +
    '">' +
    label +
    "</button>",
  primary = (l, f) => btn(l, f, "primary"),
  row = (...s) => '<div class="row">' + s.join("") + "</div>",
  grid = (...s) => '<div class="grid">' + s.join("") + "</div>",
  split = (...s) => '<div class="split">' + s.join("") + "</div>",
  card = (s) => '<section class="card stack">' + s + "</section>",
  tag = (s) => '<span class="tag">' + s + "</span>",
  title = (s) => "<h2>" + s + "</h2>",
  p = (s) => "<p>" + s + "</p>",
  detail = (l, s) => "<details><summary>" + l + "</summary>" + s + "</details>";
function field(l, v, f, n = false) {
  return (
    "<label>" +
    l +
    "<input " +
    (n ? 'type="number" min="0" step="any" inputmode="decimal"' : "") +
    ' value="' +
    esc(v) +
    '" data-e="' +
    (events.push(f) - 1) +
    '"></label>'
  );
}
function select(l, a, v, f) {
  return (
    "<label>" +
    l +
    '<select data-e="' +
    (events.push(f) - 1) +
    '">' +
    join(
      a,
      (x) =>
        "<option " +
        (v == x ? "selected" : "") +
        ' value="' +
        esc(x) +
        '">' +
        esc(nice(x)) +
        "</option>",
    ) +
    "</select></label>"
  );
}
function check(l, on, f) {
  return (
    '<label><input type="checkbox" ' +
    (on ? "checked" : "") +
    ' data-e="' +
    (events.push(f) - 1) +
    '"> ' +
    l +
    "</label>"
  );
}
document.onclick = (e) => {
  let b = e.target.closest("[data-a]");
  if (b) {
    if (b.dataset.a == null) return;
    actions[b.dataset.a]?.();
  }
};
document.oninput = (e) => {
  let a = e.target;
  if (a.dataset.e != null)
    events[a.dataset.e](a.type == "checkbox" ? a.checked : a.value);
};
modal.oncancel = () => pauseClock();
const close = () => {
    if (modal.open && $("#elapsed")) pauseClock();
    modal.close();
    modal.innerHTML = "";
    guide = null;
  },
  pop = (l, s) => {
    modal.innerHTML =
      split(title(l), btn("Close", close, "text")) +
      '<div class="stack">' +
      s +
      "</div>";
    modal.showModal();
    modal.scrollTop = 0;
  };
function render() {
  close();
  events = [];
  actions = [];
  main.innerHTML = {
    Today: today,
    Plan: plan,
    Progress: progress,
    Settings: settings,
    Workout: work,
  }[page]();
  nav.innerHTML = join(["Today", "Plan", "Progress", "Settings"], (k) =>
    btn(icon(k) + k, () => go(k), page == k ? "active" : ""),
  );
  tick();
}
function go(k) {
  if (page == "Workout" && k != "Workout") {
    pauseClock();
    if (S.drafts[type]) S.drafts[type].paused = now();
    delete S.active;
    save();
  }
  page = k;
  render();
  scrollTo(0, 0);
}
function fresh() {
  return {
    schema: 1,
    next: P.start,
    days: P.defaultDays.slice(),
    history: [],
    body: [],
    drafts: {},
    profile: "Gym",
    gear: { Gym: {}, Home: {} },
    away: {},
    choices: {},
    hidden: {},
    skip: {},
    favorites: [],
    exclude: [],
    targets: {},
    unit: "lb",
    rest: 90,
    revision: 0,
  };
}
function valid(s) {
  let list = (a) => Array.isArray(a),
    obj = (a) => a && typeof a == "object" && !list(a),
    str = (a) => typeof a == "string",
    must = (a) => {
      if (!a) throw Error("Invalid backup or storage");
    };
  must(
    obj(s) &&
      s.schema === 1 &&
      P.loop.includes(s.next) &&
      ["Gym", "Home"].includes(s.profile) &&
      ["lb", "kg"].includes(s.unit) &&
      list(s.history) &&
      list(s.body) &&
      list(s.days) &&
      s.days.length == 3 &&
      s.days.every((x) => days.includes(x)) &&
      list(s.favorites) &&
      list(s.exclude) &&
      [
        s.gear?.Gym,
        s.gear?.Home,
        s.drafts,
        s.targets,
        s.hidden,
        s.away,
        s.choices,
        s.skip,
      ].every(obj),
  );
  must(
    s.body.every(
      (b) => b.value > 0 && b.time > 0 && ["kg", "lb"].includes(b.unit),
    ),
  );
  let ids = new Set();
  must(
    Number.isFinite(s.rest) &&
      s.rest >= 0 &&
      s.rest <= 86400 &&
      s.days.length == new Set(s.days).size,
  );
  must(
    [s.gear.Gym, s.gear.Home].every((g) =>
      Object.values(g).every((v) => typeof v == "boolean" || str(v)),
    ),
  );
  for (let a of [...s.history, ...Object.values(s.drafts)]) {
    must(
      str(a.id) &&
        !ids.has(a.id) &&
        ["strength", "optional", "manual"].includes(a.type) &&
        a.start > 0 &&
        list(a.slots) &&
        a.slots.length &&
        Number.isInteger(a.i) &&
        a.slots[a.i]?.sets?.[a.j],
    );
    ids.add(a.id);
    for (let b of a.slots) {
      must(str(b.base) && list(b.sets) && b.sets.length);
      for (let z of b.sets) {
        must(
          str(z.id) &&
            !ids.has(z.id) &&
            obj(z.ex) &&
            str(z.ex.name) &&
            str(z.variant) &&
            obj(z.values) &&
            obj(z.status) &&
            ["lb", "kg"].includes(z.unit) &&
            Object.values(z.status).every(
              (q) => q == "skip" || (Number.isFinite(q) && q > 0),
            ),
        );
        must(
          ["shared", "arm", "leg", "foot", "anchorSide"].includes(
            z.ex.resultAxis,
          ) || z.ambiguous,
        );
        must(
          str(z.ex.basis) &&
            str(z.block) &&
            Object.values(z.values).every(
              (v) => str(v) || Number.isFinite(v) || v == null,
            ),
        );
        if (!z.ambiguous)
          for (let side of sides(z))
            if (+z.status[side] > 0) must(good(z, side));
        ids.add(z.id);
      }
    }
  }
  must(
    s.history.every((a) => a.end > 0) &&
      Number.isSafeInteger(s.revision) &&
      s.revision >= 0,
  );
  must(
    Object.values(s.choices).every((x) => str(x) && /^[a-z_0-9]+$/.test(x)) &&
      Object.values(s.targets).every((v) => Number.isFinite(v) && v > 0),
  );
  must(!s.active || Object.hasOwn(s.drafts, s.active));
  for (let [k, a] of Object.entries(s.drafts)) {
    must(
      k == a.type &&
        (k == "strength"
          ? a.l == s.next
          : k == "optional"
            ? ["Tue", "Thu"].includes(a.l)
            : a.l == "Wall sit"),
    );
    must(a.slots.length == (k == "strength" ? 6 : k == "optional" ? 4 : 1));
    for (let b of a.slots) {
      must(
        Object.hasOwn(E, b.variant) &&
          Object.hasOwn(E, b.base) &&
          ["H", "V", "manual", "optional"].includes(b.block),
      );
      must(!b.target || Number.isFinite(b.target));
      for (let z of b.sets)
        must(
          Object.hasOwn(E, z.variant) &&
            z.ex.basis == E[z.variant].basis &&
            z.ex.resultAxis == E[z.variant].resultAxis &&
            z.ex.loadAxis == E[z.variant].loadAxis,
        );
    }
  }
  return s;
}
function write(state) {
  return new Promise((ok, no) => {
    let tx = db.transaction("profile", "readwrite"),
      st = tx.objectStore("profile"),
      get = st.get("local");
    tx.oncomplete = ok;
    tx.onabort = () => no(Error("Storage write failed"));
    get.onsuccess = () => {
      if ((get.result?.revision || 0) !== state.revision - 1) return tx.abort();
      st.put(state, "local");
    };
  });
}
let writes = Promise.resolve(),
  failed = false,
  committed = 0;
function save(dirty = true) {
  if (dirty) S.changed ||= now();
  let snap = clone(S);
  snap.revision = ++S.revision;
  writes = writes.then(async () => {
    if (failed) return;
    try {
      await write(snap);
      committed = snap.revision;
    } catch {
      failed = true;
      warning();
    }
  });
  return writes;
}
function warning() {
  error.hidden = false;
  error.innerHTML =
    'Changes in memory only. Close other tabs and check storage. <button id="retry">Retry</button> <button id="rescue">Recovery JSON</button>';
  $("#rescue").onclick = () => backup(false);
  $("#retry").onclick = () => {
    failed = false;
    S.revision = committed;
    error.hidden = true;
    save();
  };
}
function openDB() {
  return new Promise((ok, no) => {
    let q = indexedDB.open("workout-tracker-local", 1);
    q.onupgradeneeded = () => q.result.createObjectStore("profile");
    q.onerror = q.onblocked = no;
    q.onsuccess = () => {
      db = q.result;
      let t = db.transaction("profile"),
        st = t.objectStore("profile"),
        k = st.count("local"),
        g = st.get("local");
      t.oncomplete = () => {
        try {
          ok(k.result ? valid(g.result) : fresh());
        } catch (e) {
          no(e);
        }
      };
      t.onabort = no;
    };
  });
}
async function init() {
  try {
    P = await (await fetch("./workout-program.json")).json();
    E = {
      ...P.exercises,
      ...P.optional.exercises,
      weighted_wall_sit: {
        ...P.manualExercises[0],
        loadAxis: "shared",
        resultAxis: "shared",
      },
    };
    G = [...new Set(Object.values(E).flatMap((e) => e.needs))];
    S = await openDB();
    committed = S.revision;
    tab = S.next;
    if (S.active && S.drafts[S.active]) {
      type = S.active;
      page = "Workout";
    }
    render();
    navigator.storage?.persist?.().catch(() => {});
    offline();
  } catch (e) {
    console.error(e);
    main.innerHTML = card(
      "Unable to read workouts or local data. Existing storage was left untouched." +
        btn("Retry", () => location.reload()) +
        (db
          ? btn("Export raw storage", () => {
              let q = db
                .transaction("profile")
                .objectStore("profile")
                .get("local");
              q.onsuccess = () => download(JSON.stringify(q.result), "json");
            })
          : ""),
    );
  }
}
const profile = () => S.gear[S.profile],
  has = (g) => S.away[g] != date() && profile()[g] !== false;
function missing(k) {
  return !Object.hasOwn(E, k)
    ? "Retired exercise"
    : S.exclude.includes(k)
      ? "Excluded"
      : E[k].needs
          .filter((g) => !(has(g) || (g == "db_one" && has("db_pair"))))
          .map(nice)
          .join(", ");
}
function options(l, n) {
  let base = P.templates[l]?.[n];
  if (!base)
    return n == 3
      ? [
          P.optional.days[l][n],
          P.optional.choices[l].alternative,
          ...(l == "Thu" ? ["suitcase_hold"] : []),
        ]
      : [P.optional.days[l][n]];
  let rec = S.history.flatMap((a) =>
    all(a)
      .filter(complete)
      .map((z) => z.variant),
  );
  return Object.keys(P.exercises)
    .filter(
      (k) =>
        E[k].pattern == E[base].pattern && E[k].blocks.includes(P.positions[n]),
    )
    .sort((a, b) => score(b) - score(a));
  function score(k) {
    return k == S.choices[l + n]
      ? 100
      : k == base
        ? 90
        : (S.favorites.includes(k) ? 10 : 0) +
          1 / (2 + (rec.includes(k) ? rec.indexOf(k) : 9999));
  }
}
function slots(l) {
  let strength = P.loop.includes(l);
  return (P.templates[l] || P.optional.days[l]).map((base, n) => {
    let keys = options(l, n),
      pref = S.choices[l + n] || base,
      conflict = !keys.includes(pref) || missing(pref),
      variant = conflict
        ? strength && pref == base
          ? keys.find((k) => !missing(k)) || base
          : base
        : pref;
    return {
      base,
      variant,
      block: strength ? P.positions[n] : "optional",
      issue:
        conflict && pref != base
          ? "Saved choice unavailable · " +
            esc(E[pref]?.name || pref) +
            " · " +
            esc(missing(pref) || "incompatible")
          : "",
      target: S.targets[variant] || E[variant].target,
    };
  });
}
function makeSet(b) {
  return {
    id: uid(),
    variant: b.variant,
    ex: clone(E[b.variant]),
    unit: S.unit,
    block: b.block,
    target: b.target || clone(P.blocks[b.block]),
    values: {},
    status: {},
  };
}
function start(l) {
  type = P.loop.includes(l) ? "strength" : "optional";
  if (S.drafts[type]) return resume(type);
  let bs = slots(l);
  bs.forEach((b, n) => {
    let k = oneDay[l + n];
    if (k && !missing(k) && options(l, n).includes(k)) {
      b.variant = k;
      b.target = S.targets[k] || E[k].target;
    }
    delete oneDay[l + n];
  });
  if (type == "optional" && !bs.some((b) => !missing(b.variant)))
    return preview(l);
  bs.forEach(
    (b) =>
      (b.sets = Array.from({ length: P.blocks[b.block]?.sets || 1 }, () =>
        makeSet(b),
      )),
  );
  S.drafts[type] = {
    id: uid(),
    type,
    l,
    start: now(),
    slots: bs,
    i: Math.max(
      0,
      bs.findIndex((b) => !missing(b.variant)),
    ),
    j: 0,
  };
  resume(type);
}
function resume(k) {
  let a = S.drafts[k];
  if (a.paused) {
    a.breaks = (a.breaks || 0) + now() - a.paused;
    delete a.paused;
  }
  if (k != "strength") {
    pauseClock();
    delete S.deadline;
  }
  type = S.active = k;
  save();
  go("Workout");
}
const sides = (z) => (z.ex.resultAxis == "shared" ? [""] : ["Left", "Right"]),
  both = (z) => ["hands", "workingSide"].includes(z.ex.loadAxis),
  all = (a) => a.slots.flatMap((b) => b.sets),
  complete = (z) => sides(z).every((s) => +z.status[s] > 0),
  finished = (z) => sides(z).every((s) => z.status[s]),
  effort = (z) => sides(z).some((s) => +z.status[s] > 0),
  count = (a) => all(a).filter(complete).length,
  skips = (a) =>
    all(a).filter((z) => Object.values(z.status).includes("skip")).length;
function target(b) {
  let a = P.blocks[b.block],
    e = E[b.variant];
  return a
    ? a.sets + " × " + a.minReps + "–" + a.maxReps + " reps"
    : b.target + " " + e.unit + (e.resultAxis != "shared" ? " per side" : "");
}
function line(b, n, fn) {
  return btn(
    '<span class="mini">' +
      thumbnail(b.variant) +
      "</span><span>" +
      esc(E[b.variant]?.name || b.variant) +
      "<small>" +
      target(b) +
      (missing(b.variant) ? " · Needs " + missing(b.variant) : "") +
      "</small></span>" +
      icon("next"),
    fn,
    "item",
  );
}
function today() {
  let t = new Date(),
    day = days[(t.getDay() + 6) % 7],
    m = new Date(t);
  m.setDate(t.getDate() - days.indexOf(day));
  m.setHours(0, 0, 0, 0);
  let week = S.history.filter((a) => a.end >= +m),
    strong = week.filter((a) => a.type == "strength"),
    opt = week.filter((a) => a.type == "optional"),
    l = S.next,
    a = S.drafts.strength,
    o = S.drafts.optional,
    bs = a?.slots || slots(l);
  return (
    split(
      "<div>" +
        p(
          t.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          }),
        ) +
        "<h1>Today</h1></div>",
      statusUI(),
    ) +
    '<section class="hero"><img alt="" src="lift.svg">' +
    tag(a ? "In progress" : "Up next · Strength") +
    "<h1>Workout " +
    l +
    "</h1>" +
    p(
      a ? count(a) + " of 21 sets logged" : "6 exercises &nbsp;·&nbsp; 21 sets",
    ) +
    primary((a ? "Resume" : "Start") + " Workout " + l + " " + icon("go"), () =>
      start(l),
    ) +
    "</section>" +
    '<section class="card">' +
    split(
      "<h3>This week</h3>",
      '<b style="color:var(--p)">' + strong.length + " / 3 strength</b>",
    ) +
    '<div class="days">' +
    join(days, (k, n) => {
      let v = new Date(m);
      v.setDate(m.getDate() + n);
      return (
        "<div>" +
        k +
        '<b class="' +
        (S.days.includes(k) ? "preferred " : "") +
        (day == k ? "now " : "") +
        (strong.some((a) => date(a.end) == date(v)) ? "done" : "") +
        '">' +
        v.getDate() +
        "</b></div>"
      );
    }) +
    '</div><div class="line">' +
    split(
      p(strong.reduce((s, a) => s + count(a), 0) + " / 63 working sets"),
      p(opt.length + " optional"),
    ) +
    "</div></section>" +
    (o
      ? card(btn("Resume " + o.l + " · Optional", () => resume("optional")))
      : P.optional.days[day] &&
          !S.hidden[day] &&
          S.skip[day] != date() &&
          !opt.some((a) => a.l == day && date(a.end) == date())
        ? optional(day)
        : "") +
    (S.changed && now() - Math.max(S.changed, S.remind || 0) > 604800000
      ? card(
          "Back up your recent changes." +
            grid(
              btn("Back up now", backup),
              btn("Dismiss", () => {
                S.remind = now();
                save(false);
                render();
              }),
            ),
        )
      : "") +
    split(
      title("Workout overview"),
      btn(
        "View plan",
        () => {
          tab = l;
          go("Plan");
        },
        "text",
      ),
    ) +
    join(
      [0, 3],
      (x) =>
        tag(x ? "Lighter · 3 × 10–12" : "Heavy · 4 × 6–8") +
        '<div class="card list">' +
        join(bs.slice(x, x + 3), (b, n) =>
          line(b, x + n, () => demo(b.variant)),
        ) +
        "</div>",
    )
  );
}
function optional(l) {
  return card(
    tag("Optional · " + l) +
      "<h3>" +
      (l == "Tue" ? "Shoulders & rotator cuff" : "Hips, ankles & trunk") +
      "</h3>" +
      btn("Review & start", () => preview(l)) +
      grid(
        btn("Skip today", () => {
          S.skip[l] = date();
          save();
          render();
        }),
        btn("Hide " + l, () => {
          S.hidden[l] = true;
          save();
          render();
        }),
      ),
  );
}
function preview(l) {
  tab = l;
  go("Plan");
}

function plan() {
  let l = tab,
    bs = slots(l),
    opt = !P.loop.includes(l);
  return (
    "<h1>Plan</h1>" +
    title("Strength rotation") +
    grid(...P.loop.map((k) => btn(k, () => preview(k), k == l ? "on" : ""))) +
    title("Optional days") +
    grid(
      ...["Tue", "Thu"].map((k) =>
        btn(
          k == "Tue" ? "Tuesday" : "Thursday",
          () => preview(k),
          k == l ? "on" : "",
        ),
      ),
    ) +
    (opt
      ? card(
          check("Show on " + l, !S.hidden[l], (v) => {
            S.hidden[l] = !v;
            save();
          }) +
            p(
              "Start with one easy round. Add a second only if comfortable. Use light resistance and controlled, pain-free motion. Check the band and secure its anchor. Stop if you feel pain. Skip the bell if your wrist or elbow hurts. Choose a hold if balance is a concern.",
            ),
        )
      : title("Workout " + l)) +
    '<div class="card list">' +
    join(
      bs,
      (b, n) =>
        line(b, n, () => swap(l, n, false)) + (b.issue ? p(b.issue) : ""),
    ) +
    "</div>" +
    (opt
      ? S.drafts.optional
        ? primary("Resume " + S.drafts.optional.l, () => resume("optional"))
        : bs.some((b) => !missing(b.variant))
          ? primary("Start " + l + " session", () => start(l))
          : card(
              "No movements available." +
                btn("Edit equipment", equipment) +
                btn("Dismiss", () => go("Today")),
            )
      : l == S.next
        ? primary("Start Workout " + l, () => start(l))
        : "") +
    title("Preferences") +
    card(
      btn("Equipment · " + S.profile, equipment) +
        btn("Exercise library & exclusions", library) +
        btn("Training days · " + S.days.join(", "), schedule) +
        btn("Log weighted wall sit", manual),
    )
  );
}
function schedule() {
  let a = [...S.days];
  pop(
    "Pick three days",
    join(days, (k) =>
      check(k, a.includes(k), (v) => {
        a = v ? [...a, k] : a.filter((x) => x != k);
      }),
    ) +
      primary("Save days", () => {
        if (a.length != 3) return alert("Choose three days.");
        S.days = days.filter((k) => a.includes(k));
        save();
        render();
      }),
  );
}
function equipment() {
  let g = profile();
  pop(
    "Equipment",
    select("Active profile", ["Home", "Gym"], S.profile, (v) => {
      S.profile = v;
      save();
      render();
      equipment();
    }) +
      p(
        "Select equipment, secure anchors and available space. A matching pair also supplies one dumbbell.",
      ) +
      join(G, (k) =>
        split(
          check(nice(k), g[k] !== false, (v) => {
            g[k] = v;
            save();
            render();
            equipment();
          }),
          btn(
            S.away[k] == date() ? "Restore today" : "Out today",
            () => {
              S.away[k] = S.away[k] == date() ? "" : date();
              save();
              render();
              equipment();
            },
            S.away[k] == date() ? "on" : "",
          ),
        ),
      ) +
      title("Available loads") +
      p(
        "Enter comma-separated weights in " +
          S.unit +
          ". Use the pair list for matching dumbbells.",
      ) +
      join(["db_pair", "db_one", "barbell", "plate", "added_load", "kb"], (k) =>
        field(nice(k), g[k + S.unit], (v) => {
          g[k + S.unit] = v;
          save();
        }),
      ) +
      primary("Done", render),
  );
}
function toggle(a, k) {
  if (a.includes(k)) a.splice(a.indexOf(k), 1);
  else a.push(k);
  save();
}
function library(q = "") {
  function results(v) {
    return join(
      Object.keys(E).filter((k) =>
        (E[k].name + " " + nice(E[k].needs.join(" ")))
          .toLowerCase()
          .includes(v.toLowerCase()),
      ),
      (k) =>
        card(
          btn(E[k].name, () => demo(k)) +
            p(nice(E[k].needs.join(" · "))) +
            grid(
              btn(S.favorites.includes(k) ? "★ Favorite" : "☆ Favorite", () => {
                toggle(S.favorites, k);
                render();
                library(v);
              }),
              btn(
                S.exclude.includes(k) ? "Allow again" : "Never suggest",
                () => {
                  toggle(S.exclude, k);
                  render();
                  library(v);
                },
              ),
            ),
        ),
    );
  }
  pop(
    "Exercise library",
    field(
      "Search exercises or equipment",
      q,
      (v) => ($("#results").innerHTML = results(v)),
    ) +
      '<div id="results">' +
      results(q) +
      "</div>",
  );
}
function swap(l, n, live) {
  let b = live ? d.slots[n] : slots(l)[n],
    opt = !P.loop.includes(l);
  function choose(k, permanent) {
    if (live) {
      if (
        b.sets.some(
          (z) =>
            !finished(z) && !effort(z) && Object.values(z.values).some(Boolean),
        ) &&
        !confirm("Replace unfinished, unconfirmed entries here?")
      )
        return;
      b.variant = k;
      b.target = S.targets[k] || E[k].target;
      b.sets = b.sets.map((z) =>
        Object.keys(z.status).length ? z : makeSet(b),
      );
      if (effort(r) && !finished(r))
        alert(
          "Complete or skip the open side first. The change applies to untouched sets.",
        );
    }
    if (permanent) {
      S.choices[l + n] = k;
      delete oneDay[l + n];
    } else if (!live) {
      oneDay[l + n] = k;
      close();
      return start(l);
    }
    save();
    render();
  }
  pop(
    "Exercise options",
    p((opt ? "Optional · " : nice(E[b.base].pattern) + " · ") + target(b)) +
      (b.issue ? p(b.issue) : "") +
      join(
        options(l, n).filter((k) => !S.exclude.includes(k)),
        (k) =>
          card(
            btn(E[k].name, () => demo(k)) +
              p(
                missing(k)
                  ? "Needs " + missing(k)
                  : (S.choices[l + n] == k
                      ? "Saved"
                      : b.base == k
                        ? "Program"
                        : S.favorites.includes(k)
                          ? "Favorite"
                          : "Compatible") +
                      " · " +
                      nice(E[k].needs.join(", ")),
              ) +
              (missing(k)
                ? ""
                : (opt
                    ? field(
                        "Target " + E[k].unit,
                        S.targets[k] || E[k].target,
                        (v) => {
                          if (+v > 0) {
                            S.targets[k] = +v;
                            save();
                          }
                        },
                        true,
                      )
                    : "") +
                  (live
                    ? btn("Just today", () => choose(k, false))
                    : (opt && !S.drafts.optional) ||
                        (!opt && l == S.next && !S.drafts.strength)
                      ? btn("Just today · Start " + l, () => choose(k, false))
                      : "") +
                  btn(
                    opt
                      ? "Save for this weekday"
                      : "Make default for this slot",
                    () => choose(k, true),
                  )) +
              btn(
                "Never suggest",
                () => {
                  toggle(S.exclude, k);
                  render();
                  swap(l, n, live);
                },
                "text",
              ),
          ),
      ) +
      btn("Edit equipment", equipment),
  );
}
let mirror = false,
  speed = 1,
  lastFrame = 0,
  startFrame = 0,
  inlineNode = null;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const tempo = (k) =>
  ["suitcase_march", "high"].includes(k)
    ? 2300
    : ["dead", "lunge", "squat", "dead_bug", "weighted_wall_sit"].includes(
          family(k),
        )
      ? 4300
      : 3600;
function easeRep(n) {
  const u = Math.max(0, Math.min(1, (n - 0.045) / 0.41));
  const v = Math.max(0, Math.min(1, (n - 0.545) / 0.41));
  return (Math.cos(Math.PI * v) - Math.cos(Math.PI * u)) / 2;
}
function thumbnail(k) {
  const index = Object.keys(guideFrames).indexOf(k);
  return index < 0
    ? ""
    : '<span class="still" role="img" aria-label="' +
        esc(E[k]?.name) +
        '" style="background-position:' +
        (100 * (index % 6)) / 5 +
        "% " +
        (100 * Math.floor(index / 6)) / 6 +
        '%"></span>';
}
let yaw = 0,
  graphics = true;
function orbit(step) {
  yaw += step;
  draw();
}
function paint(node, id, t, flip, large) {
  if (graphics) {
    try {
      const w = large
        ? Math.min(
            900,
            Math.round(
              (node.clientWidth || 350) * Math.min(devicePixelRatio, 2),
            ),
          )
        : 360;
      paintModel(
        node,
        pose(id, t, flip, true),
        w,
        Math.round(w * 0.75),
        large ? yaw : 0,
      );
      return;
    } catch (err) {
      graphics = false;
      console.warn("3D unavailable", err);
    }
  }
  node.innerHTML = pose(id, t, flip);
}
function demo(k) {
  yaw = 0;
  guide = k;
  phase = 0;
  mirror = false;
  speed = 1;
  lastFrame = performance.now();
  playing = !reduce.matches;
  pop(
    "Movement guide",
    "<h3>" +
      esc(E[k]?.name) +
      '</h3><div class="guide" id="motion">' +
      thumbnail(k) +
      '</div><div class="rotate">' +
      btn("↺", () => orbit(-30)) +
      "<span>Drag to rotate</span>" +
      btn("↻", () => orbit(30)) +
      '</div><small id="stage">Setup</small>' +
      grid(
        btn(playing ? "Pause" : "Play", togglePlayback),
        btn("Replay", () => {
          phase = 0;
          mirror = false;
          playing = false;
          togglePlayback();
        }),
        btn("Step", () => {
          if (playing) togglePlayback();
          phase = (Math.floor(phase * 4) + 1) / 4;
          if (phase >= 1) {
            phase = 0;
            mirror = !mirror;
          }
          draw();
        }),
        btn("1×", () => {
          speed = speed === 1 ? 0.5 : 1;
          controls()[3].textContent = speed + "×";
        }),
      ) +
      p(esc((E[k]?.setup || "") + " " + (cues[family(k)] || ""))) +
      "<small>Red shows selected muscles. Technique review pending.</small>",
  );
  const scene = $("#motion");
  scene.setAttribute("role", "img");
  scene.setAttribute("aria-label", E[k].name + " · " + cues[family(k)]);
  let start;
  scene.onpointerdown = (e) => {
    start = e.clientX;
    scene.setPointerCapture(e.pointerId);
  };
  scene.onpointermove = (e) => {
    if (!scene.hasPointerCapture(e.pointerId)) return;
    const delta = e.clientX - start;
    start = e.clientX;
    yaw += delta * 0.65;
    if (!playing) draw();
  };
  draw();
  const buttons = modal.querySelectorAll(".rotate button");
  buttons[0].setAttribute("aria-label", "Rotate left");
  buttons[1].setAttribute("aria-label", "Rotate right");
  if (!graphics) $(".rotate").hidden = true;
  controls()[3].setAttribute("aria-label", "Change playback speed");
}
function controls() {
  return modal.querySelectorAll(".grid button");
}
function togglePlayback() {
  playing = !playing;
  lastFrame = performance.now();
  controls()[0].textContent = playing ? "Pause" : "Play";
}
function draw() {
  let node = $("#motion");
  if (!node) return;
  paint(node, guide, easeRep(phase), mirror, true);
  const stage = $("#stage");
  stage.style.setProperty("--progress", phase * 100 + "%");
  stage.textContent = ["suitcase_hold", "weighted_wall_sit"].includes(guide)
    ? "Hold steady"
    : phase < 0.055 || phase > 0.95
      ? "Setup"
      : phase < 0.445
        ? "Move"
        : phase < 0.555
          ? "End position"
          : "Return";
}
function animate(stamp) {
  requestAnimationFrame(animate);
  if (document.hidden || stamp - lastFrame < 8) return;
  const elapsed = Math.min(80, stamp - lastFrame);
  lastFrame = stamp;
  if (modal.open) {
    if (!playing || !guide || !$("#motion")) return;
    phase += (elapsed * speed) / tempo(guide);
    if (phase >= 1) {
      phase -= 1;
      mirror = !mirror;
    }
    draw();
  } else if (page == "Workout" && !reduce.matches) {
    const node = $("#small");
    if (!node || node.getBoundingClientRect().bottom < 0) return;
    if (node !== inlineNode) {
      inlineNode = node;
      startFrame = 0;
    }
    startFrame += elapsed / tempo(r.variant);
    paint(node, r.variant, easeRep(startFrame % 1), Math.floor(startFrame) % 2);
  }
}
requestAnimationFrame(animate);
function manual() {
  if (missing("weighted_wall_sit") && !S.drafts.manual) return equipment();
  let b = {
    variant: "weighted_wall_sit",
    base: "weighted_wall_sit",
    block: "manual",
    target: 20,
  };
  b.sets = [makeSet(b)];
  if (S.drafts.manual) return resume("manual");
  S.drafts.manual ||= {
    id: uid(),
    type: "manual",
    l: "Wall sit",
    start: now(),
    slots: [b],
    i: 0,
    j: 0,
  };
  resume("manual");
}
function move(n, m) {
  pauseClock();
  d.i = n;
  d.j = m;
  save();
  render();
  scrollTo(0, 0);
}
const key = (z, s) => (z.ex.loadAxis == "shared" ? "load" : "load" + s),
  bandKeys = ["Type", "ID", "Label", "Anchor", "Notes"],
  band = (z) => z.ex.basis == "band",
  load = (z) => !band(z) && z.ex.basis != "bodyweight",
  timeSet = (z) => z.ex.unit == "seconds";
function describe(z) {
  return sides(z)
    .map((s) => {
      let v = z.values,
        w = v[key(z, s)],
        a = s ? s + " " : "";
      if (z.status[s] == "skip") return a + "skipped";
      if (!z.status[s]) return a + "pending";
      return (
        a +
        (load(z)
          ? esc(both(z) && !s ? v.loadLeft + " / " + v.loadRight : w) +
            " " +
            z.unit +
            " × "
          : band(z)
            ? esc(
                bandKeys
                  .map((k) => v[k + s])
                  .filter(Boolean)
                  .join(" · "),
              ) + " · "
            : "") +
        esc(v["result" + s]) +
        (timeSet(z) ? " sec" : " reps")
      );
    })
    .join(" · ");
}
function previous(z, n) {
  let match = (q) =>
    q?.variant == z.variant &&
    q.block == z.block &&
    q.ex.basis == z.ex.basis &&
    q.ex.resultAxis == z.ex.resultAxis &&
    q.unit == z.unit &&
    effort(q) &&
    !q.ambiguous;
  let candidates = [
    ...S.history.flatMap((a) => a.slots.map((b) => b.sets[n])),
    ...d.slots[d.i].sets.slice(0, n).reverse(),
  ].filter(match);
  if (!candidates.length) return;
  let best = clone(candidates[0]);
  if (both(z) && sides(z).length == 2)
    for (let side of sides(z)) {
      let source = candidates.find((q) => +q.status[side] > 0);
      if (source) {
        best.status[side] = source.status[side];
        for (let [k, v] of Object.entries(source.values))
          if (k.endsWith(side)) best.values[k] = v;
      }
    }
  return best;
}
function work() {
  d = S.drafts[type];
  i = d.i;
  j = d.j;
  let b = d.slots[i];
  r = b.sets[j];
  let e = r.ex,
    prev = previous(r, j),
    opt = type == "optional";
  if (!r.prefilled || (!r.cleared && !Object.keys(r.values).length && prev)) {
    r.prefilled = true;
    if (prev && !Object.keys(r.values).length) {
      for (let s of sides(prev))
        if (+prev.status[s] > 0) {
          for (let [k, v] of Object.entries(prev.values))
            if (!s || k.endsWith(s) || k == "load") r.values[k] = v;
        }
    }
    save();
  }
  return (
    split(
      btn("‹ Today", () => go("Today"), "text"),
      tag((opt ? "Optional " : type == "manual" ? "" : "Workout ") + d.l),
      btn("Finish", finishPrompt),
    ) +
    '<div id="rest"></div>' +
    grid(
      ...d.slots.map((b, n) =>
        btn(
          b.sets.every(complete) ? "✓" : n + 1,
          () =>
            move(
              n,
              Math.max(
                0,
                b.sets.findIndex((z) => !finished(z)),
              ),
            ),
          n == i ? "on" : "",
        ),
      ),
    ) +
    title(esc(e.name)) +
    split(
      tag(target({ ...b, variant: r.variant })),
      btn("Equipment", equipment, "text"),
    ) +
    btn(
      '<div id="small">' +
        thumbnail(r.variant) +
        "</div><span><b>3D guide</b><br>Tap to enlarge</span>",
      () => demo(r.variant),
      "guide",
    ) +
    p(esc(cues[family(r.variant)])) +
    (prev ? p("Last · " + describe(prev)) : "") +
    '<section class="card stack logbox">' +
    grid(
      ...b.sets.map((z, n) =>
        btn(
          (complete(z) ? "✓ " : finished(z) ? "– " : effort(z) ? "½ " : "") +
            (n + 1),
          () => move(i, n),
          j == n ? "on" : "",
        ),
      ),
    ) +
    split(
      "<b>" +
        (opt ? "Round " : "Set ") +
        (j + 1) +
        " · " +
        esc(nice(e.basis)) +
        "</b>",
      type != "manual" ? btn("Swap", () => swap(d.l, i, true)) : "",
    ) +
    (missing(r.variant) && !effort(r)
      ? p(
          "Unavailable · " +
            missing(r.variant) +
            ". Change equipment, swap or skip.",
        )
      : finished(r)
        ? p(describe(r)) +
          grid(
            btn("Edit", () => {
              r.status = {};
              save();
              render();
            }),
            btn("Undo set", () => {
              r.values = {};
              r.prefilled = true;
              r.cleared = true;
              r.status = {};
              delete S.deadline;
              save();
              render();
            }),
          )
        : entry(r)) +
    (!finished(r)
      ? btn("Skip set", () => {
          for (let s of sides(r)) if (!r.status[s]) r.status[s] = "skip";
          advance();
        })
      : btn("Next unfinished", advance)) +
    "</section>" +
    (opt && b.sets.length == 1
      ? btn("Add second round", () => {
          d.slots.forEach((b) => b.sets.push(makeSet(b)));
          save();
          render();
        })
      : "") +
    field("Session notes", d.note, (v) => {
      d.note = v;
      save();
    }) +
    btn("Discard session", discard, "text danger")
  );
}
function entry(z, hist = false) {
  let v = z.values,
    e = z.ex,
    a = sides(z);
  function number(k, label) {
    let id = (hist ? "edit" : "num") + k;
    function update(x) {
      v[k] = x;
      if (!hist) save();
    }
    function step(m) {
      let el = document.getElementById(id);
      el.value = Math.max(0, +el.value + m);
      update(el.value);
    }
    return (
      "<div>" +
      field(label, v[k], update, true).replace(
        "<input",
        '<input id="' + id + '"',
      ) +
      grid(
        btn("−", () => step(-1)).replace(
          "<button",
          '<button aria-label="Decrease ' + esc(label) + '"',
        ),
        btn("+", () => step(1)).replace(
          "<button",
          '<button aria-label="Increase ' + esc(label) + '"',
        ),
      ) +
      "</div>"
    );
  }
  function column(s) {
    let side =
      s + " " + nice(e.resultAxis).replace("anchorSide", "anchor side");
    return (
      '<div class="stack">' +
      (s ? "<b>" + esc(side) + "</b>" : "") +
      (z.status[s] && !hist
        ? p(
            z.status[s] == "skip"
              ? "Skipped"
              : "Saved · " +
                  (load(z) ? esc(v[key(z, s)]) + " " + z.unit + " × " : "") +
                  esc(v["result" + s]) +
                  (timeSet(z) ? " sec" : " reps"),
          ) +
          btn("Edit " + s, () => {
            delete z.status[s];
            save();
            render();
          })
        : (band(z)
            ? p(esc(e.setup)) +
              join(bandKeys, (k) =>
                field(s + " " + k, v[k + s], (x) => {
                  v[k + s] = x;
                  if (!hist) save();
                }),
              )
            : both(z) && s
              ? number(key(z, s), s + " hand · " + z.unit)
              : "") +
          number(
            "result" + s,
            (s || "") + (timeSet(z) ? " seconds" : " reps"),
          ) +
          (timeSet(z) && !hist
            ? btn("Time " + (s || "hold"), () => clock(z, s))
            : "") +
          (s && !hist
            ? btn("Log " + s, () => log([s])) +
              btn(
                "Skip " + s,
                () => {
                  z.status[s] = "skip";
                  if (finished(z)) advance();
                  else {
                    save();
                    render();
                  }
                },
                "text",
              )
            : "") +
          (hist
            ? check(
                "Skipped " + s,
                z.status[s] == "skip",
                (on) => (z.status[s] = on ? "skip" : now()),
              )
            : "")) +
      "</div>"
    );
  }
  return (
    (load(z)
      ? select("Unit", ["lb", "kg"], z.unit, (u) => {
          if (effort(z) && !hist) {
            alert("Edit the saved side first.");
            render();
            return;
          }
          if (
            !hist &&
            Object.keys(v).some((k) => k.startsWith("load") && v[k])
          ) {
            if (!confirm("Clear the current weights and change units?"))
              return render();
            for (let k in v) if (k.startsWith("load")) delete v[k];
          }
          z.unit = u;
          if (!hist) {
            save();
            render();
          }
        }) +
        (both(z)
          ? a.length == 1
            ? grid(
                number("loadLeft", "Left hand"),
                number("loadRight", "Right hand"),
              )
            : ""
          : "")
      : "") +
    (load(z) && !both(z) && a.length == 1
      ? '<div class="inputpair">' +
        number("load", nice(e.basis) + " weight") +
        column("") +
        "</div>"
      : (load(z) && !both(z) ? number("load", nice(e.basis) + " weight") : "") +
        grid(...a.map(column))) +
    (!hist && a.length == 2
      ? row(
          ...["Same both sides", "Left → Right", "Right → Left"].map((l, n) =>
            btn(l, () => copySide(z, n == 2 ? "Right" : "Left")),
          ),
        )
      : "") +
    (!hist ? primary("Log set", () => log(a.filter((s) => !z.status[s]))) : "")
  );
}
function good(z, s) {
  let v = z.values,
    positive = (k) => +v[k] > 0 && Number.isFinite(+v[k]);
  return (
    positive("result" + s) &&
    (timeSet(z) || Number.isInteger(+v["result" + s])) &&
    (!load(z) ||
      (both(z) && !s
        ? positive("loadLeft") && positive("loadRight")
        : positive(key(z, s)) ||
          (z.ex.basis == "added" && String(v.load) == "0"))) &&
    (!band(z) ||
      ["Type", "ID", "Label", "Anchor"].every((k) => v[k + s]?.trim()))
  );
}
function copySide(z, s) {
  let other = s == "Left" ? "Right" : "Left",
    v = z.values;
  if (!good(z, s)) return alert("Complete " + s + " first.");
  let keys = Object.keys(v).filter((k) => k.endsWith(s));
  if (
    (z.status[other] ||
      keys.some(
        (k) => v[k.replace(s, other)] && v[k.replace(s, other)] != v[k],
      )) &&
    !confirm("Replace " + other + "?")
  )
    return;
  keys.forEach((k) => (v[k.replace(s, other)] = v[k]));
  delete z.status[other];
  save();
  render();
}
function log(a) {
  if (now() - lastTap < 380) return;
  if (!a.length || !a.every((s) => good(r, s)))
    return alert(
      "Enter the actual load and result for each selected side. Include band type, ID, label and anchor for bands.",
    );
  lastTap = now();
  a.forEach((s) => (r.status[s] = now()));
  if (
    r.ex.basis == "added" &&
    +r.values.load == 0 &&
    ["chin", "dip"].includes(r.variant)
  ) {
    r.variant = "bw_" + r.variant;
    r.ex = clone(E[r.variant]);
    delete r.values.load;
  }
  if (complete(r) && type == "strength" && S.rest)
    S.deadline = now() + 1000 * S.rest;
  if (finished(r)) advance();
  else {
    save();
    render();
  }
}
function advance() {
  let rounds = type == "optional",
    pairs = d.slots.flatMap((b, n) => b.sets.map((z, m) => ({ z, n, m })));
  if (rounds) pairs.sort((a, b) => a.m - b.m);
  let h = pairs.findIndex((a) => a.z == r),
    next = [...pairs.slice(h + 1), ...pairs.slice(0, h)].find(
      (a) =>
        !finished(a.z) && (!rounds || !missing(a.z.variant) || effort(a.z)),
    );
  if (next) move(next.n, next.m);
  else {
    pauseClock();
    save();
    render();
    finishPrompt();
  }
}
function pauseClock() {
  let c = S?.clock;
  if (c?.since) {
    c.ms += now() - c.since;
    c.since = 0;
    save();
  }
}
function elapsed(c) {
  return (c.ms + (c.since ? now() - c.since : 0)) / 1000;
}
function clock(z, s) {
  let id = z.id + s;
  if (S.clock?.id != id) S.clock = { id, ms: 0, since: now() };
  save();
  pop(
    "Time " + s,
    '<h1 id="elapsed"></h1>' +
      grid(
        btn("Pause", pauseClock),
        btn("Resume", () => {
          S.clock.since ||= now();
          save();
        }),
      ) +
      primary("Confirm elapsed time", () => {
        pauseClock();
        z.values["result" + s] = String(Math.floor(elapsed(S.clock)));
        delete S.clock;
        save();
        render();
      }) +
      btn("Reset timer", () => {
        delete S.clock;
        clock(z, s);
      }),
  );
  tick();
}
function tick() {
  if ($("#elapsed") && S?.clock)
    $("#elapsed").textContent = secs(elapsed(S.clock));
  let el = $("#rest");
  if (!el) return;
  let s = Math.ceil((S.deadline - now()) / 1000);
  if (!(s > 0)) {
    el.innerHTML = "";
    return;
  }
  if (!$("#remaining"))
    el.innerHTML =
      '<div class="timer">' +
      split(
        '<b id="remaining"></b>',
        row(
          btn("+30 s", () => {
            S.deadline += 30000;
            save();
            tick();
          }),
          btn("Skip rest", () => {
            delete S.deadline;
            save();
            tick();
          }),
        ),
      ) +
      "</div>";
  $("#remaining").textContent = "Rest " + secs(s);
}
setInterval(tick, 500);
function discard() {
  if (confirm("Discard this session and all its entries?")) clearDraft();
}
function clearDraft() {
  delete S.drafts[type];
  delete S.active;
  delete S.deadline;
  delete S.clock;
  save();
  go("Today");
}
function partial(a) {
  return count(a) < all(a).length;
}
function finishPrompt() {
  let ok = type == "strength" ? count(d) > 0 : all(d).some(effort);
  pop(
    "Finish session?",
    p(
      count(d) +
        " complete · " +
        skips(d) +
        " skipped · " +
        secs((now() - d.start - (d.breaks || 0)) / 1000),
    ) +
      (ok
        ? primary(partial(d) ? "Finish partial" : "Finish workout", finish)
        : p(
            "Log " +
              (type == "strength" ? "one full working set" : "an effort") +
              " first.",
          )) +
      btn("Resume", close) +
      btn("Discard", discard, "danger"),
  );
}
function finish() {
  if (!S.drafts[type] || !(type == "strength" ? count(d) : all(d).some(effort)))
    return;
  d.end = now();
  if (type == "strength")
    S.next = P.loop[(P.loop.indexOf(d.l) + 1) % P.loop.length];
  S.history.unshift(d);
  let a = d;
  clearDraft();
  pop(
    "Session summary",
    summary(a) + p("Next · Workout " + S.next) + primary("Done", close),
  );
}

function increase(b) {
  let a = b.sets,
    z = a[0],
    w = +(z.values.load ?? z.values.loadLeft);
  if (
    !P.blocks[b.block] ||
    a.length != P.blocks[b.block].sets ||
    !w ||
    !a.every(
      (q) =>
        complete(q) &&
        !q.ambiguous &&
        q.variant == z.variant &&
        q.unit == z.unit &&
        sides(q).every((s) => +q.values["result" + s] >= q.target.maxReps) &&
        (both(q)
          ? +q.values.loadLeft == w && +q.values.loadRight == w
          : +q.values.load == w),
    )
  )
    return "";
  let k = z.ex.basis == "added" ? "added_load" : z.ex.needs[0],
    weights = profile()[k + z.unit] || "";
  let next = weights
    .split(",")
    .map(Number)
    .sort((a, b) => a - b)
    .find((x) => x > w);
  return next
    ? p(
        "Next option · " +
          esc(z.ex.name) +
          " " +
          next +
          " " +
          z.unit +
          (both(z) ? " per side" : ""),
      )
    : "";
}
function summary(a) {
  return (
    p(
      stamp(a.end) +
        " · " +
        secs((a.end - a.start - (a.breaks || 0)) / 1000) +
        " · " +
        count(a) +
        " complete · " +
        skips(a) +
        " skipped" +
        (partial(a) ? " · Partial" : ""),
    ) + (a.type == "strength" ? join(a.slots, increase) : "")
  );
}
function session(a) {
  pop(
    esc(a.l) + " history",
    summary(a) +
      p(esc(a.note)) +
      join(a.slots, (b, n) =>
        detail(
          n + 1 + " · " + esc(E[b.base]?.name || b.base),
          join(b.sets, (z, m) =>
            card(
              esc(z.ex.name) +
                " · " +
                (a.type == "optional" ? "Round " : "Set ") +
                (m + 1) +
                " · " +
                esc(z.block) +
                " · " +
                esc(
                  z.target?.maxReps
                    ? z.target.minReps + "–" + z.target.maxReps
                    : z.target,
                ) +
                p(describe(z)) +
                btn("Correct", () => correct(a, b, m)),
            ),
          ),
        ),
      ),
  );
}
function correct(a, b, m) {
  let z = clone(b.sets[m]);
  pop(
    esc(z.ex.name),
    entry(z, true) +
      primary("Save correction", () => {
        for (let s of sides(z)) {
          if (z.status[s] == "skip") continue;
          if (!good(z, s)) return alert("Complete or skip each result.");
          z.status[s] = now();
        }
        b.sets[m] = z;
        save();
        render();
        session(a);
      }),
  );
}
function chart(a, unit) {
  return (
    '<div class="bars">' +
    join(
      a,
      ([t, v]) =>
        '<span style="height:' +
        Math.round((100 * v) / Math.max(...a.map((x) => x[1]))) +
        '%"></span>',
    ) +
    "</div>" +
    join(a, ([t, v]) => p(date(t) + " · " + esc(v) + " " + esc(unit)))
  );
}
function trends() {
  let groups = new Map();
  for (let a of S.history.slice().reverse())
    for (let z of all(a))
      if (!z.ambiguous)
        for (let s of sides(z))
          if (+z.status[s] > 0) {
            let v = z.values;
            for (let axis of !s && both(z) ? ["Left", "Right"] : [s]) {
              let u = load(z) ? z.unit : timeSet(z) ? "sec" : "reps",
                name = [
                  z.ex.name,
                  z.block,
                  axis,
                  u,
                  ...(band(z) ? bandKeys.map((k) => v[k + s]) : []),
                ]
                  .filter(Boolean)
                  .join(" · ");
              if (!groups.has(name)) groups.set(name, []);
              groups
                .get(name)
                .push([a.end, load(z) ? v[key(z, axis)] : v["result" + s]]);
            }
          }
  return (
    join([...groups], ([name, a]) =>
      detail(
        esc(name),
        chart(
          a,
          name.includes(" kg")
            ? "kg"
            : name.includes(" lb")
              ? "lb"
              : name.includes(" sec")
                ? "sec"
                : "reps",
        ),
      ),
    ) || p("Log a workout to see your trends.")
  );
}
function progress() {
  let value = "",
    unit = S.unit;
  return (
    "<h1>Progress</h1>" +
    title("Body weight") +
    card(
      grid(
        field("Weight", "", (v) => (value = v), true),
        select("Unit", ["lb", "kg"], unit, (v) => (unit = v)),
      ) +
        btn("Record weight", () => {
          if (!(value > 0)) return alert("Enter your weight.");
          S.body.push({ time: now(), value, unit });
          save();
          render();
        }) +
        join(["lb", "kg"], (u) => {
          let a = S.body.filter((b) => b.unit == u);
          return a.length
            ? chart(
                a.map((b) => [b.time, b.value]),
                u,
              )
            : "";
        }),
    ) +
    title("Exercise trends") +
    card(trends()) +
    join(
      ["strength", "optional", "manual"],
      (k) =>
        title(k[0].toUpperCase() + k.slice(1) + " history") +
        (join(
          S.history.filter((a) => a.type == k),
          (a) =>
            card(
              btn(
                esc(a.l) +
                  " · " +
                  date(a.end) +
                  (partial(a) ? " · Partial" : ""),
                () => session(a),
              ) + summary(a),
            ),
        ) || p("No sessions yet.")),
    )
  );
}
function download(data, ext) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: ext == "json" ? "application/json" : "text/csv" }),
  );
  a.download = "workout-private-" + date() + "." + ext;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function backup(track = true) {
  download(
    JSON.stringify({ format: 1, program: P.version, created: now(), data: S }),
    "json",
  );
  if (track) {
    S.exported = now();
    save(false);
    if (confirm("Did you save the private JSON file?")) {
      delete S.changed;
      save(false);
    }
    if (!modal.open) render();
  }
}
function csv() {
  let rows = [
    [
      "date",
      "session_id",
      "type",
      "template",
      "slot",
      "set",
      "set_id",
      "variant",
      "exercise",
      "block",
      "unit",
      "basis",
      "shared_load",
      "left_load",
      "right_load",
      "axis",
      "measure",
      "shared",
      "left",
      "right",
      "status",
      "left_status",
      "right_status",
      "left_band",
      "right_band",
      "body_weight",
      "notes",
    ],
  ];
  for (let a of S.history)
    a.slots.forEach((b, n) =>
      b.sets.forEach((z, m) => {
        let v = z.values,
          stat = (s) =>
            z.status[s] == "skip"
              ? "skipped"
              : z.status[s]
                ? "logged"
                : "pending",
          val = (s, k) => (+z.status[s] > 0 ? v[k + s] : ""),
          setup = (s) =>
            band(z) && effort(z)
              ? JSON.stringify(
                  Object.fromEntries(bandKeys.map((k) => [k, v[k + s]])),
                )
              : "";
        rows.push([
          new Date(a.end).toISOString(),
          a.id,
          a.type,
          a.l,
          n + 1,
          m + 1,
          z.id,
          z.variant,
          z.ex.name,
          z.block,
          load(z) ? z.unit : "",
          z.ex.basis,
          effort(z) ? v.load : "",
          both(z) && sides(z).length == 1 && complete(z)
            ? v.loadLeft
            : val("Left", "load"),
          both(z) && sides(z).length == 1 && complete(z)
            ? v.loadRight
            : val("Right", "load"),
          z.ex.resultAxis,
          z.ex.unit || "reps",
          val("", "result"),
          val("Left", "result"),
          val("Right", "result"),
          complete(z)
            ? "complete"
            : effort(z)
              ? "partial"
              : finished(z)
                ? "skipped"
                : "pending",
          ...(sides(z).length == 2 ? [stat("Left"), stat("Right")] : ["", ""]),
          setup("Left"),
          setup("Right"),
          "",
          a.note,
        ]);
      }),
    );
  for (let b of S.body) {
    let a = Array(27).fill("");
    a[0] = new Date(b.time).toISOString();
    a[2] = "body weight";
    a[10] = b.unit;
    a[25] = b.value;
    rows.push(a);
  }
  download(
    rows
      .map((a) =>
        a
          .map(
            (x) =>
              '"' +
              String(x ?? "")
                .replace(/^(?=\s*[=+@-])/, "'")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n"),
    "csv",
  );
}
async function restore(file) {
  if (!file) return;
  try {
    let x = JSON.parse(await file.text());
    if (
      x.format !== 1 ||
      !(x.program > 0 && x.program <= P.version) ||
      !x.created
    )
      throw Error();
    let a = valid(x.data);
    pop(
      "Restore private backup?",
      p("Exported " + stamp(x.created)) +
        p(
          a.history.length +
            " sessions · " +
            a.body.length +
            " weigh-ins · " +
            Object.keys(a.drafts).length +
            " drafts · Next " +
            a.next,
        ) +
        p("This replaces the local data in this browser.") +
        btn("Back up current data", () => backup(false)) +
        btn("Cancel", close) +
        btn(
          "Replace local data",
          async () => {
            if (pending) return;
            pending = true;
            await writes;
            try {
              if (failed) throw Error();
              a.revision = committed + 1;
              await write(a);
              committed = a.revision;
              S = a;
              tab = S.next;
              go("Today");
            } catch {
              alert(
                "Restore failed. Local data unchanged. Check storage and retry.",
              );
            } finally {
              pending = false;
            }
          },
          "danger",
        ),
    );
  } catch {
    alert(
      "Invalid or unsupported backup. Select a complete Workout Tracker JSON export. Nothing changed.",
    );
  } finally {
    if ($("#file")) $("#file").value = "";
  }
}
const statusUI = () =>
  '<div class="status">' +
  (ready == "Ready offline"
    ? '<span class="ready">● &nbsp;' + ready + "</span>"
    : ready == "Retry"
      ? btn("Retry offline setup", offline)
      : p(ready)) +
  "</div>";
function settings() {
  return (
    "<h1>Settings</h1>" +
    card(
      split("Program v" + P.version, statusUI()) +
        btn("Check for updates", offline) +
        (reg?.waiting
          ? Object.keys(S.drafts).length
            ? p("Update waiting until drafts are finished.")
            : btn("Apply update", () => {
                reg.waiting.postMessage("activate");
              })
          : "") +
        p(
          "Open the site in Chrome and bookmark it. Use the same browser and address for every workout. Home Screen installations may have separate storage.",
        ),
    ) +
    title("Logging") +
    card(
      select("Default weight unit", ["lb", "kg"], S.unit, (v) => {
        S.unit = v;
        save();
      }) +
        select(
          "Automatic rest in seconds",
          ["0", "30", "60", "90", "120", "150", "180", "240"],
          S.rest,
          (v) => {
            S.rest = +v;
            save();
          },
        ),
    ) +
    title("Private data") +
    card(
      p(
        "Records live only in this browser. Back up before deleting the app, clearing site data or switching browsers, phones or addresses.",
      ) +
        primary("Back up now", () => backup()) +
        p(
          "Private JSON · full restore. " +
            (S.exported
              ? "Last export requested " + stamp(S.exported)
              : "No exports yet."),
        ) +
        '<label class="file">Restore backup<input hidden id="file" type="file" onchange="restore(this.files[0])"></label>' +
        btn("Export CSV", csv) +
        p("CSV is for review only."),
    ) +
    p(
      "Athlete adapted from MakeHuman (CC0). Rendered with Three.js. Technique review pending.",
    )
  );
}
function statusChange(x) {
  ready = x;
  document
    .querySelectorAll(".status")
    .forEach(
      (el) =>
        (el.innerHTML =
          x == "Ready offline"
            ? '<span class="ready">● &nbsp;Ready offline</span>'
            : x == "Retry"
              ? btn("Retry offline setup", offline)
              : p(x)),
    );
}
let previousController = navigator.serviceWorker?.controller;
navigator.serviceWorker?.addEventListener("controllerchange", () => {
  if (previousController && !Object.keys(S.drafts).length) location.reload();
  else verify();
  previousController = navigator.serviceWorker.controller;
});
async function verify() {
  let c = navigator.serviceWorker.controller;
  if (!c) return statusChange("Retry");
  let ch = new MessageChannel();
  let timer = setTimeout(() => statusChange("Retry"), 10000);
  ch.port1.onmessage = (e) => {
    clearTimeout(timer);
    statusChange(e.data ? "Ready offline" : "Retry");
  };
  c.postMessage("verify", [ch.port2]);
}
async function offline() {
  try {
    statusChange("Checking offline…");
    let timeout = setTimeout(() => statusChange("Retry"), 18000);
    reg = await navigator.serviceWorker.register("./worker.js", {
      scope: "./",
      updateViaCache: "none",
    });
    if (reg.active) reg.update().catch(() => {});
    await navigator.serviceWorker.ready;
    clearTimeout(timeout);
    verify();
  } catch {
    statusChange("Retry");
  }
}
init();
