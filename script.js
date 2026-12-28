// FADE UPS: anything with .reveal fades up the first time it scrolls into
// view (style.css hides it until then)
const revealer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      revealer.unobserve(entry.target);
    });
  },
  { threshold: 0.15 }
);
document.querySelectorAll(".reveal").forEach((el) => revealer.observe(el));

// TOUCH SCREENS
// Phones and tablets have no hover, so tapping does what hovering does on desktop.
const hasHover = window.matchMedia("(hover: hover)");

// Tap a card to flip it, tap it again (or another one) to flip it back.
// (The CTF chips do the same in chip.js.)
const flippables = document.querySelectorAll(".member-container");

flippables.forEach((card) => {
  card.addEventListener("click", (event) => {
    if (hasHover.matches || event.target.closest("a")) return;

    flippables.forEach((other) => {
      if (other !== card) other.classList.remove("is-flipped");
    });
    card.classList.toggle("is-flipped");
  });
});

// First tap on CTFs opens the dropdown, second tap goes to the section
const ctfsMenu = document.querySelector(".ctfs-menu-item");

ctfsMenu.addEventListener("click", (event) => {
  if (hasHover.matches) return;

  const isOpening =
    event.target.closest(".ctfs-nav-link") &&
    !ctfsMenu.classList.contains("is-open");

  if (isOpening) event.preventDefault();
  ctfsMenu.classList.toggle("is-open", Boolean(isOpening));
});

document.addEventListener("pointerdown", (event) => {
  if (!ctfsMenu.contains(event.target)) ctfsMenu.classList.remove("is-open");
});

// LINE-UP: the first time you scroll to the cards, they get dealt face down
// like at a blackjack table, then flipped over one by one
setUpDeal();

// CTFS: the chips get tossed onto the table the first time you scroll to them
setUpChips();

function setUpChips() {
  const table = document.querySelector(".ctfs-table");
  if (!table || !window.MiNoirChip) return;

  const chips = [...table.querySelectorAll(".chip")].map(MiNoirChip.build);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let queue = Promise.resolve(); // one handful of chips at a time
  chips.forEach((chip) => chip.classList.add("is-waiting"));

  // The chips that scroll into view together get tossed together, left to right
  const observer = new IntersectionObserver(
    (entries) => {
      const hand = entries.filter((e) => e.isIntersecting).map((e) => e.target);
      if (!hand.length) return;
      hand.forEach((chip) => observer.unobserve(chip));
      hand.sort((a, b) => a.offsetTop - b.offsetTop || a.offsetLeft - b.offsetLeft);
      queue = queue.then(() =>
        Promise.all(hand.map((chip, i) => MiNoirChip.toss(chip, i * 170)))
      );
    },
    { threshold: 0.4 }
  );
  chips.forEach((chip) => observer.observe(chip));

  // Every few seconds one of them shows off with a spin,
  // unless you're busy with one
  let last = null;
  const onScreen = (chip) => {
    const box = chip.getBoundingClientRect();
    return box.bottom > 0 && box.top < window.innerHeight;
  };
  (function showOff() {
    setTimeout(() => {
      const busy = table.querySelector(
        ".chip:hover, .chip.is-flipped, .chip:focus-visible, .chip:has(:focus-visible), .chip.is-tossing"
      );
      const ready = chips.filter(
        (chip) => chip !== last && !chip.classList.contains("is-waiting") && onScreen(chip)
      );
      if (!busy && !document.hidden && ready.length) {
        last = ready[Math.floor(Math.random() * ready.length)];
        MiNoirChip.trick(last);
      }
      showOff();
    }, 4500 + Math.random() * 3500);
  })();
}

