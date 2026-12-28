// 3D CASINO CHIPS
// Turns this:
//   <article class="chip" style="--chip: #1e1e1e">
//     <img class="chip-art" src="chip.png" alt="..." />
//     <div class="chip-details">...</div>
//   </article>
// into a real 3D chip: the art on the front, the details on the back and a
// striped edge in between, built from thin slats. chip.css styles it.
// Used by the CTFS section and the writeup pages.
(function () {
  const SLATS = 48;
  // The white blocks round the chip art, in degrees clockwise from 12 o'clock.
  // Measured from img/CTF-*.png (all four share the same chip), so the stripes
  // on the edge line up with the ones on the faces.
  const SPOTS = [
    [12.5, 30.5],
    [65.5, 83],
    [123.5, 141.5],
    [192.5, 210.5],
    [245, 263],
    [303.5, 321.5],
  ];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canHover = window.matchMedia("(hover: hover)");
  const round = (n) => Math.round(n * 100) / 100;

  function make(className, tag = "div") {
    const el = document.createElement(tag);
    el.className = className;
    return el;
  }

  // Paint for the slat between angles a0 and a1: the chip colour, white where
  // a block crosses it
  function slatPaint(a0, a1) {
    const stops = [];
    let at = 0;
    for (const [from, to] of SPOTS) {
      const lo = Math.max(from, a0);
      const hi = Math.min(to, a1);
      if (hi <= lo) continue;
      const pLo = round(((lo - a0) / (a1 - a0)) * 100);
      const pHi = round(((hi - a0) / (a1 - a0)) * 100);
      if (pLo > at) stops.push(`var(--chip) ${at}% ${pLo}%`);
      stops.push(`var(--spot) ${pLo}% ${pHi}%`);
      at = pHi;
    }
    if (!stops.length) return "var(--chip)";
    if (at < 100) stops.push(`var(--chip) ${at}% 100%`);
    return `linear-gradient(90deg, ${stops.join(", ")})`;
  }

  function buildEdge() {
    const edge = make("chip-edge");
    const step = 360 / SLATS;
    // slat width and distance from the middle, as parts of the diameter
    edge.style.setProperty("--slat-w", (Math.sin(Math.PI / SLATS) + 0.004).toFixed(5));
    edge.style.setProperty("--slat-r", (Math.cos(Math.PI / SLATS) / 2).toFixed(5));
    for (let i = 0; i < SLATS; i++) {
      const a0 = i * step;
      const mid = a0 + step / 2;
      // light from above: the bottom of the edge is in shadow
      const dark = round((0.5 * (1 - Math.cos((mid * Math.PI) / 180))) / 2);
      const slat = make("", "i");
      slat.style.setProperty("--a", `${mid}deg`);
      slat.style.background = `var(--bevel), linear-gradient(rgba(0,0,0,${dark}), rgba(0,0,0,${dark})), ${slatPaint(a0, a0 + step)}`;
      edge.append(slat);
    }
    return edge;
  }

  function build(chip) {
    if (chip.classList.contains("is-built")) return chip;
    const art = chip.querySelector(".chip-art");
    const details = chip.querySelector(".chip-details");

    // "Top 9%" from the placing
    const rank = details && details.querySelector("[data-rank][data-teams]");
    if (rank && !details.querySelector(".chip-top")) {
      const top = Math.ceil((rank.dataset.rank / rank.dataset.teams) * 100);
      const badge = make("chip-top", "p");
      badge.textContent = `Top ${top}%`;
      rank.after(badge);
    }

    const front = make("chip-face chip-front");
    front.append(art, make("chip-glare"));
    const inlay = make("chip-inlay");
    if (details) inlay.append(details);
    const back = make("chip-face chip-back");
    back.append(inlay, make("chip-glare"));

    const coin = make("chip-coin");
    coin.append(buildEdge(), front, back);
    const spin = make("chip-spin");
    spin.append(coin);
    const tilt = make("chip-tilt");
    tilt.append(spin);
    const toss = make("chip-toss");
    toss.append(tilt);
    chip.prepend(make("chip-shadow"), make("chip-ripple"), toss);

    chip.style.setProperty("--art", `url("${art.src}")`);
    chip.classList.add("is-built");

    // Mouse: the chip tips towards where you point
    chip.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || reduceMotion.matches) return;
      const box = chip.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 2 - 1;
      const y = ((event.clientY - box.top) / box.height) * 2 - 1;
      chip.style.setProperty("--chip-tx", round(Math.max(-1, Math.min(1, x))));
      chip.style.setProperty("--chip-ty", round(Math.max(-1, Math.min(1, y))));
    });
    chip.addEventListener("pointerleave", () => {
      chip.style.removeProperty("--chip-tx");
      chip.style.removeProperty("--chip-ty");
    });

    // Touch: tap to flip it over (mice flip it by hovering)
    chip.addEventListener("click", (event) => {
      if (canHover.matches || event.target.closest("a")) return;
      document.querySelectorAll(".chip.is-flipped").forEach((other) => {
        if (other !== chip) other.classList.remove("is-flipped");
      });
      chip.classList.toggle("is-flipped");
    });
    return chip;
  }

  // Flick the chip onto the table: it falls from above, flipping end over end,
  // lands with a clack, hops and rattles flat
  function toss(chip, delay = 0) {
    chip.classList.remove("is-waiting");
    if (reduceMotion.matches) return Promise.resolve();

    const layer = chip.querySelector(".chip-toss");
    const ripple = chip.querySelector(".chip-ripple");
    const d = chip.offsetWidth;
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * d * (0.12 + Math.random() * 0.2);
    const y = -d * (0.45 + Math.random() * 0.25);
    const z = d * 1.15;
    const axis = round(Math.random() * 0.6 - 0.3); // a slightly wonky flip
    const turns = Math.random() < 0.5 ? 720 : 1080;
    const w = 8 + Math.random() * 3; // how hard it rattles
    const duration = 1300;
    const land = 0.52; // the moment it hits the table
    const at = (tx, ty, tz, flip, rx, ry) =>
      `translate3d(${round(tx)}px, ${round(ty)}px, ${round(tz)}px) rotate3d(1, ${axis}, 0, ${flip}deg) rotateX(${round(rx)}deg) rotateY(${round(ry)}deg)`;
    const fall = "cubic-bezier(.5, 0, .9, .6)"; // gravity: faster and faster
    const wobble = "cubic-bezier(.45, 0, .55, 1)";

    chip.classList.add("is-tossing");
    const flight = layer.animate(
      [
        { transform: at(x, y, z, -turns, 0, 0), easing: fall },
        { transform: at(0, 0, 0, 0, 0, 0), offset: land, easing: "cubic-bezier(.2, .7, .4, 1)" },
        { transform: at(0, 0, d * 0.07, 0, w, 0), offset: land + 0.1, easing: "cubic-bezier(.5, 0, .8, .4)" },
        { transform: at(0, 0, 0, 0, 0, -w * 0.7), offset: land + 0.19, easing: wobble },
        { transform: at(0, 0, 0, 0, -w * 0.45, 0), offset: land + 0.27, easing: wobble },
        { transform: at(0, 0, 0, 0, 0, w * 0.28), offset: land + 0.34, easing: wobble },
        { transform: at(0, 0, 0, 0, w * 0.12, 0), offset: land + 0.4, easing: wobble },
        { transform: at(0, 0, 0, 0, 0, 0) },
      ],
      { duration, delay, fill: "backwards" }
    );
    // fades in as it drops into view
    chip.animate([{ "--chip-o": 0 }, { "--chip-o": 1, offset: 0.12 }], {
      duration,
      delay,
      fill: "backwards",
    });
    // high in the air = big soft shadow
    chip.animate(
      [
        { "--chip-air": 1.3, easing: fall },
        { "--chip-air": 0, offset: land, easing: "ease-out" },
        { "--chip-air": 0.09, offset: land + 0.1, easing: "ease-in" },
        { "--chip-air": 0, offset: land + 0.19 },
        { "--chip-air": 0 },
      ],
      { duration, delay, fill: "backwards" }
    );
    // the clack
    ripple.animate(
      [
        { transform: "scale(.94)", opacity: 0.75 },
        { transform: "scale(1.45)", opacity: 0 },
      ],
      { duration: 750, delay: delay + duration * land, easing: "cubic-bezier(.15, .7, .3, 1)" }
    );
    return flight.finished.then(() => chip.classList.remove("is-tossing"));
  }

  // A little show-off: the chip pops up and spins round once
  function trick(chip) {
    if (reduceMotion.matches) return Promise.resolve();
    const layer = chip.querySelector(".chip-spin");
    const d = chip.offsetWidth;
    const turn = Math.random() < 0.6 ? "rotateY" : "rotateX";
    const duration = 1500;
    chip.animate([{ "--chip-air": 0 }, { "--chip-air": 0.35 }, { "--chip-air": 0 }], {
      duration,
      easing: "ease-in-out",
    });
    return layer.animate(
      [
        { transform: `translateZ(0px) ${turn}(0deg)` },
        { transform: `translateZ(${round(d * 0.2)}px) ${turn}(180deg)`, offset: 0.45 },
        { transform: `translateZ(0px) ${turn}(360deg)` },
      ],
      { duration, easing: "cubic-bezier(.45, 0, .2, 1)" }
    ).finished;
  }

  window.MiNoirChip = { build, toss, trick };
})();
