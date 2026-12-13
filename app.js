const main = document.getElementById("main");
const COORD = { id: "coordinates", name: "Coordinates", video: "WEv-EMLZ8uY" };
const LESSONS = [
  ...BASICS.map(l => ({ ...l, path: "basics/" + l.id, group: "Basics" })),
  { ...COORD, path: "coordinates", group: "Basics" },
  ...BLOCKS.map(l => ({ ...l, path: "blocks/" + l.id, group: "Blocks" }))
];

// Progress is saved in this browser only, separately for each signed-in account.
const account = (() => { try { return JSON.parse(localStorage.getItem("user")); } catch { return null; } })();
const keyFor = k => account && k !== "theme" ? `u:${account.sub}:${k}` : k;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(keyFor(k))) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(keyFor(k), JSON.stringify(v)); } catch {} }
};
let done = new Set(store.get("done", []));

const video = (id, title) => `
  <button class="video" data-video="${id}" aria-label="Play video: ${title}">
    <img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy">
    <span class="play">▶</span>
  </button>`;

const card = (l, path) => `
  <a class="card ${done.has(path) ? "is-done" : ""}" style="--c:${l.color}" href="#/${path}">
    <span class="chip">${l.icon || ""}</span>
    <h3>${l.name}</h3><p>${l.short}</p>
  </a>`;

const hero = (title, sub, color = "#855CD6") => `
  <section class="banner" style="--c:${color}"><h1>${title}</h1><p>${sub}</p></section>`;

const challenge = id => `
  <div class="panel challenge row"><div>
    <h3>🏆 Challenge: ${CHALLENGES[id].title}</h3><p>${CHALLENGES[id].task}</p>
    ${store.get("won", []).includes(id) ? "<p><b>✓ You beat this one!</b></p>" : ""}</div>
    <a class="btn" href="#/play/${id}">Try it →</a></div>`;

function finish(path) {
  const i = LESSONS.findIndex(l => l.path === path);
  const prev = LESSONS[i - 1], next = LESSONS[i + 1];
  return `
    <button class="btn done-btn" data-done="${path}" aria-pressed="${done.has(path)}">
      ${done.has(path) ? "✓ Completed" : "Mark as complete"}</button>
    <div class="pager">
      ${prev ? `<a href="#/${prev.path}">← ${prev.name}</a>` : "<span></span>"}
      ${next ? `<a href="#/${next.path}">${next.name} →</a>` : "<span></span>"}
    </div>`;
}

const lesson = (l, path, back, color) => `
  <article class="lesson">
    <a class="back" href="#/${back}">← All ${back}</a>
    ${hero((l.icon ? l.icon + " " : "") + l.name, l.short, color)}
    <p class="lead">${l.text}</p>
    ${l.list ? `<h2>Properties of a sprite</h2><ul class="pills">${l.list.map(x => `<li>${x}</li>`).join("")}</ul>` : ""}
    <h2>Watch</h2>${video(l.video, l.name)}
    ${l.slides ? `<div class="panel row"><div><h3>Slideshow</h3><p>Watch the video first, then use the slides to revise.</p></div>
      <a class="btn" href="#/slides/${l.id}">Start slideshow →</a></div>` : ""}
    ${challenge(l.id)}
    ${finish(path)}
  </article>`;