function setUpDeal() {
  const table = document.querySelector(".member-members");
  if (!table || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;

  const cards = [...table.querySelectorAll(".member-container")];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let queue = Promise.resolve(); // one group of cards at a time

  table.classList.add("is-dealing"); // hides the cards until they're dealt

  // Slide a card from the dealer (above the middle of the screen) to its spot
  function deal(card) {
    const cover = document.createElement("div");
    cover.className = "member-cover";
    card.append(cover);
    card.classList.add("is-dealt", "is-flying");

    const box = card.getBoundingClientRect();
    const fromX = window.innerWidth / 2 - (box.left + box.width / 2);
    const fromY = -box.height * 0.85;
    const tilt = (fromX >= 0 ? -1 : 1) * (22 + Math.random() * 14);

    const flight = card.animate(
      [
        {
          transform: `translate(${fromX}px, ${fromY}px) rotate(${tilt}deg) scale(0.55)`,
          opacity: 0,
          easing: "cubic-bezier(.15, .75, .25, 1)",
        },
        { opacity: 1, offset: 0.12 },
        // slides a hair too far, then settles
        {
          transform: `translate(0px, 0px) rotate(${-tilt * 0.06}deg) scale(1)`,
          offset: 0.82,
          easing: "ease-in-out",
        },
        { transform: "translate(0px, 0px) rotate(0deg) scale(1)" },
      ],
      { duration: 620 }
    );
    // high in the air = big soft shadow, on the table = tight shadow
    cover.animate([{ "--lift": 1 }, { "--lift": 0 }], {
      duration: 620,
      easing: "cubic-bezier(.15, .75, .25, 1)",
    });
    return flight.finished.then(() => card.classList.remove("is-flying"));
  }

  // Turn it face up: the back turns edge-on, then the face turns in
  function flip(card) {
    const cover = card.querySelector(".member-cover");
    const inner = card.querySelector(".member-inner");
    const half = 170;
    card.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.07)" }, { transform: "scale(1)" }],
      { duration: half * 2, easing: "ease-in-out" }
    );
    cover.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(90deg)" }], {
      duration: half,
      easing: "ease-in",
      fill: "forwards",
    });
    const reveal = inner.animate(
      [{ transform: "rotateY(-90deg)" }, { transform: "rotateY(0deg)" }],
      { duration: half, delay: half, easing: "ease-out", fill: "backwards" }
    );
    return reveal.finished.then(() => cover.remove());
  }

  // Cards that come into view together are dealt as one hand:
  // all face down first, then the showdown
  const observer = new IntersectionObserver(
    (entries) => {
      const hand = entries
        .filter((entry) => entry.isIntersecting)
        .map((entry) => entry.target)
        .sort((a, b) => cards.indexOf(a) - cards.indexOf(b));
      if (!hand.length) return;
      hand.forEach((card) => observer.unobserve(card));

      queue = queue.then(async () => {
        await Promise.all(hand.map((card, i) => wait(i * 170).then(() => deal(card))));
        await wait(220);
        await Promise.all(hand.map((card, i) => wait(i * 160).then(() => flip(card))));
      });
    },
    { threshold: 0.35 }
  );
  cards.forEach((card) => observer.observe(card));
}

// SLOT MACHINE (main section)
const slot = document.querySelector(".slot");
if (slot) setUpSlot(slot);

