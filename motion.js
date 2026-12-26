// Original articulated figures. Coordinates in cm, axes forward, up and lateral.
const cues = {
  dead: "Brace before lifting. Keep the weight close and stand tall.",
  bench: "Plant your feet. Lower to chest height, then press up.",
  db_floor:
    "Lie flat with knees bent. Touch upper arms down gently, then press.",
  pushup: "Keep a straight body. Lower your chest and press away.",
  chin: "Use an underhand grip. Pull your chin above the bar and lower slowly.",
  lunge: "Step back and bend both knees. Return and alternate legs.",
  split:
    "Keep a staggered stance. Lower straight down and press through the front foot.",
  db_tri: "Keep upper arms still. Bend elbows beside your head and extend.",
  high: "Drive through the hips. Lead with elbows and keep the load close.",
  squat: "Brace and sit down between your feet. Drive through the whole foot.",
  ohp: "Brace your trunk. Press overhead without arching.",
  row: "Hinge and hold your back steady. Draw the weight toward your ribs.",
  bridge:
    "Keep feet planted and secure the load. Squeeze glutes to raise your hips.",
  dip: "Support yourself on the bars. Bend your elbows and press up smoothly.",
  curl: "Keep elbows close. Curl up and lower slowly.",
  external_rotation:
    "Tuck the elbow. Rotate the forearm outward against the band.",
  internal_rotation:
    "Keep the elbow tucked. Rotate inward without twisting your trunk.",
  wall_plus:
    "Keep your body straight. Push the wall away and reach at the top.",
  suitcase_hold:
    "Stand tall with one light bell. Maintain level shoulders and a neutral wrist.",
  abduction: "Hold a support. Move one leg sideways without leaning.",
  dorsiflex:
    "Secure the low anchor in front. Pull the forefoot up and return slowly.",
  eversion:
    "Anchor toward the midline. Turn the foot outward with the knee still.",
  suitcase_march:
    "Keep shoulders level. March slowly and switch hands after the interval.",
  dead_bug:
    "Keep the lower back steady. Extend opposite arm and leg, then return.",
  pallof:
    "Stand side-on to a chest anchor. Press straight out without turning.",
  weighted_wall_sit:
    "Rest your back against a wall. Secure the weight on your lap and hold.",
};
const family = (id) =>
  ({
    db_dead: "dead",
    bb_bench: "bench",
    bw_chin: "chin",
    db_tri_one: "db_tri",
    bb_high: "high",
    db_squat: "squat",
    db_ohp: "ohp",
    db_row: "row",
    plate_bridge: "bridge",
    bw_dip: "dip",
    db_curl: "curl",
  })[id] || id;
const plus = (a, b) => a.map((v, i) => v + b[i]),
  scale = (a, n) => a.map((v) => v * n),
  diff = (a, b) => plus(a, scale(b, -1)),
  mix = (a, b, t) => plus(a, scale(diff(b, a), t)),
  mag = (a) => Math.hypot(...a),
  unit = (a) => scale(a, 1 / (mag(a) || 1)),
  dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const offset = (a, x = 0, y = 0, z = 0) => plus(a, [x, y, z]);
