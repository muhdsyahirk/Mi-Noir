// WRITEUP PAGES
// Each writeup is a folder with a markdown file and a small HTML page whose
// <body> holds the CTF's details (see umdctf/umdctf.html). This builds the
// casino page round the markdown:
//   ## Challenge N: Name     -> a playing card (A, 2, 3... suit from the category)
//   **Category:** / **Difficulty:** / **Points:**  -> category, stakes and a payout chip
//   ### Flag + `flag{...}`   -> a scratch card
//   **Label:** + code block  -> a code panel with a copy button
//   any other ## heading     -> a plain panel
(async function () {
  const page = document.body;
  const info = page.dataset;
  const root = info.root || "../../";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  // \uFE0E keeps the suits as text, not emoji
  const SPADE = "\u2660\uFE0E";
  const HEART = "\u2665\uFE0E";
  const DIAMOND = "\u2666\uFE0E";
  const CLUB = "\u2663\uFE0E";
  const SUITS = [SPADE, HEART, CLUB, DIAMOND];
  const CATEGORY_SUITS = [
    [/web/i, SPADE],
    [/crypto/i, DIAMOND],
    [/rev/i, CLUB],
    [/forensic/i, HEART],
    [/pwn|binary|exploit/i, SPADE],
    [/osint|stego/i, HEART],
    [/block|chain/i, DIAMOND],
    [/misc/i, CLUB],
  ];
  const STAKES = [
    [/easy|beginner|baby|warm/i, 1],
    [/medium|normal|intermediate/i, 2],
    [/hard/i, 3],
    [/insane|expert|extreme/i, 4],
  ];

  const esc = (text) =>
    String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const make = (tag, className, html) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (html) el.innerHTML = html;
    return el;
  };
  const isRed = (suit) => suit === HEART || suit === DIAMOND;
  const pick = (meta, key) => {
    const found = Object.keys(meta).find((k) => k.toLowerCase() === key);
    return found ? meta[found] : "";
  };

  // READ THE MARKDOWN
  let source;
  try {
    const response = await fetch(info.md);
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    const markdown = await response.text();
    source = make("div", "", window.marked ? marked.parse(markdown) : "");
    if (!window.marked) source.append(make("pre", "", esc(markdown)));
  } catch (error) {
    source = make(
      "div",
      "",
      `<h2>The dealer dropped the cards</h2><p>Couldn't load this writeup (${esc(error.message)}).</p>`
    );
  }

  // Split it at the ## headings
  const sections = [];
  let current = { title: "", nodes: [] };
  for (const node of [...source.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) continue;
    if (node.nodeName === "H1" || node.nodeName === "HR") continue; // the page has its own title
    if (node.nodeName === "H2") {
      if (current.title || current.nodes.length) sections.push(current);
      current = { title: node.textContent.trim(), nodes: [] };
    } else {
      current.nodes.push(node);
    }
  }
  if (current.title || current.nodes.length) sections.push(current);

  // "*Writeup compiled by...*" at the very end becomes the signature
  let signature = null;
  const lastSection = sections[sections.length - 1];
  const lastNode = lastSection && lastSection.nodes[lastSection.nodes.length - 1];
  if (
    lastNode &&
    lastNode.nodeName === "P" &&
    [...lastNode.childNodes].every(
      (c) => c.nodeName === "EM" || c.nodeName === "BR" || !c.textContent.trim()
    )
  ) {
    signature = lastSection.nodes.pop();
  }

  // BUILD THE PANELS
  const usedIds = new Set();
  const slug = (text) => {
    const base = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
    let id = base;
    for (let n = 2; usedIds.has(id); n++) id = `${base}-${n}`;
    usedIds.add(id);
    return id;
  };

  const challenges = [];
  const main = make("main", "wu-main");

  for (const section of sections) {
    const panel = make("section", "wu-panel");
    const body = make("div", "wu-body");
    const isChallenge =
      /^challenge\b/i.test(section.title) ||
      section.nodes.some((n) => n.nodeName === "H3" && /^flag$/i.test(n.textContent.trim()));

    if (isChallenge) {
      const i = challenges.length;
      const meta = readMeta(section.nodes);
      const category = pick(meta, "category");
      const suit =
        (category && (CATEGORY_SUITS.find(([re]) => re.test(category)) || [])[1]) ||
        SUITS[i % SUITS.length];
      const rank = RANKS[i % RANKS.length];
      const number = (section.title.match(/^challenge\s*(\d+)/i) || [])[1] || i + 1;
      const name = section.title.replace(/^challenge\s*\d*\s*[:.\-–—]?\s*/i, "") || section.title;
      const points = parseInt(pick(meta, "points").replace(/[^\d]/g, ""), 10) || 0;

      panel.classList.add("wu-card", isRed(suit) ? "is-red" : "is-black");
      panel.id = slug(name);
      panel.innerHTML = `
        <div class="wu-corner" aria-hidden="true"><b>${rank}</b><span>${suit}</span></div>
        <div class="wu-corner is-flip" aria-hidden="true"><b>${rank}</b><span>${suit}</span></div>
        <span class="wu-watermark" aria-hidden="true">${suit}</span>
        <header class="wu-card-head">
          <p class="wu-kicker">Challenge ${esc(number)}</p>
          <h2>${esc(name)}</h2>
        </header>`;
      const metaRow = buildMeta(meta, suit);
      if (metaRow) panel.querySelector(".wu-card-head").append(metaRow);
      challenges.push({ id: panel.id, name, rank, suit, points, category });
    } else {
      panel.id = slug(section.title || "intro");
      if (section.title) panel.append(make("h2", "wu-panel-title", esc(section.title)));
    }

    body.append(...section.nodes);
    dress(body);
    panel.append(body);
    main.append(panel);
  }

  // **Category:** Web  /  **Difficulty:** Medium  /  **Points:** 250
  function readMeta(nodes) {
    const index = nodes.findIndex(
      (n) =>
        n.nodeName === "P" &&
        n.firstChild &&
        n.firstChild.nodeName === "STRONG" &&
        /^(category|difficulty|points|author|solves)\b/i.test(n.firstChild.textContent)
    );
    const meta = {};
    if (index < 0) return meta;
    const [p] = nodes.splice(index, 1);
    let key = null;
    for (const child of p.childNodes) {
      if (child.nodeName === "STRONG") {
        key = child.textContent.replace(/:\s*$/, "").trim();
        meta[key] = "";
      } else if (child.nodeName === "BR") {
        key = null;
      } else if (key) {
        meta[key] += child.textContent;
      }
    }
    for (const k in meta) meta[k] = meta[k].replace(/^:\s*/, "").trim();
    return meta;
  }

  function buildMeta(meta, suit) {
    const keys = Object.keys(meta);
    if (!keys.length) return null;
    const row = make("div", "wu-meta");
    for (const key of keys) {
      const value = meta[key];
      let html;
      if (/^category$/i.test(key)) {
        html = `<span class="wu-meta-label">Category</span>
          <span class="wu-tag"><span class="wu-tag-suit">${suit}</span>${esc(value)}</span>`;
      } else if (/^difficulty$/i.test(key)) {
        const level = (STAKES.find(([re]) => re.test(value)) || [null, 2])[1];
        html = `<span class="wu-meta-label">Stakes</span>
          <span class="wu-stakes" data-level="${level}" title="Difficulty: ${esc(value)}">
            <span class="wu-pips" aria-hidden="true"><i></i><i></i><i></i><i></i></span>${esc(value)}
          </span>`;
      } else if (/^points?$/i.test(key)) {
        html = `<span class="wu-meta-label">Payout</span>
          <span class="wu-payout"><span class="wu-mini-chip">${esc(value)}</span>pts</span>`;
      } else {
        html = `<span class="wu-meta-label">${esc(key)}</span><span class="wu-tag">${esc(value)}</span>`;
      }
      row.append(make("div", "wu-meta-item", html));
    }
    return row;
  }

  // Flags, code blocks and lists
  function dress(body) {
    body.querySelectorAll("h3").forEach((h3) => {
      if (!/^flag$/i.test(h3.textContent.trim())) return;
      const next = h3.nextElementSibling;
      if (!next) return;
      const code = next.matches("pre") ? next : next.querySelector("code");
      if (!code) return;
      next.replaceWith(scratchCard(code.textContent.trim()));
      h3.remove();
    });

    body.querySelectorAll("pre").forEach((pre) => {
      const code = pre.querySelector("code");
      const lang = ((code && code.className.match(/language-(\S+)/)) || [])[1] || "";
      // a "**Exploit Code:**" line right above names the block
      let label = "";
      const prev = pre.previousElementSibling;
      if (
        prev &&
        prev.nodeName === "P" &&
        prev.children.length === 1 &&
        prev.firstElementChild.nodeName === "STRONG" &&
        prev.textContent.trim() === prev.firstElementChild.textContent.trim()
      ) {
        label = prev.textContent.trim().replace(/:\s*$/, "");
        prev.remove();
      }
      const figure = make(
        "figure",
        "wu-code",
        `<figcaption>
          <span class="wu-code-suits" aria-hidden="true">${SPADE}${HEART}${DIAMOND}${CLUB}</span>
          <span class="wu-code-label"></span>
          <button type="button" class="wu-btn is-small">Copy</button>
        </figcaption>`
      );
      figure.querySelector(".wu-code-label").textContent = [label, lang].filter(Boolean).join(" · ");
      pre.replaceWith(figure);
      figure.append(pre);
      if (code && window.hljs) {
        try {
          hljs.highlightElement(code);
        } catch (error) {
          /* plain text is fine */
        }
      }
      const button = figure.querySelector("button");
      button.addEventListener("click", () => copy((code || pre).textContent, button));
    });

    body.querySelectorAll("ol").forEach((ol) => ol.classList.add("wu-steps"));
    body.querySelectorAll("ul").forEach((ul) => ul.classList.add("wu-suits"));
    // wide tables scroll sideways instead of stretching the page
    body.querySelectorAll("table").forEach((table) => {
      const scroller = make("div", "wu-table");
      table.replaceWith(scroller);
      scroller.append(table);
    });
  }

  function copy(text, button) {
    const label = button.textContent;
    const say = (message) => {
      button.textContent = message;
      setTimeout(() => (button.textContent = label), 1600);
    };
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(
        () => say("Copied!"),
        () => say("Can't copy")
      );
    } else {
      say("Can't copy");
    }
  }

  // SCRATCH CARD: rub the foil off to see the flag
  function scratchCard(flag) {
    const wrap = make(
      "div",
      "wu-ticket-wrap",
      `<div class="wu-ticket">
        <div class="wu-ticket-head">
          <span class="wu-ticket-title">&#9733; Flag &#9733;</span>
          <span class="wu-ticket-hint">Scratch to reveal</span>
        </div>
        <div class="wu-ticket-field">
          <code class="wu-flag"></code>
          <canvas class="wu-foil" aria-hidden="true"></canvas>
          <span class="wu-stamp" aria-hidden="true">Winner</span>
        </div>
        <div class="wu-ticket-actions">
          <button type="button" class="wu-btn is-dark wu-reveal">Reveal</button>
          <button type="button" class="wu-btn wu-copy">Copy flag</button>
        </div>
      </div>`
    );
    const ticket = wrap.querySelector(".wu-ticket");
    const canvas = wrap.querySelector(".wu-foil");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const revealButton = wrap.querySelector(".wu-reveal");
    wrap.querySelector(".wu-flag").textContent = flag;
    let revealed = false;
    let painted = false;

    function paint() {
      const box = canvas.getBoundingClientRect();
      if (!box.width || revealed) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = box.width;
      const h = box.height;
      const foil = ctx.createLinearGradient(0, 0, w, h);
      foil.addColorStop(0, "#8f8f8f");
      foil.addColorStop(0.22, "#e9e9e9");
      foil.addColorStop(0.45, "#a3a3a3");
      foil.addColorStop(0.7, "#f1f1f1");
      foil.addColorStop(1, "#8b8b8b");
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = foil;
      ctx.fillRect(0, 0, w, h);
      // glitter
      for (let i = 0; i < (w * h) / 40; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.55)" : "rgba(0,0,0,.12)";
        ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
      }
      // little suits all over
      ctx.font = `700 13px "Times New Roman", serif`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(0,0,0,.18)";
      for (let y = 10, row = 0; y < h; y += 18, row++) {
        for (let x = (row % 2) * 14 - 6, k = row; x < w; x += 28, k++) {
          ctx.fillText(SUITS[k % 4], x, y);
        }
      }
      ctx.fillStyle = "rgba(0,0,0,.55)";
      ctx.font = `900 ${Math.min(18, h * 0.32)}px "Cinzel", "Times New Roman", serif`;
      ctx.textAlign = "center";
      ctx.fillText("SCRATCH HERE", w / 2, h / 2);
      ctx.textAlign = "start";
      painted = true;
    }

    function rub(from, to) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }

    function cleared() {
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let clear = 0;
      let total = 0;
      for (let i = 3; i < data.length; i += 4 * 24) {
        total++;
        if (data[i] < 128) clear++;
      }
      return total ? clear / total : 0;
    }

    function reveal() {
      if (revealed) return;
      revealed = true;
      ticket.classList.add("is-revealed");
      revealButton.hidden = true;
      burst(wrap);
      setTimeout(() => canvas.remove(), 600);
    }

    let last = null;
    let moves = 0;
    const point = (event) => {
      const box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    canvas.addEventListener("pointerdown", (event) => {
      if (!painted) return;
      last = point(event);
      canvas.setPointerCapture(event.pointerId);
      rub(last, last);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!last) return;
      const next = point(event);
      rub(last, next);
      last = next;
      if (++moves % 8 === 0 && cleared() > 0.6) reveal();
    });
    const stop = () => {
      if (last && cleared() > 0.6) reveal();
      last = null;
    };
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);

    revealButton.addEventListener("click", reveal);
    wrap.querySelector(".wu-copy").addEventListener("click", (event) => {
      reveal();
      copy(flag, event.currentTarget);
    });

    // paint once it's on the page (and the fonts are in), again if it resizes
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    new ResizeObserver(() => fonts.then(paint)).observe(canvas);
    return wrap;
  }

  // Suits and chips fly out of a winning ticket. They fly in a fixed layer
  // over the page, so they can never make it scroll sideways.
  function burst(target) {
    if (reduceMotion) return;
    const symbols = [SPADE, HEART, DIAMOND, CLUB];
    const box = target.getBoundingClientRect();
    const layer = make("div", "wu-burst");
    layer.style.setProperty("--x", `${box.left + box.width / 2}px`);
    layer.style.setProperty("--y", `${box.top + box.height / 2}px`);
    document.body.append(layer);
    setTimeout(() => layer.remove(), 1500);
    for (let i = 0; i < 18; i++) {
      const isChip = i % 3 === 0;
      const bit = make("span", isChip ? "wu-bit is-chip" : "wu-bit");
      if (!isChip) {
        bit.textContent = symbols[i % 4];
        if (isRed(bit.textContent)) bit.classList.add("is-red");
      }
      layer.append(bit);
      const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.4;
      const distance = 80 + Math.random() * 110;
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance * 0.6 - 30;
      bit
        .animate(
          [
            { transform: "translate(-50%, -50%) scale(.3) rotate(0deg)", opacity: 1 },
            { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(1) rotate(${Math.random() * 360 - 180}deg)`, opacity: 1, offset: 0.6 },
            { transform: `translate(calc(-50% + ${x * 1.15}px), calc(-50% + ${y + 60}px)) scale(.9) rotate(${Math.random() * 360}deg)`, opacity: 0 },
          ],
          { duration: 900 + Math.random() * 400, easing: "cubic-bezier(.15, .7, .35, 1)" }
        )
        .finished.then(() => bit.remove());
    }
  }

  // THE PAGE AROUND IT
  const rank = Number(info.rank);
  const teams = Number(info.teams);
  const top = rank && teams ? Math.ceil((rank / teams) * 100) : 0;
  const points = challenges.reduce((sum, c) => sum + c.points, 0);
  const stats = [
    rank && ["Placed", rank, "#", "", teams || rank],
    teams && ["Teams", teams, "", "", 0],
    top && ["Top", top, "", "%", 100],
    challenges.length && ["Solves", challenges.length, "", "", 0],
    points && ["Points", points, "", "", 0],
  ].filter(Boolean);

  page.prepend(
    make("div", "wu-progress", "<span></span>"),
    make(
      "header",
      "wu-top",
      `<a class="wu-back" href="${esc(root)}index.html#ctfs"><span aria-hidden="true">&larr;</span> Back to the table</a>
      <a class="wu-logo" href="${esc(root)}index.html"><img src="${esc(root)}img/Logo-white.png" alt="Mi-Noir home" /></a>
      <span class="wu-top-tag">Writeup</span>`
    ),
    make(
      "section",
      "wu-hero",
      `<div class="wu-hero-chip">
        ${
          info.chip
            ? `<article class="chip" tabindex="0" style="--chip: ${esc(info.color || "#1e1e1e")}">
                <img class="chip-art" src="${esc(info.chip)}" alt="${esc(info.name)} ${esc(info.year)}" />
                <div class="chip-details">
                  <p class="chip-year">${esc(info.year)}</p>
                  <h3 class="chip-name">${esc(info.name)}</h3>
                  ${rank && teams ? `<p class="chip-rank" data-rank="${rank}" data-teams="${teams}"><b>#${rank}</b> out of ${teams} teams</p>` : ""}
                </div>
              </article>`
            : ""
        }
      </div>
      <div class="wu-hero-text">
        <p class="wu-eyebrow">Mi-Noir writeups &middot; ${esc(info.year)}</p>
        <h1 class="wu-title">${esc(info.name || document.title)}</h1>
        <div class="wu-board">
          ${stats
            .map(
              ([label, value, prefix, suffix, from]) =>
                `<div class="wu-stat"><span>${label}</span><b data-to="${value}" data-from="${from}" data-prefix="${prefix}" data-suffix="${suffix}">${prefix}${value}${suffix}</b></div>`
            )
            .join("")}
        </div>
      </div>`
    )
  );

  page.append(main);

  // Your hand: one card per challenge, fanned out
  if (challenges.length) {
    const hand = make(
      "nav",
      "wu-hand",
      `<p class="wu-hand-label">Your hand</p><div class="wu-fan"></div>`
    );
    hand.setAttribute("aria-label", "Challenges");
    const fan = hand.querySelector(".wu-fan");
    const n = challenges.length;
    const spread = Math.min(9, 40 / Math.max(1, n - 1));
    fan.style.setProperty("--n", n);
    challenges.forEach((c, i) => {
      const offset = i - (n - 1) / 2;
      const card = make(
        "a",
        `wu-mini ${isRed(c.suit) ? "is-red" : "is-black"}`,
        `<span class="wu-mini-corner" aria-hidden="true"><b>${c.rank}</b>${c.suit}</span>
        <span class="wu-mini-suit" aria-hidden="true">${c.suit}</span>
        <span class="wu-mini-name">${esc(c.name)}</span>
        ${c.points ? `<span class="wu-mini-pts">${c.points} pts</span>` : ""}
        <span class="wu-mini-corner is-flip" aria-hidden="true"><b>${c.rank}</b>${c.suit}</span>`
      );
      card.href = `#${c.id}`;
      card.style.setProperty("--rot", `${(offset * spread).toFixed(2)}deg`);
      card.style.setProperty("--drop", `${(offset * offset * 0.35).toFixed(2)}rem`);
      fan.append(card);
    });
    main.before(hand);
  }

  const footer = make(
    "footer",
    "wu-foot",
    `<p class="wu-foot-suits" aria-hidden="true">${SPADE} ${HEART} ${DIAMOND} ${CLUB}</p>
    <a class="wu-btn" href="${esc(root)}index.html#ctfs"><span aria-hidden="true">&larr;</span> Back to the table</a>
    <p class="wu-foot-small">&copy; ${new Date().getFullYear()} Mi-Noir. The house always wins.</p>`
  );
  if (signature) footer.prepend(Object.assign(signature, { className: "wu-signature" }));
  page.append(footer);

  // MOTION
  const chip = page.querySelector(".wu-hero .chip");
  if (chip && window.MiNoirChip) {
    MiNoirChip.build(chip);
    if (!reduceMotion) {
      chip.classList.add("is-waiting");
      setTimeout(() => MiNoirChip.toss(chip), 150);
    }
  }

  page.querySelectorAll(".wu-stat b").forEach((el) => {
    const to = Number(el.dataset.to);
    const from = Number(el.dataset.from);
    const { prefix, suffix } = el.dataset;
    if (reduceMotion || from === to) return;
    const start = performance.now() + 500;
    const duration = 1500;
    el.textContent = `${prefix}${from}${suffix}`;
    requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${prefix}${Math.round(from + (to - from) * eased)}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
    });
  });

  if (!reduceMotion) {
    // the hand gets dealt from above
    page.querySelectorAll(".wu-mini").forEach((card, i) => {
      card.animate(
        [
          { transform: `translate(0, -70vh) rotate(${i % 2 ? 25 : -25}deg)`, opacity: 0 },
          { opacity: 1, offset: 0.2 },
        ],
        { duration: 750, delay: 700 + i * 120, easing: "cubic-bezier(.2, .8, .25, 1)", fill: "backwards" }
      );
    });

    // panels slide up as you scroll to them
    page.classList.add("wu-animate");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.08 }
    );
    page.querySelectorAll(".wu-panel").forEach((panel) => observer.observe(panel));
  }

  // reading progress, as a thin neon line at the top
  const bar = page.querySelector(".wu-progress span");
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // a #link to a challenge works once the page is built
  if (location.hash) {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView();
  }
})();
