// A top-down practice simulator for a two-wheel SPIKE Prime style robot with one arm.
// All distances are millimetres. The field is the usual 93 x 45 inch competition mat.
const Sim = (() => {
  const W = 2362, H = 1143, HOME = 420, MATCH = 150;
  const SAMPLE = `# Practice code. Press Run!
motors AB
speed 50
move forward 36 cm
turn right 90
move forward 30 cm
`;
  const DEFAULT_ITEMS = () => ({ crate: [560, 780], zone: [900, 780], lever: [700, 430], ring: [1100, 930] });

  /* ---------- reading code ---------- */
  // Turns the text into a tree of commands. Throws a readable message on a bad line.
  function parse(source) {
    const root = [], defs = {}, stack = [root];
    source.split("\n").forEach((raw, n) => {
      const words = raw.replace(/#.*/, "").trim().split(/\s+/).filter(Boolean);
      if (!words.length) return;
      const [cmd, ...a] = words, fail = why => { throw new Error(`Line ${n + 1}: ${why}`); };
      const top = stack[stack.length - 1];
      if (cmd === "end") { if (stack.length === 1) fail("“end” without a repeat or define"); stack.pop(); return; }
      if (cmd === "repeat") { const c = { cmd, a, body: [] }; top.push(c); stack.push(c.body); return; }
      if (cmd === "define") { if (!a.length) fail("give your block a name"); const body = []; defs[a[0]] = { params: a.slice(1), body }; stack.push(body); return; }
      const need = { motors: 1, speed: 1, distance: 1, move: 2, turn: 2, steer: 2, motor: 3, motorspeed: 2, wait: 1, start: 1, stop: 0, call: 1 }[cmd];
      if (need === undefined) fail(`I don't know “${cmd}”`);
      if (a.length < need) fail(`“${cmd}” needs more after it`);
      top.push({ cmd, a, line: n + 1 });
    });
    if (stack.length > 1) throw new Error("A repeat or define is missing its “end”.");
    return { main: root, defs };
  }

  /* ---------- reading SPIKE project files (.llsp3 word blocks) ---------- */
  async function unzip(buffer) {
    const view = new DataView(buffer), bytes = new Uint8Array(buffer), files = {};
    let end = bytes.length - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error("That file isn't a SPIKE project.");
    let p = view.getUint32(end + 16, true);
    for (let i = 0; i < view.getUint16(end + 10, true); i++) {
      const method = view.getUint16(p + 10, true), size = view.getUint32(p + 20, true), nameLen = view.getUint16(p + 28, true);
      const local = view.getUint32(p + 42, true);
      const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.slice(start, start + size);
      files[name] = async () => method === 0 ? data.buffer
        : new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
      p += 46 + nameLen + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    }
    return files;
  }

  function blocksToText(project) {
    const out = [], skipped = new Set();
    for (const target of project.targets) {
      const blocks = target.blocks || {};
      const value = (b, name) => {
        const field = b.fields?.[name];
        if (field) return String(field[0]);
        const input = b.inputs?.[name];
        if (!input) return null;
        const ref = input[1];
        if (Array.isArray(ref)) return String(ref[1]);
        const child = blocks[ref];
        if (!child) return null;
        if (child.opcode.startsWith("argument_reporter")) return clean(child.fields.VALUE[0]);
        if (child.shadow) return String(Object.values(child.fields)[0][0]);
        skipped.add(child.opcode); return "0";
      };
      const clean = s => String(s).trim().replace(/\s+/g, "_");
      const blockName = code => clean(code.replace(/%[sbn]/g, "").trim()) || "my_block";
      const unit = u => ({ inches: "in", inch: "in", cm: "cm", rotations: "rotations", degrees: "degrees", seconds: "seconds" })[u] || u || "rotations";
      const back = d => /back|counter/i.test(d || "");
      const walk = (id, pad) => {
        for (; id; id = blocks[id].next) {
          const b = blocks[id], op = b.opcode, v = n => value(b, n), add = line => out.push(pad + line);
          if (/_setMovementPair$/.test(op)) add(`motors ${v("PAIR")}`);
          else if (/_movementSpeed$/.test(op)) add(`speed ${v("SPEED")}`);
          else if (/flippermove_setDistance$/.test(op)) add(`distance ${v("DISTANCE")} ${unit(v("UNIT"))}`);
          else if (op === "flippermove_move") {
            const d = String(v("DIRECTION"));
            if (/clockwise/i.test(d)) add(`steer ${back(d) ? -100 : 100} ${v("VALUE")} ${unit(v("UNIT"))}`);
            else add(`move ${back(d) ? "back" : "forward"} ${v("VALUE")} ${unit(v("UNIT"))}`);
          }
          else if (op === "flippermove_steer") add(`steer ${v("STEERING")} ${v("VALUE")} ${unit(v("UNIT"))}`);
          else if (op === "flippermove_startSteer") add(`start ${v("STEERING")}`);
          else if (op === "flippermove_startMove") add(`start ${back(v("DIRECTION")) ? "back" : "0"}`);
          else if (op === "flippermove_stopMove") add("stop");
          else if (op === "flippermotor_motorTurnForDirection") add(`motor ${v("PORT")} ${back(v("DIRECTION")) ? "ccw" : "cw"} ${v("VALUE")} ${unit(v("UNIT"))}`);
          else if (op === "flippermotor_motorSetSpeed") add(`motorspeed ${v("PORT")} ${v("SPEED")}`);
          else if (op === "control_wait") add(`wait ${v("DURATION")}`);
          else if (op === "control_repeat") { add(`repeat ${v("TIMES")}`); walk(b.inputs.SUBSTACK?.[1], pad + "  "); add("end"); }
          else if (op === "procedures_call") add(`call ${[blockName(b.mutation.proccode), ...JSON.parse(b.mutation.argumentids).map(a => value(b, a) ?? 0)].join(" ")}`);
          else { skipped.add(op); add(`# not supported yet: ${op}`); }
        }
      };
      for (const b of Object.values(blocks)) {
        if (b.opcode === "procedures_definition") {
          const proto = blocks[b.inputs.custom_block[1]].mutation;
          out.push(`define ${[blockName(proto.proccode), ...JSON.parse(proto.argumentnames).map(clean)].join(" ")}`);
          walk(b.next, "  "); out.push("end", "");
        }
      }
      for (const b of Object.values(blocks)) if (b.topLevel && /whenProgramStarts$/.test(b.opcode)) walk(b.next, "");
    }
    return { text: out.join("\n") + "\n", skipped: [...skipped] };
  }

  async function readProject(buffer) {
    const outer = await unzip(buffer);
    if (!outer["scratch.sb3"]) throw new Error("This looks like a Python project. Only Word Block projects work for now.");
    const inner = await unzip(await outer["scratch.sb3"]());
    return blocksToText(JSON.parse(new TextDecoder().decode(await inner["project.json"]())));
  }

  /* ---------- the robot ---------- */
  let root, ctx, mat, items, start, bot, world, program, timer, speedUp = 1, drag = null;

  function reset() {
    clearInterval(timer); timer = program = null;
    bot = { x: start[0], y: start[1], dir: start[2], arm: 0, path: [] };
    world = { time: 0, crate: [...items.crate], ring: [...items.ring], hooked: false, lever: false, done: new Set() };
    draw();
  }
  const rad = () => bot.dir * Math.PI / 180;
  // The arm's tip reaches less far forward as it lifts.
  const reach = () => 95 + 115 * Math.cos((90 - bot.arm) * Math.PI / 180);
  const tip = () => [bot.x + Math.sin(rad()) * reach(), bot.y - Math.cos(rad()) * reach()];
  const near = (a, b, d) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;
  const inHome = p => Math.hypot(p[0], H - p[1]) < HOME;

  function physics() {
    // Push the crate away from the robot body, and from the arm when it is down.
    const push = (px, py, r) => {
      const dx = world.crate[0] - px, dy = world.crate[1] - py, d = Math.hypot(dx, dy), min = r + 45;
      if (d < min && d > 0) { world.crate[0] = Math.max(45, Math.min(W - 45, px + dx / d * min)); world.crate[1] = Math.max(45, Math.min(H - 45, py + dy / d * min)); }
    };
    push(bot.x, bot.y, 95);
    if (bot.arm > 65) push(...tip(), 25);
    if (world.hooked) world.ring = tip();
    if (near(world.crate, items.zone, 75)) world.done.add("crate"); else world.done.delete("crate");
    if (world.hooked && inHome(world.ring)) world.done.add("ring");
    if (world.lever) world.done.add("lever");
    if (world.done.size === 3 && inHome([bot.x, bot.y])) world.done.add("home");
  }

  // Each command is a generator: it yields once per time step of dt seconds.
  function* execute(list, env, vars, depth) {
    const dt = 1 / 60;
    const number = w => { const v = Number(w in vars ? vars[w] : w); if (!Number.isFinite(v)) throw new Error(`“${w}” is not a number`); return v; };
    const word = w => w in vars ? String(vars[w]) : w;
    const circ = () => Math.PI * env.wheel;
    const speed = pct => Math.max(-100, Math.min(100, pct)) / 100 * 1000 / 360; // rotations per second
    // How far the faster wheel rolls, in mm.
    const rolled = (amount, u) => u === "cm" ? amount * 10 / env.perRotation * circ()
      : u === "in" ? amount * 25.4 / env.perRotation * circ()
      : u === "degrees" ? amount / 360 * circ() : u === "seconds" ? amount * Math.abs(speed(env.speed)) * circ() : amount * circ();
    const ratios = s => { s = Math.max(-100, Math.min(100, s)); return s >= 0 ? [1, 1 - s / 50] : [1 + s / 50, 1]; };

    function step(left, right, t) {
      const forward = (left + right) / 2 * t, turn = (left - right) / env.track * t;
      bot.dir += turn * 180 / Math.PI;
      bot.x = Math.max(90, Math.min(W - 90, bot.x + Math.sin(rad()) * forward));
      bot.y = Math.max(90, Math.min(H - 90, bot.y - Math.cos(rad()) * forward));
    }
    function* drive(left, right, mm) {
      const v = speed(env.speed) * circ();
      if (!v) return;
      let time = Math.abs(mm / v);
      const sign = Math.sign(mm) || 1;
      while (time > 1e-9) { const t = Math.min(dt, time); time -= t; step(left * v * sign, right * v * sign, t); yield t; }
    }

    for (const c of list) {
      const a = c.a;
      switch (c.cmd) {
        case "motors": env.pair = word(a[0]).toUpperCase(); break;
        case "speed": env.speed = number(a[0]); break;
        case "distance": env.perRotation = number(a[0]) * (a[1] === "in" ? 25.4 : 10) || env.perRotation; break;
        case "move": yield* drive(1, 1, rolled(number(a[1]), a[2] || "cm") * (word(a[0]) === "back" ? -1 : 1)); break;
        case "turn": { const deg = number(a[1]), s = word(a[0]) === "left" ? -1 : 1; yield* drive(s, -s, deg / 360 * Math.PI * env.track); break; }
        case "steer": yield* drive(...ratios(number(a[0])), rolled(number(a[1]), a[2] || "rotations")); break;
        case "start": env.moving = word(a[0]) === "back" ? [-1, -1] : ratios(number(a[0])); break;
        case "stop": env.moving = null; break;
        case "motorspeed": env.armSpeed = number(a[1]); break;
        case "motor": {
          if (env.pair.includes(word(a[0]).toUpperCase())) throw new Error(`Line ${c.line}: motor ${a[0]} is a drive motor. The arm is on another port, such as C.`);
          const unit = a[3] || "degrees", v = Math.abs(speed(env.armSpeed)) * 360;
          if (!v) break;
          let left = unit === "rotations" ? number(a[2]) * 360 : unit === "seconds" ? number(a[2]) * v : number(a[2]);
          const sign = (word(a[1]) === "ccw" ? -1 : 1) * Math.sign(left || 1);
          left = Math.abs(left);
          while (left > 1e-9) {
            const d = Math.min(v * dt, left), before = bot.arm; left -= d;
            bot.arm = Math.max(0, Math.min(90, bot.arm + sign * d));
            if (before <= 65 && bot.arm > 65 && near(tip(), items.lever, 70)) world.lever = true;
            if (before > 40 && bot.arm <= 40 && world.hookReady) world.hooked = true;
            world.hookReady = bot.arm > 65 && near(tip(), world.ring, 60) || (world.hookReady && bot.arm > 40);
            yield dt;
          }
          break;
        }
        case "wait": for (let left = number(a[0]); left > 1e-9; left -= dt) { if (env.moving) { const v = speed(env.speed) * circ(); step(env.moving[0] * v, env.moving[1] * v, Math.min(dt, left)); } yield Math.min(dt, left); } break;
        case "repeat": for (let i = 0; i < Math.min(number(a[0] ?? 1), 500); i++) { yield* execute(c.body, env, vars, depth); yield 0; } break;
        case "call": {
          const def = env.defs[a[0]];
          if (!def) throw new Error(`Line ${c.line}: there is no block called “${a[0]}”`);
          if (depth > 20) throw new Error("A block is calling itself too many times.");
          yield* execute(def.body, env, Object.fromEntries(def.params.map((p, i) => [p, a[i + 1] === undefined ? 0 : word(a[i + 1])])), depth + 1);
        }
      }
    }
  }

  function message(text, bad) { const m = root.querySelector("#sim-msg"); m.textContent = text; m.classList.toggle("bad", !!bad); }

  // Advance the running program by `seconds` of robot time.
  function advance(seconds) {
    try {
      for (let spent = 0, guard = 0; spent < seconds && guard < 2000; guard++) {
        const r = program.next();
        if (r.done) { clearInterval(timer); timer = program = null; message(`Finished. ${world.done.size} of 4 practice missions done.`); break; }
        spent += r.value; world.time += r.value;
        physics();
        const last = bot.path[bot.path.length - 1];
        if (!last || !near(last, [bot.x, bot.y], 12)) bot.path.push([bot.x, bot.y]);
        if (world.time >= MATCH) { clearInterval(timer); timer = program = null; message("Time! A match is 2 minutes 30 seconds."); break; }
      }
    } catch (e) { clearInterval(timer); timer = program = null; message(e.message, true); }
    draw();
  }

  function run() {
    let code;
    try { code = parse(root.querySelector("#sim-code").value); } catch (e) { return message(e.message, true); }
    reset();
    const env = { pair: "AB", speed: 50, armSpeed: 50, perRotation: 176, defs: code.defs,
      wheel: +root.querySelector("#wheel").value, track: +root.querySelector("#track").value * 10 || 112 };
    program = execute(code.main, env, {}, 0);
    message("Running…");
    timer = setInterval(() => root.isConnected ? advance(speedUp / 30) : clearInterval(timer), 33);
  }

  /* ---------- drawing ---------- */
  function circle(p, r, fill, stroke) {
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 8; ctx.stroke(); }
  }
  function label(text, p, size = 34) {
    ctx.font = `bold ${size}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 8; ctx.strokeStyle = "#fff"; ctx.strokeText(text, ...p); ctx.fillStyle = "#123"; ctx.fillText(text, ...p);
  }
  function draw() {
    if (!ctx) return;
    if (mat?.complete && mat.naturalWidth) ctx.drawImage(mat, 0, 0, W, H);
    else {
      ctx.fillStyle = "#e8f1e4"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#c6d6c0"; ctx.lineWidth = 3;
      for (let x = 0; x <= W; x += 100) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = H; y >= 0; y -= 100) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    }
    ctx.beginPath(); ctx.arc(0, H, HOME, -Math.PI / 2, 0); ctx.strokeStyle = "#d32f2f"; ctx.lineWidth = 10; ctx.stroke();
    label("HOME", [120, H - 40]);
    ctx.fillStyle = "#43a04744"; ctx.fillRect(items.zone[0] - 75, items.zone[1] - 75, 150, 150);
    label("Zone", [items.zone[0], items.zone[1] + 100]);
    ctx.fillStyle = "#a9713d"; ctx.fillRect(world.crate[0] - 40, world.crate[1] - 40, 80, 80);
    label("1 Crate", [world.crate[0], world.crate[1] - 70]);
    circle(items.lever, 40, world.lever ? "#43a047" : "#fdd835", "#555");
    label("2 Lever", [items.lever[0], items.lever[1] - 70]);
    circle(world.ring, 34, null, "#8e24aa");
    label("3 Ring", [world.ring[0], world.ring[1] + 66]);

    if (bot.path.length > 1) { ctx.beginPath(); bot.path.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.strokeStyle = "#1e88e5aa"; ctx.lineWidth = 7; ctx.stroke(); }
    ctx.save(); ctx.translate(bot.x, bot.y); ctx.rotate(rad());
    ctx.fillStyle = "#222"; ctx.fillRect(-80, -30, 28, 78); ctx.fillRect(52, -30, 28, 78);   // wheels
    ctx.fillStyle = "#f4f4f4"; ctx.strokeStyle = "#444"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-52, -75, 104, 160, 14); ctx.fill(); ctx.stroke();         // body
    ctx.fillStyle = "#ffc400"; ctx.fillRect(-36, -30, 72, 80);                                // hub
    ctx.fillStyle = "#123"; ctx.fillRect(-20, -14, 40, 34);
    ctx.strokeStyle = bot.arm > 65 ? "#e53935" : "#00897b"; ctx.lineWidth = 16;               // arm
    ctx.beginPath(); ctx.moveTo(0, -75); ctx.lineTo(0, -reach()); ctx.moveTo(-26, -reach()); ctx.lineTo(26, -reach()); ctx.stroke();
    ctx.restore();

    root.querySelector("#sim-info").textContent =
      `Time ${world.time.toFixed(1)}s · Arm ${bot.arm > 65 ? "down" : bot.arm > 40 ? "half" : "up"} · Heading ${Math.round(((bot.dir % 360) + 360) % 360)}°`;
    root.querySelectorAll("[data-mission]").forEach(li => li.classList.toggle("done", world.done.has(li.dataset.mission)));
  }

  /* ---------- page ---------- */
  function mount(el) {
    items = store.get("sim:items", DEFAULT_ITEMS());
    start = store.get("sim:start", [150, H - 150, 0]);
    el.innerHTML = `<div id="sim">
      <h1>FLL practice simulator</h1>
      <p>Write or upload code, then watch your robot try the missions. Drag the robot or the mission pieces to move them.</p>
      <canvas id="field" width="${W}" height="${H}" aria-label="Competition field"></canvas>
      <div class="bar">
        <button id="run" class="btn">▶ Run</button><button id="sim-reset">■ Stop and reset</button>
        <button id="fast" aria-pressed="false">Fast forward</button>
        <button id="rot-l">⟲ Aim left</button><button id="rot-r">⟳ Aim right</button>
        <label class="file">🗺️ Upload mat picture<input id="mat-file" type="file" accept="image/*"></label>
        <button id="mat-clear">Remove mat</button>
      </div>
      <p id="sim-info"></p><p id="sim-msg" role="status"></p>
      <div class="sim-cols">
        <div class="panel">
          <h3>Your code</h3>
          <label class="file">⬆️ Upload SPIKE project (.llsp3)<input id="code-file" type="file" accept=".llsp3,.txt"></label>
          <textarea id="sim-code" rows="16" spellcheck="false" aria-label="Robot code"></textarea>
          <details><summary>Commands you can type</summary><pre>motors AB            drive motors
speed 50             drive speed %
distance 17.6 cm     per wheel rotation
move forward 20 cm   (or back; cm, in,
                      rotations, degrees)
turn right 90        spin the robot
steer 30 2 rotations
motor C cw 90        arm down
motor C ccw 90       arm up
motorspeed C 50
wait 1
repeat 4 … end
define side length … end
call side 30</pre></details>
        </div>
        <div>
          <div class="panel"><h3>Practice missions</h3><ul class="missions">
            <li data-mission="crate">1. Push the crate into the zone</li>
            <li data-mission="lever">2. Flip the lever: lower the arm onto it</li>
            <li data-mission="ring">3. Hook the ring (arm down on it, then up) and bring it home</li>
            <li data-mission="home">4. Finish all three, then drive home</li></ul>
            <p class="small">These are practice tasks, not the official season missions.</p></div>
          <div class="panel"><h3>Robot</h3>
            <label>Wheels <select id="wheel"><option value="56">Small (56 mm)</option><option value="88">Large (88 mm)</option></select></label>
            <label>Wheel spacing (cm) <input id="track" type="number" step="0.1" min="5" max="25" value="11.2"></label>
            <p class="small">Measure your own robot. A simulator can't copy slipping, bumps or battery level, so test on the real mat too.</p></div>
        </div>
      </div></div>`;
    root = el.querySelector("#sim");
    const cv = root.querySelector("#field"), code = root.querySelector("#sim-code");
    ctx = cv.getContext("2d");
    mat = new Image(); mat.onload = draw;
    const saved = store.get("sim:mat", null); if (saved) mat.src = saved;
    code.value = store.get("sim:code", SAMPLE);
    code.oninput = () => store.set("sim:code", code.value);
    root.querySelector("#wheel").value = store.get("sim:wheel", "56");
    root.querySelector("#wheel").onchange = e => store.set("sim:wheel", e.target.value);
    root.querySelector("#track").value = store.get("sim:track", "11.2");
    root.querySelector("#track").onchange = e => store.set("sim:track", e.target.value);
    reset();

    const on = (s, f) => root.querySelector(s).onclick = f;
    on("#run", run);
    on("#sim-reset", () => { reset(); message(""); });
    on("#fast", e => { speedUp = speedUp === 1 ? 4 : 1; e.target.setAttribute("aria-pressed", speedUp > 1); });
    const aim = d => { start[2] = (start[2] + d + 360) % 360; store.set("sim:start", start); reset(); };
    on("#rot-l", () => aim(-15)); on("#rot-r", () => aim(15));
    on("#mat-clear", () => { store.set("sim:mat", null); mat = new Image(); draw(); });

    root.querySelector("#mat-file").onchange = e => {
      const file = e.target.files[0];
      if (!file) return;
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const small = document.createElement("canvas"); small.width = 1600; small.height = Math.round(1600 * H / W);
        small.getContext("2d").drawImage(img, 0, 0, small.width, small.height);
        const data = small.toDataURL("image/jpeg", .82);
        store.set("sim:mat", data); mat.src = data; URL.revokeObjectURL(url); e.target.value = "";
      };
      img.onerror = () => message("That picture couldn't be opened. Try a JPG or PNG.", true);
      img.src = url;
    };
    root.querySelector("#code-file").onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const result = file.name.endsWith(".txt") ? { text: await file.text(), skipped: [] } : await readProject(await file.arrayBuffer());
        code.value = result.text; store.set("sim:code", result.text); reset();
        message(result.skipped.length ? `Loaded, but these blocks aren't supported yet: ${result.skipped.join(", ")}` : `Loaded ${file.name}. Check the code, then press Run.`, result.skipped.length > 0);
      } catch (err) { message(err.message || "That file couldn't be read.", true); }
      e.target.value = "";
    };

    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    cv.onpointerdown = e => {
      if (program) return;
      const p = at(e);
      drag = near(p, start, 120) ? "robot" : ["crate", "lever", "ring", "zone"].find(k => near(p, items[k], 80)) || null;
      if (drag) cv.setPointerCapture(e.pointerId);
    };
    cv.onpointermove = e => {
      if (!drag) return;
      const [x, y] = at(e), p = [Math.max(90, Math.min(W - 90, x)), Math.max(90, Math.min(H - 90, y))];
      if (drag === "robot") start = [...p, start[2]]; else items[drag] = p;
      reset();
    };
    cv.onpointerup = cv.onpointercancel = () => { if (drag) { store.set("sim:start", start); store.set("sim:items", items); drag = null; } };
  }

  const stop = () => { clearInterval(timer); timer = program = null; };
  return { mount, stop, parse, readProject };
})();