const pages = {
  home() {
    const count = LESSONS.filter(l => done.has(l.path)).length;
    return `
    <section class="hero">
      <div>
        <p class="eyebrow">Free video lessons</p>
        <h1>Learn to code with <span>Scratch</span></h1>
        <p class="lead">Watch a video, learn a topic, make something. In no time you will know your way around Scratch.</p>
        <a class="btn" href="#/${(LESSONS.find(l => !done.has(l.path)) || LESSONS[0]).path}">${count ? "Keep learning" : "Start learning"} →</a>
        <a class="btn ghost" href="#/play">Open the Playground</a>
        <div class="progress"><progress max="${LESSONS.length}" value="${count}"></progress>
          <span>${count} of ${LESSONS.length} lessons done · 🏆 ${store.get("won", []).length} of ${Object.keys(CHALLENGES).length} challenges</span></div>
      </div>
      <img src="images/hello-world.png" alt="Scratch blocks: when green flag clicked, say Hello World">
    </section>
    <section class="split">
      <div class="panel"><h2>What is Scratch?</h2>
        <ul><li>An educational coding platform</li><li>Simple, and uses block coding</li><li>Fun!</li></ul></div>
      <div class="panel"><h2>What can you make?</h2>
        <ul class="pills"><li>🎮 Games</li><li>🎬 Movies</li><li>✨ Animations</li><li>And so much more</li></ul></div>
    </section>
    <h2>Start with the basics</h2>
    <div class="grid">${BASICS.map(l => card(l, "basics/" + l.id)).join("")}
      ${card({ name: "Coordinates", icon: "📍", color: "#FF6680", short: "Guide your sprite around." }, "coordinates")}</div>
    <h2>Explore the blocks</h2>
    <div class="grid">${BLOCKS.map(l => card(l, "blocks/" + l.id)).join("")}</div>
    <section class="cta">
      <div><h2>Ok Coders! It's time to get Scratching</h2>
      <p>Our YouTube channel, “Coding Bros”, posts videos about Scratch. Please subscribe!</p></div>
      <a class="btn light" href="https://www.youtube.com/@startmakingcode" target="_blank" rel="noopener">Visit Coding Bros ↗</a>
    </section>`;
  },
  blocks: () => hero("Blocks you can use to code", "Scratch has a variety of blocks, grouped into categories. Pick one to learn it.") +
    `<div class="grid">${BLOCKS.map(l => card(l, "blocks/" + l.id)).join("")}</div>`,
  basics: () => hero("Basic Scratch knowledge", "What do you need to know?", "#0FBD8C") +
    `<div class="grid">${BASICS.map(l => card(l, "basics/" + l.id)).join("")}</div>`,
  coordinates: () => `
    <article class="lesson">
      ${hero("Let's learn about coordinates", "A pair of numbers that direct you to a position. They help you guide your sprite.", "#FF6680")}
      <h2>Watch</h2>${video(COORD.video, "Coordinates")}
      <h2>Try it</h2>
      <p>Click or drag on the stage to move the dot. You can also click it and use the arrow keys.</p>
      <div class="stage-wrap panel">
        <svg id="stage" viewBox="-250 -190 500 380" tabindex="0" role="application" aria-label="Coordinate stage. Use arrow keys to move the sprite."></svg>
        <output id="readout" aria-live="polite"></output>
      </div>
      <div class="split">
        <div class="panel"><h3>X axis</h3><p>The horizontal line. It moves you right and left, and is the <b>first</b> number. Negative means left, positive means right.</p></div>
        <div class="panel"><h3>Y axis</h3><p>The vertical line. It moves you up and down, and is the <b>second</b> number. Negative means down, positive means up.</p></div>
        <div class="panel"><h3>Coordinate pairs</h3><p><b>(6, 2)</b> means move right 6 and up 2.<br><b>(-45, 67)</b> uses bigger numbers, but the strategy is the same: left 45 and up 67.</p></div>
        <div class="panel"><h3>Origin</h3><p>Where x and y are both 0: <b>(0, 0)</b>, the center of the plane.</p></div>
      </div>
      <h2>Quadrants</h2>
      <p>There are four, written in Roman numerals. They go counterclockwise, in a “C” shape.</p>
      <div class="quads">
        <div><b>II</b><span>(−, +)</span></div><div><b>I</b><span>(+, +)</span></div>
        <div><b>III</b><span>(−, −)</span></div><div><b>IV</b><span>(+, −)</span></div>
      </div>
      ${challenge("coordinates")}
      ${finish("coordinates")}
    </article>`,
  contacts: () => `
    <article class="lesson">
      ${hero("Contact us", "We offer tutoring for FIRST LEGO League (FLL) robotics and for Scratch coding.", "#4C97FF")}
      <div class="split">
        <div class="panel"><h3>🤖 FLL tutoring</h3><p>Learn the robot game, build a robot and code it to get ready for competition.</p></div>
        <div class="panel"><h3>🐱 Scratch tutoring</h3><p>Learn block coding and make your own games, movies and animations.</p></div>
      </div>
      <div class="panel row">
        <div><h3>Get in touch</h3><p>Email or call us to ask about lessons.</p></div>
        <div>
          <a class="btn" href="mailto:raj.ishaan.12@gmail.com">✉️ raj.ishaan.12@gmail.com</a>
          <a class="btn ghost" href="tel:+15128049518">📞 512-804-9518</a>
        </div>
      </div>
      <h2>Our robotics class</h2>
      <img class="photo" src="images/fll-class.jpg" alt="A group of students sitting around a FIRST LEGO League competition mat during a lesson">
      <h2>What you'll learn</h2>
      <p>Each lesson takes about 2 sessions.</p>
      <div class="split">${[
        ["Lesson 1", ["How the FLL robot game works", "Simple designs and small building exercises"]],
        ["Lesson 2", ["Robot basics", "Parts of the robot: wheelbase, wheels, frame", "Turning degrees", "Building a simple robot with instructions"]],
        ["Lesson 3", ["The robot's electrical components", "The type of code used", "Finish building a robot with instructions"]],
        ["Lesson 4", ["Logging into the coding platform", "Simple code", "What can affect the robot", "Different ways of turning"]],
        ["Lesson 5", ["Efficient coding with My Blocks", "Turning and going straight", "Fun examples to prepare for the FLL competition"]]
      ].map(([t, items]) => `<div class="panel"><h3>${t}</h3><ul>${items.map(x => `<li>${x}</li>`).join("")}</ul></div>`).join("")}</div>
      <h2>Class overview slide</h2>
      <a href="images/robotics-overview.png" target="_blank" rel="noopener"><img class="photo" src="images/robotics-overview.png" alt="Overview of Robotics Class slide listing five lessons, with pictures of the competition mat, a robot and example code"></a>
      <p class="small">FIRST LEGO League is a program of FIRST and the LEGO Group. This tutoring is independent of both.</p>
    </article>`,
  club: () => `
    <article class="lesson">
      ${hero("Scratch Coding Club", "A club where you learn Scratch. We teach all elements of it and offer one-on-one lessons. We run clubs on holidays too.", "#4C97FF")}
      <div class="split">
        <div class="panel"><h3>Who can join</h3><p>Anyone from 1st grade up.</p></div>
        <div class="panel"><h3>Where</h3><p>Online, which helps us give coding knowledge to anyone.</p></div>
        <div class="panel"><h3>Materials</h3><p>A computer with internet access.</p></div>
        <div class="panel"><h3>Founder</h3><p>Ishaan Raj, President</p></div>
      </div>
      <h2>Our teaching experiences</h2>
      <p>We have run 3 clubs so far. They have all been successful and fun.</p>
      <div class="panel"><h3>Summer 2023</h3><p>We ran 2 clubs. The first was when we were very new: timings were scattered and there was little communication. The second was much better organized, with good communication that worked out in our favor.</p></div>
      <div class="panel"><h3>Our most successful club</h3><p>We started a coding club at my school, with 15 students learning Scratch. It is very organized thanks to our experience from the first two clubs. The slides are full of good resources (our best yet), and the kids are having fun.</p></div>
    </article>`
};

