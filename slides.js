// Slideshow text. Each slide is [title, [[block, what it does, example or tip], ...]].
// Slide N of a deck shows the picture images/slides/<deck>-N.png (the title slide is number 1).
const DECKS = {
  looks: [
    ["Say something", [["say ___ for ___ seconds", "Says whatever you type, for as many seconds as you choose."], ["say ___", "Says whatever you type, and keeps it there."]]],
    ["Think something", [["think ___ for ___ seconds", "Shows your words in a thought bubble, for as many seconds as you choose."], ["think ___", "Keeps the thought bubble there."]]],
    ["Switching costumes", [["switch costume to ___", "Changes to the costume you pick. Your sprite needs another costume for this."], ["next costume", "Goes to the next costume, like 1 to 2.", "With two costumes, using it twice goes 1 → 2 → 1."]]],
    ["Switching backdrops", [["switch backdrop to ___", "Changes to the backdrop you pick. You need another backdrop for this."], ["next backdrop", "Goes to the next backdrop, like 1 to 2.", "With two backdrops, using it twice goes 1 → 2 → 1."]]],
    ["Size", [["change size by ___", "Positive numbers grow your sprite. Negative numbers shrink it."], ["set size to ___%", "Sets an exact size, no matter what “change size” did before."]]],
    ["Effects", [["change ___ effect by ___", "Changes any effect by a positive or negative amount."], ["set ___ effect to ___", "Sets an effect to an exact amount."], ["clear graphic effects", "Removes all effects, so your sprite looks normal again."]]],
    ["Show and hide", [["show", "Shows your sprite."], ["hide", "Hides your sprite."]]],
    ["Layers", [["go to ___ layer", "Sends the sprite to the front or the back.", "Layers decide which sprite is on top."], ["go ___ ___ layers", "Moves forward or backward a few layers. Useful when you have many."]]],
    ["Looks values", [["costume ___", "The current costume’s number or name."], ["backdrop ___", "The current backdrop’s number or name."], ["size", "The sprite’s current size."]]]
  ],
  sound: [
    ["Playing sounds", [["play sound ___ until done", "Plays a sound (not just meow) and waits until it ends before the next block."], ["start sound ___", "Starts the sound and moves straight on to the next block."], ["stop all sounds", "Stops every sound in the project."]]],
    ["Sound effects", [["change ___ effect by ___", "Raises or lowers an effect by any amount."], ["set ___ effect to ___", "Sets an effect to an exact amount. Great for resetting it."], ["clear sound effects", "Removes all sound effects."]]],
    ["Volume", [["change volume by ___", "Changes how loud your sprite is. Negative numbers make it quieter."], ["set volume to ___%", "Sets an exact volume. Great for resetting."], ["volume", "Holds the current volume."]]]
  ],
  events: [
    ["Starting your code", [["when ⚑ clicked", "Goes at the start of your program. People click the green flag to start it."]]],
    ["When a key is pressed", [["when ___ key pressed", "Starts your code when a key is pressed. It can be any key.", "No block can go on top of it."]]],
    ["When a sprite is clicked", [["when this sprite clicked", "Starts your code only after someone clicks the sprite."]]],
    ["When the backdrop switches", [["when backdrop switches to ___", "Starts your code after the backdrop changes."]]],
    ["When something is greater than", [["when ___ > ___", "Starts your code when a value goes above your number.", "It does not have to be loudness, and the number can be positive or negative."]]],
    ["Messages", [["when I receive ___", "Starts your code when that message arrives."], ["broadcast ___", "Sends any message out to the whole project."], ["broadcast ___ and wait", "Sends the message, then waits until the code that receives it has finished."]]]
  ],
  control: [
    ["Wait", [["wait ___ seconds", "Makes your code pause. You choose how long.", "Use it to switch costumes slowly."]]],
    ["Repeat and forever", [["repeat ___", "Repeats the code inside as many times as you like.", "Like a run cycle that carries you to a wall."], ["forever", "Repeats the code inside until you press stop.", "Use it to always react to the left arrow key."]]],
    ["If blocks", [["if ___ then", "Put a sensing or operator block in the hexagon. If it is true, the code inside runs."], ["if ___ then … else", "If it is true, the first part runs. If not, the “else” part runs."]]],
    ["Wait until and repeat until", [["wait until ___", "Pauses until the thing in the hexagon is true.", "A surfer waits until a wave comes."], ["repeat until ___", "Repeats the code inside until the thing is true.", "Move 10 steps until touching a wall."]]],
    ["Stop", [["stop all", "Stops everything."], ["stop this script", "Stops only the stack of code it is in."], ["stop other scripts in sprite", "Stops this sprite’s other stacks of code."]]],
    ["Clones", [["when I start as a clone", "Starts code for a new clone."], ["create clone of ___", "Makes a copy of a sprite."], ["delete this clone", "Removes the clone."]]]
  ],
  sensing: [
    ["Touching", [["touching ___?", "Asks if you are touching the mouse pointer or a sprite.", "Questions like this fit in hexagon-shaped spaces."], ["touching color ___?", "Asks if you are touching a color you choose."], ["color ___ is touching ___?", "Asks if one color is touching another.", "Is the house color touching the fire color?"]]],
    ["Ask and answer", [["ask ___ and wait", "Asks the player a question and waits for a reply."], ["answer", "Holds what the player typed.", "Tick its box to see it on the stage."]]],
    ["Key pressed", [["key ___ pressed?", "Asks if a key is being pressed. It can be any key."]]],
    ["Mouse", [["mouse down?", "True while the mouse button is held down."], ["mouse x", "Where the mouse is on the x axis."], ["mouse y", "Where the mouse is on the y axis."]]],
    ["Drag mode", [["set drag mode ___", "Decides if players can drag your sprite.", "Useful for dragging games."]]],
    ["Loudness", [["loudness", "Measures how loud it is. You can show or hide it."]]],
    ["Timer", [["timer", "Counts time."], ["reset timer", "Sets the timer back to zero."]]],
    ["More sensing values", [["___ of ___", "Looks up a detail, such as the Stage’s backdrop number."], ["current ___", "The current year, month, minute and more."], ["days since 2000", "The number of days since 2000."], ["username", "The player’s username."]]]
  ]
};