function setUpSlot(slot) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reels = [...slot.querySelectorAll(".slot-reel")];
  const display = slot.querySelector(".slot-display");
  const msg = slot.querySelector(".slot-msg");
  const status = slot.querySelector(".slot-status");
  const flagsCounter = slot.querySelector(".slot-flags");
  const triesCounter = slot.querySelector(".slot-tries");
  const spinButton = slot.querySelector(".slot-spin");
  const lever = slot.querySelector(".slot-lever");
  const rod = slot.querySelector(".slot-lever-rod");
  const tray = slot.querySelector(".slot-tray");

  const FLAG_ICON =
    '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="5" width="5" height="55" rx="2.5"/><path d="M17 8c9-5 17 4 27 0 6-2.4 10-3 13-2v27c-3-1-7-.4-13 2-10 4-18-5-27 0z"/></svg>';
  const SYMBOLS = {
    logo: {
      html: '<img src="./img/Logo.png" alt="" draggable="false" />',
      win: "FLAG{M1_N01R}",
    },
    seven: { html: '<span class="sym-7">7</span>', win: "LUCKY 777!" },
    bar: { html: '<span class="sym-bar">BAR</span>', win: "TRIPLE BAR!" },
    flag: { html: FLAG_ICON, win: "FLAG CAPTURED!" },
    spade: {
      html: '<span class="sym-suit">&#9824;&#xFE0E;</span>',
      win: "ACE OF SPADES!",
    },
    heart: {
      html: '<span class="sym-suit">&#9829;&#xFE0E;</span>',
      win: "ALL HEART!",
    },
    diamond: {
      html: '<span class="sym-suit">&#9830;&#xFE0E;</span>',
      win: "DIAMOND HANDS!",
    },
  };
  const NAMES = Object.keys(SYMBOLS);
  const TICKER =
    "PULL THE LEVER  *  FEELING LUCKY?  *  4 PLAYERS  *  EST. DEC 2024  *";
  const SPINNING = ["SUBMITTING FLAG...", "BRUTE FORCING...", "CRACKING HASH..."];
  const ALMOST = ["SO CLOSE... 2/3", "ALMOST PWNED", "NEARLY ROOTED", "1 BYTE OFF..."];
  const MISS = [
    "INCORRECT FLAG",
    "TRY HARDER",
    "ACCESS DENIED",
    "404 LUCK NOT FOUND",
    "SEGFAULT. RETRY?",
  ];

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const randomSymbol = (except = []) =>
    pick(NAMES.filter((name) => !except.includes(name)));
  const cell = (name) =>
    `<div class="slot-cell" data-sym="${name}">${SYMBOLS[name].html}</div>`;
  const twoDigits = (n) => String(Math.min(n, 99)).padStart(2, "0");

  let busy = true; // nothing works until it has powered on
  let tries = 0;
  let flags = 0;
  let round = 0; // timers from an older spin check this and back off
  let blinkTimer = 0;

  // The lights around the sign, numbered clockwise so the chase goes around.
  // 36 bulbs, a multiple of 3, so the "every 3rd bulb" pattern has no seam.
  function buildBulbs() {
    const across = 15;
    const down = 3;
    const edge = "0.55em";
    const at = (k, n) => `calc(${edge} + (100% - 2 * ${edge}) * ${k / n})`;
    const spots = [];
    for (let k = 0; k < across; k++) spots.push([at(k, across - 1), edge]);
    for (let k = 1; k <= down; k++)
      spots.push([`calc(100% - ${edge})`, at(k, down + 1)]);
    for (let k = across - 1; k >= 0; k--)
      spots.push([at(k, across - 1), `calc(100% - ${edge})`]);
    for (let k = down; k >= 1; k--) spots.push([edge, at(k, down + 1)]);

    slot.querySelector(".slot-bulbs").innerHTML = spots
      .map(
        ([x, y], i) =>
          `<span class="slot-bulb" style="left: ${x}; top: ${y}; --i: ${i}; --phase: ${(3 - (i % 3)) % 3}; --alt: ${i % 2}"></span>`
      )
      .join("");
  }

  // LED screen
  function showMessage(text, { ticker = false, announce = false } = {}) {
    clearInterval(blinkTimer);
    display.classList.toggle("is-ticker", ticker);
    if (ticker) msg.innerHTML = `<span>${text}</span><span>${text}</span>`;
    else msg.textContent = text;
    if (announce) status.textContent = text;
  }
  function alternate(texts) {
    let i = 0;
    showMessage(texts[0]);
    blinkTimer = setInterval(() => {
      i = (i + 1) % texts.length;
      msg.textContent = texts[i];
    }, 650);
  }

  // REELS
  // Each reel shows 3 symbols: [above, on the payline, below]
  function setReel(reel, names) {
    reel.firstElementChild.innerHTML = names.map(cell).join("");
  }

  function spinReel(reel, names, duration) {
    const strip = reel.firstElementChild;
    const current = [...strip.children].map((el) => el.dataset.sym);
    const extra = Array.from(
      { length: reduceMotion.matches ? 3 : Math.round(duration / 75) },
      () => randomSymbol()
    );
    // New symbols on top, the old ones at the bottom, and the strip slides down
    strip.innerHTML = [...names, ...extra, ...current].map(cell).join("");
    const h = strip.firstElementChild.getBoundingClientRect().height;
    const start = -(names.length + extra.length) * h;

    const move = strip.animate(
      [
        { transform: `translateY(${start}px)`, easing: "ease-out" },
        // a little kick back up like a real reel, then off it goes
        {
          transform: `translateY(${start - h * 0.22}px)`,
          offset: 0.06,
          easing: "cubic-bezier(.45, .05, .3, 1)",
        },
        // goes a bit too far, then bounces back onto the line
        { transform: `translateY(${h * 0.18}px)`, offset: 0.92, easing: "ease-in-out" },
        { transform: "translateY(0)" },
      ],
      { duration }
    );
    if (!reduceMotion.matches) {
      const blur = `blur(${(h * 0.025).toFixed(1)}px)`;
      strip.animate(
        [
          { filter: "blur(0)" },
          { filter: blur, offset: 0.15 },
          { filter: blur, offset: 0.7 },
          { filter: "blur(0)", offset: 0.88 },
          { filter: "blur(0)" },
        ],
        { duration }
      );
    }
    // the last frame shows exactly these 3, so swapping them in is invisible
    return move.finished.then(() => setReel(reel, names));
  }

  // The odds (rigged a little, so people actually get to see a jackpot)
  function pickOutcome() {
    const roll = Math.random();
    if (roll < 0.1) return { names: ["logo", "logo", "logo"] };
    if (roll < 0.28) {
      const same = randomSymbol(["logo"]);
      return { names: [same, same, same] };
    }
    if (roll < 0.62) {
      const same = randomSymbol();
      const odd = randomSymbol([same]);
      const order = Math.random();
      // tease: the 3rd one stops just above or below the line
      if (order < 0.7) return { names: [same, same, odd], tease: same };
      return { names: order < 0.85 ? [same, odd, same] : [odd, same, same] };
    }
    const a = randomSymbol();
    const b = randomSymbol([a]);
    return { names: [a, b, randomSymbol([a, b])] };
  }

  async function play(auto = false) {
    busy = true;
    const thisRound = ++round;
    slot.classList.remove("is-win", "is-jackpot");
    reels.forEach((reel) => reel.classList.remove("is-win"));
    slot.classList.add("is-spinning");
    if (!auto) triesCounter.textContent = twoDigits(++tries);
    showMessage(pick(SPINNING));

    // the first spin when the page opens is always a jackpot
    const outcome = auto ? { names: ["logo", "logo", "logo"] } : pickOutcome();
    const [a, b] = outcome.names;
    const quick = reduceMotion.matches;
    const tense = a === b && !quick;
    let times = [1300, 1750, tense ? 3400 : 2200];
    if (auto) times = [1100, 1500, 2700];
    if (quick) times = [250, 350, 450];

    const rows = outcome.names.map((name, i) => {
      const row = [randomSymbol([name]), name, randomSymbol([name])];
      if (i === 2 && outcome.tease) row[Math.random() < 0.5 ? 0 : 2] = outcome.tease;
      return row;
    });

    // first two match: the last reel glows and takes its sweet time
    if (tense) {
      setTimeout(() => {
        if (round !== thisRound) return;
        slot.classList.add("is-tense");
        showMessage("HOLD YOUR BREATH...");
      }, times[1]);
    }

    await Promise.all(reels.map((reel, i) => spinReel(reel, rows[i], times[i])));
    slot.classList.remove("is-spinning", "is-tense");
    finish(outcome.names, thisRound);
    busy = false;
  }

  function finish([a, b, c], thisRound) {
    if (a === b && b === c) {
      flagsCounter.textContent = twoDigits(++flags);
      reels.forEach((reel) => reel.classList.add("is-win"));
      slot.classList.add("is-win");
      if (a === "logo") {
        slot.classList.add("is-jackpot");
        alternate(["** JACKPOT **", SYMBOLS.logo.win]);
        status.textContent = `Jackpot! ${SYMBOLS.logo.win}`;
        burst(48, true);
      } else {
        showMessage(SYMBOLS[a].win, { announce: true });
        burst(18, false);
      }
      setTimeout(() => {
        if (round === thisRound) slot.classList.remove("is-win", "is-jackpot");
      }, 4000);
    } else {
      const almost = a === b || b === c || a === c;
      showMessage(pick(almost ? ALMOST : MISS), { announce: true });
    }

    // back to "pull the lever" after a while
    setTimeout(() => {
      if (round === thisRound && !busy) showMessage(TICKER, { ticker: true });
    }, 6000);
  }

  // Coins, suits and (on a jackpot) the CTF chips fly out of the tray
  function burst(count, jackpot) {
    if (reduceMotion.matches) return;
    // a fixed layer, so nothing flying off screen can make the page scroll sideways
    const layer = document.createElement("div");
    layer.className = "slot-confetti";
    document.body.append(layer);

    const box = tray.getBoundingClientRect();
    const unit = parseFloat(getComputedStyle(slot).fontSize); // 1em of the machine
    const chips = ["Dawg", "L3ak", "UMD", "Glacier"];
    let longest = 0;

    for (let i = 0; i < count; i++) {
      const kind = jackpot && i % 4 === 0 ? "chip" : i % 2 ? "coin" : "suit";
      const el = document.createElement(kind === "chip" ? "img" : "span");
      el.className = `slot-particle slot-particle-${kind}`;
      if (kind === "chip") {
        el.src = `./img/CTF-${pick(chips)}.png`;
        el.alt = "";
      }
      if (kind === "suit")
        el.textContent = pick(["\u2660", "\u2665", "\u2666", "\u2663"]) + "\uFE0E";
      const size = kind === "suit" ? 1.5 + Math.random() * 1.3 : 1 + Math.random() * 0.8;
      el.style.fontSize = `${unit * size}px`;
      el.style.left = `${box.left + box.width * (0.15 + Math.random() * 0.7)}px`;
      el.style.top = `${box.top + box.height * 0.4}px`;
      layer.append(el);

      const dx = (Math.random() - 0.5) * unit * (jackpot ? 36 : 22);
      const up = unit * (jackpot ? 9 + Math.random() * 13 : 6 + Math.random() * 8);
      const down = unit * (8 + Math.random() * 10);
      const turn = (Math.random() - 0.5) * 720;
      const flip = 360 * (1 + Math.floor(Math.random() * 3));
      const duration = 1300 + Math.random() * 900;
      const delay = Math.random() * (jackpot ? 700 : 200);
      longest = Math.max(longest, duration + delay);

      const place = (x, y, r, f, s) =>
        `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${r}deg) rotateX(${f}deg) scale(${s})`;
      el.animate(
        [
          { transform: place(0, 0, 0, 0, 0.3), opacity: 0, easing: "cubic-bezier(.2, .6, .35, 1)" },
          { opacity: 1, offset: 0.06 },
          {
            transform: place(dx / 2, -up, turn / 2, flip / 2, 1),
            offset: 0.42,
            easing: "cubic-bezier(.55, 0, .85, .45)",
          },
          { opacity: 1, offset: 0.8 },
          { transform: place(dx, down, turn, flip, 0.9), opacity: 0 },
        ],
        { duration, delay, fill: "both" }
      );
    }
    setTimeout(() => layer.remove(), longest + 100);
  }

  // LEVER
  // --pull: 0 = up, 1 = all the way down. --pop makes the knob bigger halfway,
  // when it swings towards you.
  let pull = 0;
  let pulling = false;
  let frame = 0;

  function setPull(value) {
    pull = value;
    lever.style.setProperty("--pull", value.toFixed(3));
    lever.style.setProperty("--pop", Math.max(0, 1 - Math.abs(1 - 2 * value)).toFixed(3));
  }
  function moveLever(to, duration, ease) {
    cancelAnimationFrame(frame);
    const from = pull;
    const startTime = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        const t = duration > 0 ? Math.min(1, (now - startTime) / duration) : 1;
        setPull(from + (to - from) * ease(t));
        if (t < 1) frame = requestAnimationFrame(step);
        else resolve();
      };
      frame = requestAnimationFrame(step);
    });
  }
  const easeIn = (t) => t * t * t;
  const springBack = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2; // overshoots a bit

  async function pullLever(auto = false) {
    if (busy || pulling) return;
    pulling = true;
    const quick = reduceMotion.matches;
    await moveLever(1, quick ? 0 : 230 * (1 - pull), easeIn);
    play(auto);
    await moveLever(0, quick ? 0 : 650, springBack);
    pulling = false;
  }

  // Drag the lever down (mouse or finger), or just click / tap it
  let drag = null;
  let skipClick = false;

  lever.addEventListener("pointerdown", (event) => {
    skipClick = false;
    if (busy || pulling || event.button !== 0) return;
    drag = { y: event.clientY, travel: rod.offsetHeight * 2, moved: false };
    lever.setPointerCapture(event.pointerId);
  });
  lever.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const dy = event.clientY - drag.y;
    if (Math.abs(dy) > 4) drag.moved = true;
    if (drag.moved) setPull(Math.min(1, Math.max(0, dy / drag.travel)));
  });
  const letGo = () => {
    if (!drag) return;
    const { moved } = drag;
    drag = null;
    if (!moved) return; // a plain click, the click listener handles it
    skipClick = true;
    if (pull > 0.45) pullLever();
    else moveLever(0, 400, springBack);
  };
  lever.addEventListener("pointerup", letGo);
  lever.addEventListener("pointercancel", letGo);
  lever.addEventListener("click", () => {
    if (skipClick) {
      skipClick = false;
      return;
    }
    pullLever();
  });
  spinButton.addEventListener("click", () => pullLever());

  // START
  buildBulbs();
  const startCenters = [];
  reels.forEach((reel) => {
    const center = randomSymbol(["logo", ...startCenters]);
    startCenters.push(center);
    setReel(reel, [randomSymbol(), center, randomSymbol()]);
  });

  // Lights come on the first time you see it, then it pulls itself
  function powerOn() {
    slot.classList.remove("is-off");
    const quick = reduceMotion.matches;
    if (!quick) slot.classList.add("is-booting");
    setTimeout(() => {
      slot.classList.remove("is-booting");
      busy = false;
      pullLever(true);
    }, quick ? 0 : 1100);
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      setTimeout(powerOn, 300);
    },
    { threshold: 0.4 }
  );
  observer.observe(slot);
}
