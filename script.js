const mainImg = document.querySelector(".main-img");

const observerMainImg = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("main-img-show", entry.isIntersecting);
    });
  },
  {
    threshold: 0.5,
  }
);

observerMainImg.observe(mainImg);

const memberTitle = document.querySelector(".member-title");

const observerMemberTitle = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("member-title-show", entry.isIntersecting);
    });
  },
  {
    threshold: 0.5,
  }
);

observerMemberTitle.observe(memberTitle);

const ctfTitle = document.querySelector(".ctfs-title");

const observerCtfTitle = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("ctfs-title-show", entry.isIntersecting);
    });
  },
  {
    threshold: 0.5,
  }
);

observerCtfTitle.observe(ctfTitle);

// TOUCH SCREENS
// Phones and tablets have no hover, so tapping does what hovering does on desktop.
const hasHover = window.matchMedia("(hover: hover)");

// Tap a card / coin to flip it, tap it again (or another one) to flip it back
const flippables = document.querySelectorAll(".member-container, .ctfs-list");

flippables.forEach((card) => {
  card.addEventListener("click", (event) => {
    if (hasHover.matches || event.target.closest("a")) return;

    flippables.forEach((other) => {
      if (other !== card) other.classList.remove("is-flipped");
    });
    card.classList.toggle("is-flipped");
  });
});

// First tap on CTFS opens the dropdown, second tap goes to the section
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