const Slides = (() => {
  let root, i = 0, total = 0;

  function show(n) {
    i = Math.max(0, Math.min(total - 1, n));
    root.querySelectorAll(".slide").forEach((s, j) => s.hidden = j !== i);
    root.querySelectorAll(".dots button").forEach((d, j) => d.setAttribute("aria-current", j === i));
    root.querySelector("#count").textContent = `${i + 1} / ${total}`;
    root.querySelector("#prev").disabled = i === 0;
    root.querySelector("#next").disabled = i === total - 1;
  }

  function mount(el, id) {
    const deck = DECKS[id], info = BLOCKS.find(b => b.id === id);
    const slides = [
      `<div class="cover"><p>Scratch Coding Lessons</p><h1>${info.name} Blocks</h1><p>by Ishaan</p></div>`,
      ...deck.map(([title, items], n) => `
        <h2>${title}</h2>
        <div class="slide-body">
          <ul>${items.map(([b, what, tip]) => `<li><code>${b}</code><p>${what}</p>${tip ? `<p class="tip">💡 ${tip}</p>` : ""}</li>`).join("")}</ul>
          <figure><img src="images/slides/${id}-${n + 2}.png" alt="Scratch blocks: ${items.map(x => x[0]).join(", ")}"></figure>
        </div>`),
      `<div class="cover"><h1>Great work! 🎉</h1><p>Now try the challenge: ${CHALLENGES[id].title}</p><a class="btn light" href="#/play/${id}">Try it →</a></div>`
    ];
    total = slides.length;
    el.innerHTML = `<div id="deck" style="--c:${info.color}">
      <a class="back" href="#/blocks/${id}">← Back to lesson</a>
      <div class="frame">${slides.map(s => `<section class="slide">${s}</section>`).join("")}</div>
      <div class="controls">
        <button id="prev" aria-label="Previous slide">←</button>
        <div class="dots">${slides.map((_, j) => `<button data-go="${j}" aria-label="Slide ${j + 1}"></button>`).join("")}</div>
        <span id="count" aria-live="polite"></span>
        <button id="next" aria-label="Next slide">→</button>
        <button id="full">Full screen</button>
      </div></div>`;
    root = el.querySelector("#deck");
    root.onclick = e => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.id === "prev") show(i - 1);
      if (b.id === "next") show(i + 1);
      if (b.dataset.go) show(+b.dataset.go);
      if (b.id === "full") document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.();
    };
    let startX = null;
    root.ontouchstart = e => startX = e.touches[0].clientX;
    root.ontouchend = e => { const d = e.changedTouches[0].clientX - startX; if (Math.abs(d) > 50) show(i + (d < 0 ? 1 : -1)); };
    show(0);
  }

  addEventListener("keydown", e => {
    if (!root?.isConnected) return;
    const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (step) { e.preventDefault(); show(i + step); }
  });

  return { mount };
})();