function render() {
  const path = location.hash.replace(/^#\/?/, "") || "home";
  const [section, id] = path.split("/");
  const list = section === "blocks" ? BLOCKS : BASICS;
  const item = id && list.find(l => l.id === id);
  Play.stop();
  Sim.stop();
  main.classList.toggle("wide", section === "play" || section === "simulator");
  if (section === "play") Play.mount(main, id);
  else if (section === "simulator") Sim.mount(main);
  else if (section === "slides" && DECKS[id]) Slides.mount(main, id);
  else if (item) main.innerHTML = lesson(item, path, section, item.color);
  else main.innerHTML = (pages[section] || pages.home)();
  document.title = (section === "play" ? "Playground · " : section === "simulator" ? "FLL Simulator · " : item ? item.name + " · " : "") + "Scratch Coding Lessons";
  document.querySelectorAll("#nav a").forEach(a =>
    a.classList.toggle("active", a.hash === "#/" + (section === "slides" ? "blocks" : pages[section] || section === "play" || section === "simulator" ? section : "home")));
  if (section === "coordinates") stage();
}

// Interactive stage, same size as Scratch's: x -240..240, y -180..180.
function stage() {
  const svg = document.getElementById("stage"), out = document.getElementById("readout");
  let x = 60, y = 40, grid = "";
  for (let i = -240; i <= 240; i += 40) grid += `<line class="g" x1="${i}" y1="-180" x2="${i}" y2="180"/>`;
  for (let i = -160; i <= 160; i += 40) grid += `<line class="g" x1="-240" y1="${i}" x2="240" y2="${i}"/>`;
  svg.innerHTML = grid + `
    <line class="axis" x1="-240" y1="0" x2="240" y2="0"/><line class="axis" x1="0" y1="-180" x2="0" y2="180"/>
    <text x="228" y="-8">x</text><text x="8" y="-168">y</text><text x="6" y="16">0</text>
    <circle id="dot" r="11"/>`;
  const clamp = (v, m) => Math.max(-m, Math.min(m, Math.round(v)));
  function move(nx, ny) {
    x = clamp(nx, 240); y = clamp(ny, 180);
    const dot = svg.querySelector("#dot");
    dot.setAttribute("cx", x); dot.setAttribute("cy", -y);
    const q = x && y ? "Quadrant " + (x > 0 ? (y > 0 ? "I" : "IV") : (y > 0 ? "II" : "III"))
      : !x && !y ? "Origin" : "On an axis";
    out.textContent = `x: ${x}   y: ${y}   ·   ${q}`;
  }
  const point = e => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    move(p.x, -p.y);
  };
  svg.onpointerdown = e => { svg.setPointerCapture(e.pointerId); point(e); };
  svg.onpointermove = e => { if (e.buttons) point(e); };
  svg.onkeydown = e => {
    const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
    if (d) { e.preventDefault(); move(x + d[0], y + d[1]); }
  };
  move(x, y);
}