function joint(a, b, pole, l1, l2) {
  const dir = unit(diff(b, a)),
    d = Math.min(l1 + l2, mag(diff(b, a))) || 0.001;
  const center = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    radius = Math.sqrt(Math.max(0, l1 * l1 - center * center));
  return plus(
    plus(a, scale(dir, center)),
    scale(unit(diff(pole, scale(dir, dot(dir, pole)))), radius),
  );
}
function pose(id, t = 0, alt = false, model = false) {
  const f = family(id),
    e = E[id],
    is = (...xs) => xs.includes(f),
    rad = Math.PI / 180,
    cos = Math.cos,
    sin = Math.sin;
  const lying = is("bench", "db_tri", "db_floor", "bridge", "dead_bug"),
    bench = is("bench", "db_tri"),
    seated = is("eversion", "dorsiflex", "weighted_wall_sit"),
    over = is("chin", "ohp");
  let angle = is(
    "high",
    "ohp",
    "curl",
    "chin",
    "dip",
    "abduction",
    "suitcase_hold",
    "suitcase_march",
    "external_rotation",
    "internal_rotation",
    "eversion",
  )
    ? 63
    : is("dead", "row", "squat", "lunge", "split")
      ? 42
      : lying
        ? 23
        : 17;
  if (is("squat")) angle = 33;
  if (is("pallof")) angle = 42;
  if (is("eversion")) angle = 77;
  if (is("db_tri")) angle = 31;
  let pitch = is("external_rotation", "internal_rotation", "eversion")
    ? 0.36
    : lying
      ? 0.23
      : 0.13;
  let height = over
    ? 244
    : lying
      ? bench
        ? 155
        : 127
      : is("row", "pushup")
        ? is("row")
          ? 154
          : 103
        : 204;
  let width = Math.max(height * 1.25, lying || is("pushup") ? 252 : 218);
  let theta = angle * rad,
    ss = sin(theta),
    cc = cos(theta);
  let cx = seated ? 32 : is("lunge", "split") ? -20 : is("wall_plus") ? 35 : 0;
  const fmt = (n) => Math.round(n * 10) / 10;
  const project = ([x, y, z]) => [
    fmt(width / 2 + (x - cx) * cc - z * ss),
    fmt(height - 17 - y + ((x - cx) * ss + z * cc) * pitch),
  ];
  let out = "";
  const line = (a, b, c, w) =>
      (out +=
        '<path d="M' +
        a +
        "L" +
        b +
        '" stroke="' +
        c +
        '" stroke-width="' +
        w +
        '" stroke-linecap="round"/>'),
    ellipse = (a, u, v, c) =>
      (out +=
        '<ellipse cx="' +
        a[0] +
        '" cy="' +
        a[1] +
        '" rx="' +
        u +
        '" ry="' +
        v +
        '" fill="' +
        c +
        '"/>'),
    poly = (pts, c) =>
      (out += '<path d="M' + pts.join("L") + 'Z" fill="' + c + '"/>'),
    rod = (a, b, c, w) => line(project(a), project(b), c, w),
    ball = (a, r, c) => ellipse(project(a), r, r, c),
    shade = "#16171c",
    steel = "#a6aaba",
    white = "#f8f8fa",
    bright = "#ff3948",
    darkRed = "#991624",
    rubber = "#30323b",
    gold = "#ffd370";
  function taper(a, b, u, v, c) {
    let A = project(a),
      B = project(b),
      vec = unit(diff(B, A)),
      perp = [-vec[1], vec[0]],
      p = scale(perp, u),
      q = scale(perp, v);
    poly([plus(A, p), plus(B, q), diff(B, q), diff(A, p)], c);
    ellipse(A, u, u, c);
    ellipse(B, v, v, c);
  }
  let hip = [0, 94, 0],
    lean = 0,
    headTilt = 0;
  if (is("dead")) {
    hip = [-31 * (1 - t), 49 + 44 * t, 0];
    lean = 49 * (1 - t);
  }
  if (is("row")) {
    hip = [-22, 85, 0];
    lean = 61;
  }
  if (is("squat")) {
    hip = [-31 * t, 93 - 43 * t, 0];
    lean = 31 * t;
  }
  if (is("lunge", "split")) {
    hip = [
      -19 * t - (is("split") ? 9 : 0),
      93 - 38 * t - (is("split") ? 9 : 0),
      0,
    ];
    lean = 10 * t;
  }
  if (is("high")) {
    let q = Math.max(0, 1 - t * 2) ** 2;
    hip = [-8 * q, 93 - 8 * q, 0];
    lean = 12 * q;
  }
  if (is("chin")) hip = [-4, 101 + 47 * t, 0];
  if (is("dip")) {
    hip = [-4, 110 - 27 * t, 0];
    lean = 8 + 9 * t;
  }
  if (is("weighted_wall_sit")) hip = [-12, 51, 0];
  if (is("dorsiflex", "eversion")) hip = [-22, 55, 0];
  if (is("wall_plus")) {
    lean = 22 - 10 * t;
    hip = [89 * sin(lean * rad), 7 + 89 * cos(lean * rad), 0];
  }
  if (is("pushup")) {
    lean = 71 + 15 * t;
    hip = [-8, 51 - 29 * t, 0];
  }
  if (lying) {
    lean = -90;
    hip = [4, bench ? 56 : 15, 0];
  }
  if (is("bridge")) {
    lean = -90 - 37 * t;
    hip = [-42 + 46 * cos(37 * t * rad), 15 + 46 * sin(37 * t * rad), 0];
  }
  let spine = [sin(lean * rad), cos(lean * rad), 0],
    forward = [spine[1], -spine[0], 0];
  let shoulder = plus(hip, scale(spine, 46));
  if (is("suitcase_hold", "weighted_wall_sit")) shoulder[1] += t * 1.1;
  const head = plus(plus(shoulder, scale(spine, 19)), scale(forward, 3));
  function rig(s) {
    let h = offset(hip, 0, 0, s * 11),
      a = [0, 7, s * 14],
      footTilt = 0,
      footTurn = 0,
      knee,
      pole = [1, 0, s * 0.1];
    if (is("squat")) {
      a[2] = s * 21;
      pole = [1, 0, s * 0.37];
    }
    if (is("lunge", "split") && s == (alt && is("lunge") ? -1 : 1)) {
      let z = is("split") ? 1 : Math.sin(t * 1.571);
      a = [-65 * z, 7 + 13 * z + 9 * sin(z * Math.PI), s * 12];
      footTilt = 54 * z;
    }
    if (is("abduction") && s == 1) {
      a = [1, 7 + 14 * t, 14 + 41 * t];
      pole = [1, 0, 0];
    }
    if (is("suitcase_march") && s == (alt ? 1 : -1)) {
      let ang = rad * (6 + 77 * t);
      knee = offset(h, 43 * sin(ang), -43 * cos(ang));
      a = offset(knee, -5, -44);
    }
    if (is("chin", "dip")) {
      knee = offset(h, 8, -42);
      a = offset(knee, -41, -13);
      footTilt = 54;
    }
    if (bench) a = [43, 7, s * 29];
    if (is("db_floor", "bridge")) a = [46, 7, s * 16];
    if (is("dead_bug")) {
      let n = s == (alt ? -1 : 1) ? t : 0;
      knee = offset(h, 42 * sin(1.34 * n), 42 * cos(1.34 * n));
      a = offset(knee, 43, -3 * n);
      footTilt = -72;
    }
    if (is("pushup")) {
      a = [-89, 20, s * 10];
      knee = mix(h, a, 0.5);
      footTilt = 85;
    }
    if (seated) {
      a = [hip[0] + 43, 7, s * 18];
      if (s == 1) {
        if (is("dorsiflex")) footTilt = -44 * t;
        if (is("eversion")) footTurn = t * 32;
      }
    }
    knee = knee || joint(h, a, pole, 43, 44);
    let tip = offset(
      a,
      16 * cos(footTilt * rad) * cos(footTurn * rad),
      -16 * sin(footTilt * rad),
      16 * sin(footTurn * rad),
    );
    let sh = offset(shoulder, 2, 0, s * 21),
      elbow,
      hand = offset(sh, 3, -58, s * 7),
      bend = [-1, 0, s * 0.25];
    if (is("dead", "row", "high")) {
      let x = is("dead") ? 8 : is("row") ? 26 - 19 * t : 14;
      let y =
        sh[1] - Math.sqrt(Math.max(0, 59 ** 2 - (sh[0] - x) ** 2 - 9 ** 2));
      hand = [
        x,
        y + (is("row") ? 36 * t : is("high") ? 53 * t : 0),
        s * (is("high") ? 22 : 27),
      ];
      if (is("high")) bend = [0, 1, s * 1.3];
      if (id == "db_row" && s < 0) hand = offset(knee, 1, 6);
    }
    if (is("lunge", "squat")) {
      hand = offset(
        sh,
        id == "db_squat" ? 13 : -10,
        6,
        s * (id == "db_squat" ? 26 : 43) - s * 21,
      );
      bend = [-0.45, -1, 0];
    }
    if (is("split")) hand = offset(sh, 0, -59, s * 6);
    if (is("curl")) {
      elbow = offset(sh, 0, -26, s * 5);
      hand = offset(
        elbow,
        34 * sin(0.15 + t * 2.48),
        -34 * cos(0.15 + t * 2.48),
      );
    }
    if (is("ohp")) {
      hand = offset(sh, 18 - 17 * t, 3 + 55 * t, s * (14 - 7 * t));
      bend = [0.3, -1, s * 0.9];
    }
    if (is("bench", "db_floor")) {
      hand = offset(
        sh,
        15 - 14 * t,
        (id === "db_floor" ? 33 : 17) +
          (id === "db_floor" ? 26 : id === "bb_bench" ? 40 : 43) * t,
        s * (id == "bb_bench" ? 18 : 21 - 17 * t),
      );
      bend = [0.72, -1, s * 1.12];
    }
    if (is("db_tri")) {
      elbow = offset(sh, -2, 26, 0);
      hand = offset(
        elbow,
        -34 * sin(0.22 + t * 1.42),
        34 * cos(0.22 + t * 1.42),
      );
      if (id == "db_tri_one" && s < 0) {
        elbow = offset(sh, 28, 6);
        hand = offset(elbow, 24, 2, -s * 10);
      }
    }
    if (is("pushup", "wall_plus")) {
      hand = is("pushup") ? [40, 11, s * 24] : [85, 145, s * 25];
      bend = is("pushup") ? [-1, 0, s * 0.55] : [-1, -1, s * 0.7];
    }
    if (is("chin")) {
      hand = [14, 203, s * 26];
      bend = [0.2, -1, s];
    }
    if (is("dip")) hand = [4, 108, s * 30];
    if (is("bridge")) hand = offset(hip, 0, 14, s * 9);
    if (is("dead_bug")) {
      let n = s == (alt ? 1 : -1) ? t : 0;
      hand = offset(sh, -59 * sin(n * 1.41), 59 * cos(n * 1.41));
      elbow = mix(sh, hand, 0.5);
    }
    if (is("external_rotation", "internal_rotation") && s == 1) {
      let n = is("external_rotation") ? t : 1 - t;
      elbow = offset(sh, 1, -30, 4);
      hand = offset(
        elbow,
        29 * cos(-0.76 + 1.65 * n),
        0,
        29 * sin(-0.76 + 1.65 * n),
      );
    }
    if (is("pallof")) {
      hand = offset(shoulder, 17 + 38 * t, -5, s * 3);
      bend = [-0.3, -1, s];
    }
    if (is("abduction") && s == -1) hand = [6, 110, -55];
    if (seated) {
      hand = offset(hip, 34, 15, s * 10);
      bend = [-1, -1, 0];
    }
    elbow = elbow || joint(sh, hand, bend, 26, 35);
    return { s, h, knee, a, tip, sh, elbow, hand, footTilt, footTurn };
  }
  const far = rig(-1),
    near = rig(1);

  if (model)
    return { id, f, e, far, near, hip, lean, angle, pitch, height, cx };
  // Camera-facing silhouettes with separate layers for the rear and front limbs.
  let base = project([cx, 0, 0]);
  ellipse(base, width * 0.44, 11, "#101114");
  ellipse(base, width * 0.32, 7, "#08090b");
  function rack(p, q) {
    rod(p, q, "#08090b", 6);
    rod(p, q, "#818590", 3);
  }
  function anchor(a, b) {
    let c = project(a),
      v = project(b);
    line(offset2(c, 0, -12), offset2(c, 0, 12), steel, 5);
    ellipse(c, 5, 5, shade);
    ellipse(c, 3, 3, gold);
    line(c, v, gold, 2.6);
    let n = unit(diff(c, v)),
      u = [-n[1], n[0]],
      m = mix(c, v, 0.56);
    poly(
      [
        plus(m, scale(n, 5)),
        plus(diff(m, scale(n, 5)), scale(u, 4)),
        diff(diff(m, scale(n, 5)), scale(u, 4)),
      ],
      gold,
    );
  }
  function offset2(v, x, y) {
    return [v[0] + x, v[1] + y];
  }
  if (bench || is("eversion", "dorsiflex")) {
    let x = bench ? -82 : -46,
      x2 = bench ? 28 : 5,
      y = bench ? 40 : 41;
    for (let m of [x + 10, x2 - 7]) {
      rack([m, 0, -20], [m, 0, 20]);
      rack([m, 0, 0], [m, y, 0]);
    }
    rod([x, y - 3, 0], [x2, y - 3, 0], "#08090b", 13);
    rod([x, y, 0], [x2, y, 0], "#656972", 9);
  }
  if (is("wall_plus", "weighted_wall_sit")) {
    let x = is("wall_plus") ? 90 : -26;
    poly(
      [
        [x, 0, -45],
        [x, 170, -45],
        [x, 170, 45],
        [x, 0, 45],
      ].map(project),
      "#45464e",
    );
    rack([x, 0, -45], [x, 170, -45]);
  }
  if (is("chin")) {
    rack([7, 203, -80], [7, 203, 80]);
    for (let s of [-1, 1]) rack([7, 203, s * 78], [7, 220, s * 78]);
  }
  if (is("abduction")) rack([6, 0, -55], [6, 112, -55]);
  if (is("pallof")) anchor([0, 144, -103], far.hand);
  function leg({ s, h, knee: k, a, tip }) {
    let back = s < 0,
      c = back ? "#8d5042" : "#d78b66",
      cloth = back ? "#343844" : "#525766";
    taper(h, k, 11, 6, c);
    taper(k, mix(k, a, 0.34), 6, 7, c);
    taper(mix(k, a, 0.34), a, 7, 3.8, c);
    taper(mix(k, a, 0.66), a, 5.7, 4.8, back ? "#90929b" : "#f5f3f0");
    for (let n of [0.68, 0.75])
      ball(mix(k, a, n), 5.6, back ? "#7e7d87" : white);
    taper(h, mix(h, k, 0.58), 12.2, 9.8, cloth);
    rod(
      offset(h, 0, 0, s * 10),
      offset(mix(h, k, 0.54), 0, 0, s * 9),
      back ? "#69212b" : bright,
      2.2,
    );
    let A = project(a),
      B = project(tip);
    if (Math.abs(tip[1] - a[1]) < 0.01) B[1] = A[1];
    let d = unit(diff(B, A)),
      p = [-d[1], d[0]];
    function pt(x, y) {
      return plus(plus(A, scale(d, x)), scale(p, y));
    }
    let len = Math.max(8, mag(diff(B, A)));
    poly(
      [
        pt(-5, -4),
        pt(2, -5),
        pt(len - 2, 0),
        pt(len + 4, 2),
        pt(len + 4, 6),
        pt(-6, 6),
      ],
      back ? "#545967" : "#c7cad0",
    );
    line(pt(-5, 5), pt(len + 3, 5), back ? "#90929b" : white, 3.4);
    line(pt(-2, 1), pt(len * 0.55, 0), darkRed, 2.4);
  }
  function torso() {
    let mid = mix(hip, shoulder, 0.48),
      belt = mix(hip, shoulder, 0.18),
      w = 12 + ss * 7;
    taper(hip, belt, 11 + ss * 5, 12 + ss * 3, "#484d5a");
    taper(belt, mid, 12 + ss * 3, 13 + ss * 2, darkRed);
    taper(mid, shoulder, 13 + ss * 2, w, bright);
    taper(belt, shoulder, 11 + ss * 2, w - 2, "#ef2737");
    let A = project(shoulder),
      B = project(belt),
      d = unit(diff(B, A)),
      n = [d[1], -d[0]];
    poly(
      [
        diff(A, scale(n, w - 2)),
        diff(B, scale(n, 12)),
        diff(B, scale(n, 4)),
        diff(mix(A, B, 0.52), scale(n, 6)),
      ],
      darkRed,
    );
    line(plus(A, scale(n, 2)), plus(A, scale(n, 7)), white, 1.9);
    let C = project(head),
      u = unit(diff(C, A)),
      side = [-u[1], u[0]];
    function pt(x, y) {
      return plus(plus(C, scale(side, x)), scale(u, y));
    }
    line(A, C, "#ad6249", 11);
    poly(
      [
        pt(-8, 3),
        pt(1, 11),
        pt(9, 5),
        pt(9, 1),
        pt(11, -2),
        pt(9, -3),
        pt(8, -9),
        pt(3, -10),
        pt(-6, -5),
      ],
      "#edaa80",
    );
    ellipse(pt(-1, 2), 9, 9, "#e49a71");
    poly(
      [
        pt(-9, -3),
        pt(-11, 5),
        pt(-7, 11),
        pt(1, 13),
        pt(10, 11),
        pt(9, 6),
        pt(4, 6),
        pt(1, 1),
        pt(-3, -2),
        pt(-4, -6),
      ],
      "#111217",
    );
    line(pt(-7, 8), pt(1, 11), "#3a383e", 2);
    ellipse(pt(-2, -1), 2, 2.7, "#ebaa83");
    line(pt(5, 1), pt(7, 1), shade, 1.4);
  }
  function plate(point, r, face = ss) {
    let c = project(point),
      w = Math.max(3.7, face * r);
    for (let [k, col] of [
      [1, "#0c0d0f"],
      [0.92, "#777d89"],
      [0.84, "#2b2e35"],
      [0.7, "#17191f"],
      [0.61, "#343741"],
      [0.27, "#dd293b"],
      [0.14, "#c5cad4"],
    ])
      ellipse(c, w * k, r * k, col);
  }
  function dumbbell(point, along = false) {
    let dir = along ? [1, 0, 0] : [0, 0, 1],
      a = plus(point, scale(dir, -10)),
      b = plus(point, scale(dir, 10)),
      face = along ? cc : ss;
    plate(a, 8, face);
    rod(a, b, steel, 3.4);
    plate(b, 8, face);
  }
  function arm({ sh, elbow: b, hand: c, s }) {
    let back = s < 0,
      color = back ? "#ae6550" : "#eba57d",
      shadow = back ? "#884732" : "#bd6f53";
    if (is("dip")) {
      rack([-28, 108, s * 30], [32, 108, s * 30]);
      rack([30, 108, s * 30], [30, 0, s * 30]);
    }
    taper(sh, b, 8.3, 5.2, shadow);
    taper(sh, mix(sh, b, 0.66), 8, 6.1, color);
    taper(b, mix(b, c, 0.29), 5.5, 6, color);
    taper(mix(b, c, 0.29), c, 6, 3.3, color);
    taper(sh, mix(sh, b, 0.26), 8.9, 8.1, back ? darkRed : "#f83a43");
    rod(mix(b, c, 0.77), mix(b, c, 0.86), shade, 8);
    ball(c, 5.1, color);
    if (
      e?.needs.includes("db_pair") ||
      (s > 0 && ["db_row", "db_tri_one"].includes(id))
    )
      dumbbell(c, is("split", "db_dead", "db_tri", "db_row", "db_squat"));
    if (is("suitcase_hold", "suitcase_march") && s == 1) {
      let x = project(c);
      out +=
        '<path d="M' +
        offset2(x, -7, 10) +
        'q-4 -12 7 -12t7 12" fill="none" stroke="#aeb4c2" stroke-width="4"/>';
      ellipse(offset2(x, 0, 16), 12, 11, "#0c0d11");
      ellipse(offset2(x, 0, 15), 10, 9, "#525662");
      ellipse(offset2(x, 0, 16), 6, 6, bright);
    }
  }
  const backRack = id === "lunge" || id === "squat";
  if (backRack) {
    const center = mix(far.hand, near.hand, 0.5);
    rod(offset(center, 0, 0, -61), center, steel, 3.4);
    for (const z of [-51, -55]) plate(offset(center, 0, 0, z), 17);
  }
  leg(far);
  arm(far);
  leg(near);
  torso();
  if (is("bridge")) {
    let p = offset(hip, 0, 13);
    if (id == "bridge") dumbbell(p);
    else {
      ellipse(project(p), 18, 6, "#999fab");
      ellipse(project(p), 13, 4, shade);
    }
  }
  if (id == "weighted_wall_sit") plate(offset(hip, 31, 13), 12);
  if (id == "dip" || id == "chin") {
    rod(hip, offset(hip, 0, -22), steel, 2);
    plate(offset(hip, 0, -25), 11, 1);
  }
  arm(near);
  if (e?.needs.includes("barbell")) {
    let c = mix(far.hand, near.hand, 0.5),
      r = is("dead") ? 21 : is("curl", "high", "ohp") ? 13 : 17;
    let a = offset(c, 0, 0, -61),
      b = offset(c, 0, 0, 61);
    let handle = is("lunge", "squat") ? offset(c, 0, 0, 6) : a;
    rod(handle, b, "#0c0e11", 5.3);
    rod(handle, b, "#d2d6dd", 3.4);
    for (let hand of [near.hand, far.hand]) ball(hand, 3.2, "#e69770");
    for (let s of backRack ? [1] : [-1, 1]) {
      plate(offset(c, 0, 0, s * 51), r);
      plate(offset(c, 0, 0, s * 55), r);
      ball(offset(c, 0, 0, s * 60), 2.6, white);
    }
  }
  if (is("external_rotation", "internal_rotation"))
    anchor([18, 119, is("external_rotation") ? -90 : 94], near.hand);
  if (is("abduction")) {
    let a = mix(near.h, near.knee, 0.75),
      b = mix(far.h, far.knee, 0.75);
    rod(a, b, gold, 8);
    rod(a, b, "#bd6d2d", 2);
  }
  if (is("eversion", "dorsiflex"))
    anchor(is("eversion") ? [40, 8, -52] : [102, 7, 18], near.tip);
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    width +
    " " +
    height +
    '" role="img" aria-label="' +
    esc(e?.name + " • " + (cues[f] || "")) +
    '">' +
    out +
    "</svg>"
  );
}

const guideFrames = {
  dead: 0,
  db_dead: 0,
  bench: 0.55,
  bb_bench: 0.55,
  db_floor: 0.55,
  pushup: 0.55,
  chin: 0,
  bw_chin: 0,
  lunge: 0.8,
  split: 0.8,
  db_tri: 0,
  high: 0.55,
  bb_high: 0.55,
  squat: 0.8,
  db_squat: 0.8,
  ohp: 0.55,
  db_ohp: 0.55,
  row: 0.55,
  db_row: 0.55,
  bridge: 0.55,
  plate_bridge: 0.55,
  dip: 0.55,
  bw_dip: 0.55,
  curl: 0.55,
  db_curl: 0.55,
  db_tri_one: 0,
  external_rotation: 0.55,
  internal_rotation: 0.55,
  wall_plus: 0.55,
  suitcase_hold: 0.55,
  abduction: 0.8,
  dorsiflex: 0.55,
  eversion: 0.55,
  suitcase_march: 0.8,
  dead_bug: 0.8,
  pallof: 0.55,
  weighted_wall_sit: 0.55,
};
