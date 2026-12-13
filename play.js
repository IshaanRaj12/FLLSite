// A small block-coding playground that runs entirely in the browser.
const Play = (() => {
  const num = (v) => ({ t: "num", v }), text = (v) => ({ t: "text", v }), pick = (...o) => ({ t: "pick", o, v: o[0] });
  const CATS = {
    Events: "#d99f00", Motion: "#3b7fe0", Looks: "#8a55e8", Sound: "#b94db9", Control: "#d98c00",
    Sensing: "#2e93b8", Operators: "#3f9d3f", Variables: "#e26f00", "My Blocks": "#e0526f", Pen: "#0a9470"
  };
  // Each block: category, then labels (strings) and inputs (objects) in reading order.
  const DEFS = {
    flag: ["Events", ["when ⚑ clicked"], "hat"],
    space: ["Events", ["when space key pressed"], "hat"],
    click: ["Events", ["when this sprite clicked"], "hat"],
    define: ["My Blocks", ["define my block"], "hat"],
    call: ["My Blocks", ["my block"]],
    move: ["Motion", ["move", num(30), "steps"]],
    turnR: ["Motion", ["turn ↻", num(90), "degrees"]],
    turnL: ["Motion", ["turn ↺", num(90), "degrees"]],
    goto: ["Motion", ["go to x:", num(0), "y:", num(0)]],
    changeX: ["Motion", ["change x by", num(20)]],
    changeY: ["Motion", ["change y by", num(20)]],
    bounce: ["Motion", ["if on edge, bounce"]],
    say: ["Looks", ["say", text("Hello!"), "for", num(1), "secs"]],
    color: ["Looks", ["change color by", num(60)]],
    size: ["Looks", ["change size by", num(20)]],
    costume: ["Looks", ["next costume"]],
    backdrop: ["Looks", ["next backdrop"]],
    show: ["Looks", ["show"]],
    hide: ["Looks", ["hide"]],
    note: ["Sound", ["play note", pick("C", "D", "E", "F", "G", "A", "B", "high C")]],
    pop: ["Sound", ["play sound", pick("pop", "drum", "laser")]],
    wait: ["Control", ["wait", num(1), "secs"]],
    repeat: ["Control", ["repeat", num(4)], "c"],
    forever: ["Control", ["forever"], "c"],
    ifTouch: ["Sensing", ["if touching", pick("edge", "apple"), "then"], "c"],
    ifKey: ["Sensing", ["if key", pick("space", "left arrow", "right arrow", "up arrow", "down arrow"), "pressed then"], "c"],
    ask: ["Sensing", ["ask", text("What's your name?"), "and wait"]],
    answer: ["Sensing", ["say the answer"]],
    math: ["Operators", ["say", num(2), pick("+", "−", "×", "÷"), num(3)]],
    random: ["Operators", ["go to a random spot"]],
    ifScore: ["Operators", ["if score", pick(">", "<", "="), num(5), "then"], "c"],
    set: ["Variables", ["set score to", num(0)]],
    change: ["Variables", ["change score by", num(1)]],
    penDown: ["Pen", ["pen down"]],
    penUp: ["Pen", ["pen up"]],
    penColor: ["Pen", ["change pen color by", num(60)]],
    penClear: ["Pen", ["erase all"]]
  };
  const START_CAT = { motion: "Motion", looks: "Looks", sound: "Sound", events: "Events", control: "Control",
    sensing: "Sensing", operators: "Operators", variables: "Variables", extensions: "Pen", costumes: "Looks",
    backdrops: "Looks", coordinates: "Motion", sprites: "Motion" };
  const BACKDROPS = [["#ffffff", "#ffffff"], ["#bfe6ff", "#8fd46b"], ["#120f33", "#3b2a78"], ["#7fd6f5", "#1666a8"]];
  const NOTES = { C: 262, D: 294, E: 330, F: 349, G: 392, A: 440, B: 494, "high C": 523 };

  let root, ctx, pen, key, scripts, active, cat, token = 0, sprite, stats, audio, keys = new Set(), answer = "";

  const load = (k, d) => store.get("play:" + k, d), save = (k, v) => store.set("play:" + k, v);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const make = op => ({ op, a: DEFS[op][1].filter(p => p.t).map(p => p.v), ...(DEFS[op][2] === "c" || DEFS[op][2] === "hat" ? { body: [] } : {}) });
  const valid = list => Array.isArray(list) && list.every(b => b && DEFS[b.op] && Array.isArray(b.a) && (!b.body || valid(b.body)));

  /* ---------- workspace ---------- */
  function blockHTML(b, path) {
    const [c, parts, kind] = DEFS[b.op];
    let i = 0;
    const row = parts.map(p => {
      if (!p.t) return `<span>${p}</span>`;
      const n = i++, v = b.a ? b.a[n] : p.v, at = path === null ? "disabled tabindex='-1'" : `data-arg="${path}:${n}"`;
      if (p.t === "pick") return `<select ${at} aria-label="choice">${p.o.map(o => `<option ${o === v ? "selected" : ""}>${o}</option>`).join("")}</select>`;
      return `<input ${at} aria-label="value" class="${p.t}" ${p.t === "num" ? 'type="number"' : 'maxlength="60"'} value="${esc(v)}">`;
    }).join("");
    const tools = path === null ? "" : `<button class="x" data-remove="${path}" aria-label="Remove block">✕</button>`;
    const body = path !== null && b.body ? `<div class="slot ${active === path ? "sel" : ""}" data-slot="${path}">${b.body.map((k, j) => blockHTML(k, path + "." + j)).join("")}</div>` : "";
    return `<div class="blk ${kind || ""}" style="--b:${CATS[c]}" ${path === null ? `data-new="${b.op}"` : `data-path="${path}"`}>
      <div class="row1" ${path === null ? 'tabindex="0" role="button"' : ""}>${row}${tools}</div>${body}</div>`;
  }

  function drawCode() {
    root.querySelector("#cats").innerHTML = Object.entries(CATS).map(([n, c]) =>
      `<button data-cat="${n}" class="${n === cat ? "on" : ""}" style="--b:${c}">${n}</button>`).join("");
    root.querySelector("#palette").innerHTML = Object.keys(DEFS).filter(o => DEFS[o][0] === cat)
      .map(o => blockHTML(make(o), null)).join("");
    root.querySelector("#work").innerHTML = scripts.map((s, i) => blockHTML(s, String(i))).join("") ||
      `<p class="empty">Click a block to add it, or drag it here.</p>`;
    save("code:" + key, scripts);
  }

  // A path like "0.2.1" means: script 0, its 3rd block, that block's 2nd child.
  const at = path => path.split(".").reduce((n, i) => (n.body || n)[+i], scripts);
  const listOf = path => { const p = path.split("."), i = +p.pop(); return [p.length ? at(p.join(".")).body : scripts, i]; };

  function insert(block, slot, index) {
    if (DEFS[block.op][2] === "hat") { scripts.push(block); active = String(scripts.length - 1); return; }
    if (!scripts.length) scripts.push(make("flag"));
    if (slot === null || slot === undefined) slot = active && at(active) ? active : "0";
    const body = at(slot).body;
    body.splice(index ?? body.length, 0, block);
    // Keep adding inside a new loop or "if" until another spot is chosen.
    active = block.body ? slot + "." + body.indexOf(block) : slot;
  }

  // Where would a block dropped at (x, y) go?
  function dropSpot(x, y, ghost) {
    const el = document.elementFromPoint(x, y);
    if (!el || !root.querySelector("#work").contains(el)) return null;
    const slotEl = el.closest(".slot") || el.closest(".blk.hat")?.querySelector(".slot");
    if (!slotEl) return { slot: null };
    const kids = [...slotEl.children].filter(k => k.classList.contains("blk"));
    let index = kids.findIndex(k => { const r = k.getBoundingClientRect(); return y < r.top + r.height / 2; });
    return { slot: slotEl.dataset.slot, index: index < 0 ? kids.length : index };
  }

  function pointerDown(e) {
    const el = e.target.closest(".blk");
    if (!el || e.target.closest("input,select,button") || e.button > 0) return;
    const x0 = e.clientX, y0 = e.clientY;
    let ghost = null;
    const move = ev => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        ghost = el.cloneNode(true); ghost.classList.add("drag-copy"); root.append(ghost);
      }
      ghost.style.left = ev.clientX + 8 + "px"; ghost.style.top = ev.clientY + 8 + "px";
    };
    const up = ev => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", cancel);
      if (!ghost) { // a plain click
        if (el.dataset.new) insert(make(el.dataset.new));
        else if (el.querySelector(":scope > .slot")) active = el.dataset.path;
        else return;
        return drawCode();
      }
      ghost.remove();
      drop(el, ev.clientX, ev.clientY);
    };
    const cancel = () => { ghost?.remove(); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", cancel); };
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", cancel);
  }

  function drop(el, x, y) {
    const spot = dropSpot(x, y);
    const from = el.dataset.path;
    if (!spot) {
      const onPalette = document.elementFromPoint(x, y)?.closest("#palette");
      if (from && onPalette) { const [list, i] = listOf(from); list.splice(i, 1); active = null; drawCode(); }
      return;
    }
    if (el.dataset.new) insert(make(el.dataset.new), spot.slot, spot.index);
    else {
      const [list, i] = listOf(from), block = list[i];
      if (DEFS[block.op][2] === "hat") return;
      if (spot.slot === null || spot.slot === from || spot.slot.startsWith(from + ".")) return;
      const target = at(spot.slot).body;
      list.splice(i, 1);
      target.splice(target === list && i < spot.index ? spot.index - 1 : spot.index, 0, block);
      active = null;
    }
    drawCode();
  }

  /* ---------- stage ---------- */
  function reset(keepPen) {
    const ch = CHALLENGES[key];
    sprite = { x: 0, y: 0, dir: 90, size: 100, hue: 0, shown: true, costume: 0, backdrop: 0, say: "",
      kind: load("sprite", "robot"), down: false, penHue: 220, score: 0, apple: ch?.apple };
    stats = { counts: {}, total: 0, hats: new Set(), said: [], penSides: 0, edgeSay: false, unpacked: false };
    answer = "";
    if (!keepPen) pen.getContext("2d").clearRect(0, 0, 480, 360);
    paint();
  }

  const drawings = [new Image(), new Image()];
  function character(c) {
    if (sprite.kind === "drawing") {
      const img = drawings[sprite.costume % 2].src ? drawings[sprite.costume % 2] : drawings[0];
      if (img.src) return c.drawImage(img, -40, -40, 80, 80);
    }
    if (sprite.kind !== "robot" && sprite.kind !== "drawing") {
      c.font = "56px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.save(); if (sprite.costume % 2) c.scale(1.12, .88); c.fillText(sprite.kind, 0, 0); c.restore();
      return;
    }
    const step = sprite.costume % 2 ? 7 : -7;
    c.fillStyle = "#455"; c.fillRect(-16 + step, 18, 10, 16); c.fillRect(6 - step, 18, 10, 16);
    c.fillStyle = "#16a3a3"; c.beginPath(); c.roundRect(-26, -26, 52, 48, 12); c.fill();
    c.fillRect(-2, -36, 4, 10); c.beginPath(); c.arc(0, -38, 5, 0, 7); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(-10, -8, 8, 0, 7); c.arc(12, -8, 8, 0, 7); c.fill();
    c.fillStyle = "#123"; c.beginPath(); c.arc(-7, -8, 3.5, 0, 7); c.arc(15, -8, 3.5, 0, 7); c.fill();
    c.fillRect(-8, 8, 18, 4);
  }

  function paint() {
    if (!ctx) return;
    const [top, bottom] = BACKDROPS[sprite.backdrop % BACKDROPS.length];
    const g = ctx.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(.55, top); g.addColorStop(.75, bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 480, 360);
    ctx.drawImage(pen, 0, 0);
    const ch = CHALLENGES[key];
    ctx.font = "36px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (ch?.target) ctx.fillText("⭐", 240 + ch.target.x, 180 - ch.target.y);
    if (sprite.apple) ctx.fillText("🍎", 240 + sprite.apple.x, 180 - sprite.apple.y);
    const px = 240 + sprite.x, py = 180 - sprite.y;
    if (sprite.shown) {
      ctx.save(); ctx.translate(px, py); ctx.rotate((sprite.dir - 90) * Math.PI / 180);
      ctx.scale(sprite.size / 100, sprite.size / 100); ctx.filter = `hue-rotate(${sprite.hue}deg)`;
      character(ctx); ctx.restore();
    }
    if (sprite.say && sprite.shown) {
      ctx.font = "bold 15px sans-serif";
      const w = Math.min(ctx.measureText(sprite.say).width + 24, 300);
      const bx = Math.max(4, Math.min(476 - w, px)), by = Math.max(4, py - 82);
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#999"; ctx.beginPath(); ctx.roundRect(bx, by, w, 32, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#222"; ctx.textAlign = "center"; ctx.fillText(sprite.say, bx + w / 2, by + 17, w - 16);
    }
    const out = root.querySelector("#readout");
    out.textContent = `x: ${Math.round(sprite.x)}   y: ${Math.round(sprite.y)}   score: ${sprite.score}`;
  }

  const onEdge = () => Math.abs(sprite.x) >= 225 || Math.abs(sprite.y) >= 165;
  const touchingApple = () => !!sprite.apple && Math.hypot(sprite.x - sprite.apple.x, sprite.y - sprite.apple.y) < 45;
  function goTo(x, y) {
    const clamp = (v, m) => Math.max(-m, Math.min(m, Number(v) || 0));
    x = clamp(x, 240); y = clamp(y, 180);
    if (sprite.down && (x !== sprite.x || y !== sprite.y)) {
      const c = pen.getContext("2d");
      c.strokeStyle = `hsl(${sprite.penHue} 85% 50%)`; c.lineWidth = 4; c.lineCap = "round";
      c.beginPath(); c.moveTo(240 + sprite.x, 180 - sprite.y); c.lineTo(240 + x, 180 - y); c.stroke();
      stats.penSides++;
    }
    sprite.x = x; sprite.y = y;
  }

  function tone(freq, secs = .25, type = "triangle") {
    try {
      audio ||= new AudioContext();
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(.2, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + secs);
      o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + secs);
    } catch {}
  }

  /* ---------- running ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const written = (op, list = scripts) => list.reduce((n, b) => n + (b.op === op) + (b.body ? written(op, b.body) : 0), 0);

  function check() {
    const ch = CHALLENGES[key];
    if (!ch) return;
    const s = { ...stats, used: op => stats.counts[op] || 0, written, sprite: sprite.kind, x: sprite.x, y: sprite.y,
      score: sprite.score, touchingApple: touchingApple() };
    if (!ch.goal(s)) return;
    const won = new Set(store.get("won", []));
    if (!won.has(key)) { won.add(key); store.set("won", [...won]); [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f), i * 130)); }
    root.querySelector("#win").hidden = false;
  }

  function say(msg) { sprite.say = String(msg); stats.said.push(sprite.say); }

  async function run(list, t, depth, inEdge) {
    for (const b of list) {
      if (t !== token) return;
      const [a, c] = [b.a, b.a[0]], n = Number(c) || 0;
      stats.counts[b.op] = (stats.counts[b.op] || 0) + 1; stats.total++;
      let pause = 80;
      switch (b.op) {
        case "move": { const r = sprite.dir * Math.PI / 180; goTo(sprite.x + n * Math.sin(r), sprite.y + n * Math.cos(r)); break; }
        case "turnR": sprite.dir += n; break;
        case "turnL": sprite.dir -= n; break;
        case "goto": goTo(a[0], a[1]); break;
        case "changeX": goTo(sprite.x + n, sprite.y); break;
        case "changeY": goTo(sprite.x, sprite.y + n); break;
        case "bounce": if (onEdge()) { sprite.dir += 180; goTo(Math.max(-224, Math.min(224, sprite.x)), Math.max(-164, Math.min(164, sprite.y))); } break;
        case "say": say(c); if (inEdge) stats.edgeSay = true; paint(); await sleep(Math.min(Math.max(+a[1] || 0, 0), 10) * 1000); if (t === token) sprite.say = ""; break;
        case "answer": say(answer || "…"); if (inEdge) stats.edgeSay = true; pause = 900; break;
        case "math": {
          const [x, o, y] = [Number(a[0]), a[1], Number(a[2])];
          say(o === "+" ? x + y : o === "−" ? x - y : o === "×" ? x * y : y ? +(x / y).toFixed(3) : "Can't divide by 0");
          if (inEdge) stats.edgeSay = true; pause = 1200; break;
        }
        case "ask": say(c); paint(); answer = await askUser(t); sprite.say = ""; break;
        case "color": sprite.hue += n; break;
        case "size": sprite.size = Math.max(20, Math.min(300, sprite.size + n)); break;
        case "costume": sprite.costume++; break;
        case "backdrop": sprite.backdrop++; pause = 350; break;
        case "show": sprite.shown = true; pause = 300; break;
        case "hide": sprite.shown = false; pause = 500; break;
        case "note": tone(NOTES[c]); pause = 300; break;
        case "pop": c === "drum" ? tone(90, .3, "square") : c === "laser" ? tone(900, .2, "sawtooth") : tone(600, .08, "sine"); pause = 300; break;
        case "wait": await sleep(Math.min(Math.max(n, 0), 30) * 1000); pause = 0; break;
        case "repeat": for (let i = 0; i < Math.min(n, 500) && t === token; i++) { await run(b.body, t, depth, inEdge); await sleep(20); } break;
        case "forever": while (t === token) { await run(b.body, t, depth, inEdge); await sleep(30); } break;
        case "ifTouch": if (c === "edge" ? onEdge() : touchingApple()) await run(b.body, t, depth, inEdge || c === "edge"); pause = 0; break;
        case "ifKey": if (keys.has(c)) await run(b.body, t, depth, inEdge); pause = 0; break;
        case "ifScore": { const v = Number(a[1]); if (c === ">" ? sprite.score > v : c === "<" ? sprite.score < v : sprite.score === v) await run(b.body, t, depth, inEdge); pause = 0; break; }
        case "random": goTo(Math.round(Math.random() * 400 - 200), Math.round(Math.random() * 300 - 150)); break;
        case "set": sprite.score = n; break;
        case "change": sprite.score += n; break;
        case "call": if (depth < 25) for (const d of scripts.filter(s => s.op === "define")) await run(d.body, t, depth + 1, inEdge); break;
        case "penDown": sprite.down = true; break;
        case "penUp": sprite.down = false; break;
        case "penColor": sprite.penHue += n; break;
        case "penClear": pen.getContext("2d").clearRect(0, 0, 480, 360); stats.penSides = 0; break;
      }
      if (t !== token) return;
      paint(); check();
      if (pause) await sleep(pause);
    }
  }

  function askUser(t) {
    const form = root.querySelector("#ask"), input = form.querySelector("input");
    form.hidden = false; input.value = ""; input.focus();
    return new Promise(res => {
      const finish = v => { form.hidden = true; clearInterval(timer); res(v); };
      const timer = setInterval(() => { if (t !== token) finish(""); }, 100);
      form.onsubmit = e => { e.preventDefault(); finish(input.value); };
    });
  }

  function start(hat) {
    const list = scripts.filter(s => s.op === hat && s.body.length);
    if (!list.length) return;
    stats.hats.add(hat);
    for (const s of list) run(s.body, token, 0);
  }
  function stop() { token++; keys.clear(); if (sprite) { sprite.say = ""; paint(); } }
  function flag() {
    token++;
    const hats = stats.hats, unpacked = stats.unpacked;
    reset();
    stats.hats = hats; stats.unpacked = unpacked;
    start("flag");
  }

  /* ---------- drawing pad ---------- */
  function drawingPad() {
    const dlg = root.querySelector("#pad"), cv = dlg.querySelector("canvas"), c = cv.getContext("2d");
    let costume = 0, color = "#222222", last = null;
    const art = load("art", ["", ""]);
    const show = () => {
      c.clearRect(0, 0, 200, 200);
      if (art[costume]) { const i = new Image(); i.onload = () => c.drawImage(i, 0, 0); i.src = art[costume]; }
      dlg.querySelectorAll("[data-costume]").forEach(b => b.classList.toggle("on", +b.dataset.costume === costume));
    };
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 200 / r.width, (e.clientY - r.top) * 200 / r.height]; };
    const line = e => {
      const p = pos(e);
      c.globalCompositeOperation = color ? "source-over" : "destination-out";
      c.strokeStyle = color || "#000"; c.lineWidth = +dlg.querySelector("#brush").value; c.lineCap = "round";
      c.beginPath(); c.moveTo(...last); c.lineTo(p[0] + .01, p[1]); c.stroke(); last = p;
    };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); last = pos(e); line(e); };
    cv.onpointermove = e => { if (last && e.buttons) line(e); };
    cv.onpointerup = () => { last = null; art[costume] = cv.toDataURL(); save("art", art); };
    dlg.onclick = e => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.color !== undefined) color = b.dataset.color;
      if (b.dataset.costume) { costume = +b.dataset.costume; show(); }
      if (b.id === "wipe") { c.clearRect(0, 0, 200, 200); art[costume] = ""; save("art", art); }
      if (b.id === "use") {
        if (!art[0] && !art[1]) return alert("Draw something first!");
        if (!art[0]) art[0] = art[1];
        save("art", art); save("sprite", "drawing"); loadArt();
        sprite.kind = "drawing"; root.querySelector("#sprite").value = "drawing"; dlg.close();
      }
      if (b.id === "closepad") dlg.close();
    };
    show(); dlg.showModal();
  }
  function loadArt() {
    load("art", ["", ""]).forEach((src, i) => {
      if (!src) return drawings[i].removeAttribute("src");
      drawings[i].onload = paint; drawings[i].src = src;
    });
  }

  /* ---------- page ---------- */
  function mount(el, id) {
    stop();
    key = CHALLENGES[id] ? id : "free";
    const ch = CHALLENGES[key], lesson = LESSONS.find(l => l.id === key);
    cat = START_CAT[key] || "Motion";
    scripts = load("code:" + key, null);
    if (!valid(scripts)) scripts = [make("flag")];
    active = scripts.length ? "0" : null;

    el.innerHTML = `<div id="play">
      <div class="play-head">
        <div><h1>${ch ? "🏆 " + ch.title : "Playground"}</h1>
          <p>${ch ? ch.task : "Snap blocks together and press the green flag."}</p></div>
        ${lesson ? `<a class="btn ghost" href="#/${lesson.path}">← Back to lesson</a>` : ""}
      </div>
      <div id="win" class="win" role="status" hidden>🎉 Challenge complete! Great job, coder.</div>
      <div class="ide">
        <div class="code">
          <div id="cats"></div>
          <div id="palette" aria-label="Blocks"></div>
          <div id="work" aria-label="Your code"></div>
        </div>
        <div class="right">
          <div class="bar">
            <button id="go" class="go" aria-label="Green flag: run">⚑</button>
            <button id="halt" class="halt" aria-label="Stop">■</button>
            <button id="again">Reset stage</button>
          </div>
          <canvas id="screen" width="480" height="360" tabindex="0" aria-label="Stage"></canvas>
          <output id="readout"></output>
          <form id="ask" hidden><input aria-label="Your answer" maxlength="60"><button>OK</button></form>
          <div class="bar">
            <label>Sprite <select id="sprite">
              <option value="robot">Robot</option><option value="🐸">Frog</option><option value="🚀">Rocket</option>
              <option value="🦄">Unicorn</option><option value="drawing">My drawing</option></select></label>
            <button id="drawbtn">✏️ Draw a sprite</button>
          </div>
          <div class="bar">
            <button id="pack">🎒 Save to backpack</button><button id="unpack">Unpack</button><button id="clear">Clear code</button>
          </div>
          <p class="small">Space and arrow keys work after you click the stage or the flag. Drag a block back to the block list to delete it.</p>
        </div>
      </div>
      <dialog id="pad">
        <h3>Draw a sprite</h3>
        <div class="bar"><button data-costume="0">Costume 1</button><button data-costume="1">Costume 2</button></div>
        <canvas width="200" height="200" aria-label="Drawing area"></canvas>
        <div class="bar">${["#222222", "#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#ffffff"]
          .map(c => `<button class="swatch" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join("")}
          <button data-color="">Eraser</button></div>
        <label>Brush <input id="brush" type="range" min="3" max="30" value="8"></label>
        <div class="bar"><button id="wipe">Clear</button><button id="closepad">Cancel</button><button id="use" class="btn">Use my drawing</button></div>
      </dialog>
    </div>`;
    root = el.querySelector("#play");
    ctx = root.querySelector("#screen").getContext("2d");
    pen = document.createElement("canvas"); pen.width = 480; pen.height = 360;
    root.querySelector("#sprite").value = load("sprite", "robot");
    loadArt(); reset(); drawCode();

    root.querySelector(".code").addEventListener("pointerdown", pointerDown);
    root.querySelector("#palette").addEventListener("keydown", e => {
      const b = e.target.closest("[data-new]");
      if (b && e.target.classList.contains("row1") && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault(); e.stopPropagation(); insert(make(b.dataset.new)); drawCode();
      }
    });
    root.querySelector(".code").addEventListener("change", e => {
      const spec = e.target.dataset.arg;
      if (!spec) return;
      const [path, i] = spec.split(":");
      at(path).a[+i] = e.target.value;
      save("code:" + key, scripts);
    });
    root.querySelector(".code").addEventListener("click", e => {
      const c = e.target.closest("[data-cat]"), x = e.target.closest("[data-remove]");
      if (c) { cat = c.dataset.cat; drawCode(); }
      if (x) { const [list, i] = listOf(x.dataset.remove); list.splice(i, 1); active = null; drawCode(); }
    });
    const on = (sel, fn) => root.querySelector(sel).addEventListener("click", fn);
    on("#go", () => { root.querySelector("#screen").focus({ preventScroll: true }); flag(); });
    on("#halt", stop);
    on("#again", () => { stop(); reset(); });
    on("#clear", () => { stop(); scripts = [make("flag")]; active = "0"; drawCode(); });
    on("#pack", () => { save("backpack", scripts); root.querySelector("#pack").textContent = "🎒 Saved!"; });
    on("#unpack", () => {
      const bag = load("backpack", null);
      if (!valid(bag) || !bag.length) return alert("Your backpack is empty. Save some code first.");
      stop(); scripts = bag; active = "0"; stats.unpacked = true; drawCode();
    });
    on("#drawbtn", drawingPad);
    on("#screen", e => {
      const r = e.target.getBoundingClientRect();
      const x = (e.clientX - r.left) * 480 / r.width - 240, y = 180 - (e.clientY - r.top) * 360 / r.height;
      if (sprite.shown && Math.hypot(x - sprite.x, y - sprite.y) < 40 * sprite.size / 100) start("click");
    });
    root.querySelector("#sprite").addEventListener("change", e => { sprite.kind = e.target.value; save("sprite", sprite.kind); paint(); });
  }

  const keyName = e => ({ " ": "space", ArrowLeft: "left arrow", ArrowRight: "right arrow", ArrowUp: "up arrow", ArrowDown: "down arrow" })[e.key];
  addEventListener("keydown", e => {
    const k = keyName(e);
    if (!k || !root?.isConnected || e.target.closest("input,select,textarea,dialog,a")) return;
    if (k === "space" && e.target.closest("button")) return;
    e.preventDefault(); keys.add(k);
    if (k === "space" && !e.repeat) start("space");
  });
  addEventListener("keyup", e => keys.delete(keyName(e)));

  return { mount, stop };
})();