document.addEventListener("click", e => {
  const v = e.target.closest("[data-video]");
  if (v) {
    const id = v.dataset.video;
    // YouTube refuses to play inside a page opened straight from disk, so open it in a tab then.
    if (location.protocol === "file:") window.open("https://www.youtube.com/watch?v=" + id, "_blank", "noopener");
    else v.outerHTML = `<iframe class="video" src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1" title="Lesson video" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    return;
  }
  const d = e.target.closest("[data-done]");
  if (d) {
    const p = d.dataset.done;
    done.has(p) ? done.delete(p) : done.add(p);
    store.set("done", [...done]);
    d.setAttribute("aria-pressed", done.has(p));
    d.textContent = done.has(p) ? "✓ Completed" : "Mark as complete";
  }
});

const nav = document.getElementById("nav"), menu = document.getElementById("menu");
menu.onclick = () => menu.setAttribute("aria-expanded", nav.classList.toggle("open"));
document.getElementById("theme").onclick = () => {
  const dark = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "light" : "dark";
  store.set("theme", document.documentElement.dataset.theme);
};
if (store.get("theme")) document.documentElement.dataset.theme = store.get("theme");
document.querySelector(".skip").onclick = e => { e.preventDefault(); main.focus(); };
addEventListener("hashchange", () => {
  nav.classList.remove("open"); menu.setAttribute("aria-expanded", "false");
  render(); scrollTo(0, 0);
});
render();
