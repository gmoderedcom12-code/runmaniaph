/**
 * Run Mania Philippines — Interactive Site Behaviors
 *
 * To wire the Sponsor & LGU Inquiry form to a live webhook or email API endpoint,
 * set INQUIRY_WEBHOOK_URL below (e.g., Formspree, Make, Zapier, or custom API).
 * When left empty, the form validates client-side and renders the confirmation
 * brief locally with a generated reference ID.
 */
const INQUIRY_WEBHOOK_URL = "";

document.addEventListener("DOMContentLoaded", () => {
  initFooterYear();
  initHeaderScroll();
  initMobileNav();
  const lightboxController = initLightbox();
  initEventAlbums(lightboxController);
  initUpcomingPosters(lightboxController);
  initLiveUpcomingEvents();
  initCapabilitiesSwipeDots();
  initInquiryForm();
});

function initFooterYear() {
  const yearEl = document.getElementById("current-year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
}

function initHeaderScroll() {
  const header = document.getElementById("site-header");
  if (!header) return;
  const onScroll = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* --------------------------------------------------------------------------
   Mobile Navigation Drawer
   -------------------------------------------------------------------------- */
function initMobileNav() {
  const toggleBtn = document.querySelector(".nav-toggle");
  const mobileNav = document.getElementById("mobile-nav");
  if (!toggleBtn || !mobileNav) return;

  const setOpen = (isOpen) => {
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    mobileNav.hidden = !isOpen;
  };

  toggleBtn.addEventListener("click", () => {
    const currentlyOpen = toggleBtn.getAttribute("aria-expanded") === "true";
    setOpen(!currentlyOpen);
  });

  mobileNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("click", (event) => {
    if (mobileNav.hidden) return;
    if (!mobileNav.contains(event.target) && !toggleBtn.contains(event.target)) {
      setOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !mobileNav.hidden) {
      setOpen(false);
      toggleBtn.focus();
    }
  });
}

/* --------------------------------------------------------------------------
   Event Albums (18 folders rendered from window.EVENT_ALBUMS with card carousel)
   -------------------------------------------------------------------------- */
function initEventAlbums(lightboxController) {
  const grid = document.getElementById("events-grid");
  const tabs = Array.from(document.querySelectorAll(".filter-tab"));
  const statusEl = document.getElementById("filter-status");
  const toggleBtn = document.getElementById("events-toggle-btn");
  const albums = Array.isArray(window.EVENT_ALBUMS) ? window.EVENT_ALBUMS : [];

  if (!grid || !albums.length) return;

  const INITIAL_VISIBLE = 6;
  let activeFilter = "all";
  let isExpanded = false;

  const pinSvg = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true"><path d="M8 14s5-4.4 5-8a5 5 0 1 0-10 0c0 3.6 5 8 5 8Z" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="6" r="1.7" fill="currentColor"/></svg>`;

  grid.innerHTML = "";
  const cards = [];

  albums.forEach((album) => {
    if (!album.photos || !album.photos.length) return;

    const total = album.photos.length;

    const article = document.createElement("article");
    article.className = "event-card";
    article.dataset.categories = (album.categories || []).join(" ");

    const mediaWrap = document.createElement("div");
    mediaWrap.className = album.portraitCover ? "event-media-wrap is-portrait" : "event-media-wrap";

    const mediaBtn = document.createElement("button");
    mediaBtn.type = "button";
    mediaBtn.className = "event-media-btn";
    mediaBtn.setAttribute("aria-label", `Open photo album: ${album.title} (${total} photos)`);

    const img = document.createElement("img");
    img.src = album.photos[0].src;
    img.width = album.photos[0].w || 1280;
    img.height = album.photos[0].h || 853;
    img.alt = `${album.title} — ${total} photos`;
    img.loading = "lazy";
    img.decoding = "async";

    const scrim = document.createElement("div");
    scrim.className = "photo-card-scrim";
    scrim.setAttribute("aria-hidden", "true");

    const overlay = document.createElement("div");
    overlay.className = "photo-card-overlay";

    const countPill = document.createElement("span");
    countPill.className = "count-pill";
    countPill.textContent = total === 1 ? "1 photo" : `${total} photos`;

    overlay.appendChild(countPill);
    mediaBtn.append(img, scrim, overlay);
    mediaWrap.appendChild(mediaBtn);

    mediaBtn.addEventListener("click", () => {
      if (lightboxController) {
        lightboxController.open(album, 0, mediaBtn);
      }
    });

    const body = document.createElement("div");
    body.className = "event-body";

    const title = document.createElement("h3");
    title.className = "event-title";
    title.textContent = album.title;

    const location = document.createElement("p");
    location.className = "event-location";
    location.innerHTML = pinSvg;
    location.append(document.createTextNode(album.location));

    const desc = document.createElement("p");
    desc.className = "event-desc";
    desc.textContent = album.description;

    const tags = document.createElement("div");
    tags.className = "event-tags";
    (album.tags || []).forEach((tagText) => {
      const tag = document.createElement("span");
      tag.className = "tag-pill";
      tag.textContent = tagText;
      tags.appendChild(tag);
    });

    body.append(title, location, desc, tags);
    article.append(mediaWrap, body);
    grid.appendChild(article);
    cards.push(article);
  });

  // Update dynamic counts on filter tabs
  tabs.forEach((tab) => {
    const filter = tab.dataset.filter;
    const countSpan = tab.querySelector(".tab-count");
    if (!countSpan) return;
    const count =
      filter === "all"
        ? cards.length
        : cards.filter((card) => (card.dataset.categories || "").split(/\s+/).includes(filter)).length;
    countSpan.textContent = String(count);
  });

  const applyFilter = (filter) => {
    activeFilter = filter;
    const matching = [];

    tabs.forEach((tab) => {
      const isActive = tab.dataset.filter === filter;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    });

    cards.forEach((card) => {
      const categories = (card.dataset.categories || "").split(/\s+/);
      const matches = filter === "all" || categories.includes(filter);
      if (matches) {
        matching.push(card);
      } else {
        card.hidden = true;
      }
    });

    const showLimit = isExpanded ? matching.length : Math.min(INITIAL_VISIBLE, matching.length);
    matching.forEach((card, idx) => {
      card.hidden = idx >= showLimit;
    });

    if (statusEl) {
      statusEl.textContent = `Showing ${showLimit} of ${matching.length} event albums`;
    }

    if (toggleBtn) {
      if (matching.length <= INITIAL_VISIBLE) {
        toggleBtn.hidden = true;
      } else {
        toggleBtn.hidden = false;
        toggleBtn.setAttribute("aria-expanded", String(isExpanded));
        toggleBtn.textContent = isExpanded
          ? "Show fewer albums"
          : `View all ${matching.length} event albums`;
      }
    }
  };

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      isExpanded = !isExpanded;
      applyFilter(activeFilter);
    });
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      isExpanded = false;
      applyFilter(tab.dataset.filter || "all");
    });
  });

  applyFilter("all");
}

/* --------------------------------------------------------------------------
   Upcoming Race Poster Lightbox Triggers (Delegated for Live + Fallback)
   -------------------------------------------------------------------------- */
function initUpcomingPosters(lightboxController) {
  if (!lightboxController) return;
  const section = document.getElementById("upcoming");
  if (!section) return;

  section.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-poster-trigger]");
    if (!btn || !section.contains(btn)) return;
    const src = btn.dataset.posterSrc;
    const title = btn.dataset.posterTitle || "Upcoming Race Poster";
    const meta = btn.dataset.posterMeta || "";
    if (!src) return;
    lightboxController.open(
      {
        title,
        location: meta,
        year: "",
        photos: [{ src }],
      },
      0,
      btn
    );
  });
}

/* --------------------------------------------------------------------------
   Live QuickBib Upcoming Events Sync (with Static HTML Fallback)
   -------------------------------------------------------------------------- */
function isSafeExternalUrl(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function buildSeasonBadgeText(events) {
  const years = Array.from(
    new Set(
      events
        .map((ev) => Number(ev.year))
        .filter((yr) => Number.isFinite(yr) && yr >= 2020 && yr <= 2100)
    )
  ).sort((a, b) => a - b);

  if (years.length === 1) return `${years[0]} Season`;
  if (years.length > 1) return `${years[0]}\u2013${years[years.length - 1]} Season`;
  return "Live on QuickBib";
}

function buildUpcomingCard(ev) {
  const posterUrl = isSafeExternalUrl(ev.posterUrl) ? ev.posterUrl : "";
  if (!posterUrl) return null;

  const regUrl = isSafeExternalUrl(ev.registrationUrl) ? ev.registrationUrl : "https://quickbib.fit";
  const titleText = String(ev.title || "Upcoming Race");
  const dateLabel = String(ev.dateLabel || "Upcoming");
  const locationText = String(ev.location || "Philippines");
  const metaText = `${dateLabel} \u00b7 ${locationText}`;

  const article = document.createElement("article");
  article.className = "upcoming-card";

  // Poster trigger button
  const posterBtn = document.createElement("button");
  posterBtn.type = "button";
  posterBtn.className = "upcoming-poster-btn";
  posterBtn.setAttribute("data-poster-trigger", "");
  posterBtn.dataset.posterSrc = posterUrl;
  posterBtn.dataset.posterTitle = titleText;
  posterBtn.dataset.posterMeta = metaText;
  posterBtn.setAttribute("aria-label", `View full poster for ${titleText}`);

  const img = document.createElement("img");
  img.src = posterUrl;
  img.alt = `Official poster for ${titleText}${dateLabel !== "Upcoming" ? ` on ${dateLabel}` : ""}`;
  img.loading = "lazy";
  img.decoding = "async";

  const datePill = document.createElement("span");
  datePill.className = "upcoming-date-pill";
  datePill.textContent = dateLabel;

  posterBtn.append(img, datePill);

  // Body
  const body = document.createElement("div");
  body.className = "upcoming-body";

  const titleEl = document.createElement("h3");
  titleEl.className = "upcoming-title";
  titleEl.textContent = titleText;

  const locEl = document.createElement("p");
  locEl.className = "event-location";
  locEl.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true"><path d="M8 14s5-4.4 5-8a5 5 0 1 0-10 0c0 3.6 5 8 5 8Z" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="6" r="1.7" fill="currentColor"/></svg>`;
  locEl.append(document.createTextNode(locationText));

  const tagsEl = document.createElement("div");
  tagsEl.className = "event-tags";
  const cats = Array.isArray(ev.categories) ? ev.categories : [];
  cats.forEach((catText) => {
    const tag = document.createElement("span");
    tag.className = "tag-pill";
    tag.textContent = String(catText);
    tagsEl.appendChild(tag);
  });

  const actions = document.createElement("div");
  actions.className = "upcoming-actions";

  const regLink = document.createElement("a");
  regLink.className = "btn btn-accent";
  regLink.href = regUrl;
  regLink.target = "_blank";
  regLink.rel = "noopener noreferrer";
  regLink.textContent = "Register on QuickBib";
  regLink.insertAdjacentHTML(
    "beforeend",
    ` <svg class="icon-inline" viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M4.5 11.5L11.5 4.5M11.5 4.5H6M11.5 4.5V10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>`
  );

  const viewBtn = document.createElement("button");
  viewBtn.type = "button";
  viewBtn.className = "btn btn-outline";
  viewBtn.setAttribute("data-poster-trigger", "");
  viewBtn.dataset.posterSrc = posterUrl;
  viewBtn.dataset.posterTitle = titleText;
  viewBtn.dataset.posterMeta = metaText;
  viewBtn.textContent = "View Poster";

  actions.append(regLink, viewBtn);
  body.append(titleEl, locEl);
  if (tagsEl.childElementCount > 0) body.appendChild(tagsEl);
  body.appendChild(actions);

  article.append(posterBtn, body);
  return article;
}

async function initLiveUpcomingEvents() {
  if (window.location.protocol === "file:") return;
  const grid = document.getElementById("upcoming-grid");
  const badge = document.getElementById("upcoming-season-badge");
  if (!grid) return;

  try {
    const res = await fetch("/api/upcoming-events", {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return;

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) return;

    const data = await res.json();
    if (!data || data.source !== "quickbib" || !Array.isArray(data.events) || data.events.length === 0) {
      return;
    }

    const fragment = document.createDocumentFragment();
    let count = 0;
    data.events.forEach((ev) => {
      const card = buildUpcomingCard(ev);
      if (card) {
        fragment.appendChild(card);
        count += 1;
      }
    });

    if (count === 0) return;

    grid.innerHTML = "";
    grid.appendChild(fragment);

    if (badge) {
      badge.textContent = buildSeasonBadgeText(data.events);
    }
  } catch {
    // Keep static HTML fallback cards intact silently
  }
}

/* --------------------------------------------------------------------------
   Mobile Capabilities Carousel Pagination Dots
   -------------------------------------------------------------------------- */
function initCapabilitiesSwipeDots() {
  const track = document.querySelector(".capabilities-grid");
  const dots = Array.from(document.querySelectorAll(".swipe-dot"));
  if (!track || !dots.length) return;
  const cards = Array.from(track.querySelectorAll(".capability-card"));
  if (!cards.length) return;

  const setActive = (activeIdx) => {
    dots.forEach((dot, idx) => {
      const isCurrent = idx === activeIdx;
      dot.classList.toggle("is-active", isCurrent);
      dot.setAttribute("aria-selected", String(isCurrent));
    });
  };

  track.addEventListener(
    "scroll",
    () => {
      if (track.scrollWidth <= track.clientWidth) return;
      let closestIdx = 0;
      let closestDist = Infinity;
      const trackLeft = track.getBoundingClientRect().left;
      cards.forEach((card, idx) => {
        const dist = Math.abs(card.getBoundingClientRect().left - trackLeft - 16);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      });
      setActive(closestIdx);
    },
    { passive: true }
  );

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const idx = Number(dot.dataset.capIndex || 0);
      const card = cards[idx];
      if (!card) return;
      card.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
      setActive(idx);
    });
  });
}

/* --------------------------------------------------------------------------
   Full-Album Lightbox Viewer (Prev/Next, Thumbnails, Keyboard & Swipe)
   -------------------------------------------------------------------------- */
function initLightbox() {
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxMeta = document.getElementById("lightbox-meta");
  const lightboxCounter = document.getElementById("lightbox-counter");
  const lightboxThumbs = document.getElementById("lightbox-thumbs");
  const prevBtn = document.getElementById("lightbox-prev");
  const nextBtn = document.getElementById("lightbox-next");
  const closeBtn = document.getElementById("lightbox-close");

  if (!lightbox || !lightboxImg || !lightboxTitle || !lightboxMeta || !closeBtn) {
    return null;
  }

  let activeAlbum = null;
  let activeIndex = 0;
  let lastTrigger = null;
  let onIndexSync = null;
  let touchStartX = null;

  const renderSlide = (newIndex) => {
    if (!activeAlbum || !activeAlbum.photos.length) return;
    const total = activeAlbum.photos.length;
    activeIndex = (newIndex + total) % total;
    const photo = activeAlbum.photos[activeIndex];

    lightboxImg.src = photo.src;
    lightboxImg.alt = `${activeAlbum.title} — photo ${activeIndex + 1} of ${total}`;

    if (lightboxCounter) {
      lightboxCounter.textContent = `${activeIndex + 1} / ${total}`;
    }

    if (lightboxThumbs) {
      Array.from(lightboxThumbs.children).forEach((thumb, idx) => {
        const isCurrent = idx === activeIndex;
        thumb.classList.toggle("is-active", isCurrent);
        thumb.setAttribute("aria-current", isCurrent ? "true" : "false");
        if (isCurrent) {
          thumb.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        }
      });
    }

    if (typeof onIndexSync === "function") {
      onIndexSync(activeIndex);
    }

    // Preload next & previous images
    if (total > 1) {
      const nextPre = new Image();
      nextPre.src = activeAlbum.photos[(activeIndex + 1) % total].src;
      const prevPre = new Image();
      prevPre.src = activeAlbum.photos[(activeIndex - 1 + total) % total].src;
    }
  };

  const buildThumbs = (album) => {
    if (!lightboxThumbs) return;
    lightboxThumbs.innerHTML = "";
    if (album.photos.length <= 1) {
      lightboxThumbs.hidden = true;
      return;
    }
    lightboxThumbs.hidden = false;
    album.photos.forEach((photo, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lightbox-thumb";
      btn.setAttribute("aria-label", `View photo ${idx + 1} of ${album.photos.length}`);
      const img = document.createElement("img");
      img.src = photo.src;
      img.alt = "";
      img.loading = "lazy";
      btn.appendChild(img);
      btn.addEventListener("click", () => renderSlide(idx));
      lightboxThumbs.appendChild(btn);
    });
  };

  const open = (album, startIndex, trigger, syncCallback) => {
    activeAlbum = album;
    lastTrigger = trigger || null;
    onIndexSync = syncCallback || null;

    lightboxTitle.textContent = album.title;
    lightboxMeta.textContent = album.year ? `${album.location} · ${album.year}` : album.location;

    const multi = album.photos.length > 1;
    if (prevBtn) prevBtn.hidden = !multi;
    if (nextBtn) nextBtn.hidden = !multi;

    buildThumbs(album);
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    renderSlide(startIndex || 0);
    closeBtn.focus();
  };

  const close = () => {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    lightboxImg.src = "";
    document.body.style.overflow = "";
    activeAlbum = null;
    onIndexSync = null;
    if (lastTrigger) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  };

  if (prevBtn) {
    prevBtn.addEventListener("click", () => renderSlide(activeIndex - 1));
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => renderSlide(activeIndex + 1));
  }
  lightboxImg.addEventListener("click", () => {
    if (activeAlbum && activeAlbum.photos.length > 1) {
      renderSlide(activeIndex + 1);
    }
  });

  // Mobile swipe support
  lightboxImg.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length === 1) {
        touchStartX = event.touches[0].clientX;
      }
    },
    { passive: true }
  );
  lightboxImg.addEventListener(
    "touchend",
    (event) => {
      if (touchStartX === null || !activeAlbum || activeAlbum.photos.length <= 1) return;
      const dx = event.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) > 45) {
        renderSlide(dx < 0 ? activeIndex + 1 : activeIndex - 1);
      }
    },
    { passive: true }
  );

  closeBtn.addEventListener("click", close);
  lightbox.querySelectorAll("[data-close-lightbox]").forEach((el) => {
    el.addEventListener("click", close);
  });

  document.addEventListener("keydown", (event) => {
    if (lightbox.hidden) return;
    if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowRight" && activeAlbum && activeAlbum.photos.length > 1) {
      renderSlide(activeIndex + 1);
    } else if (event.key === "ArrowLeft" && activeAlbum && activeAlbum.photos.length > 1) {
      renderSlide(activeIndex - 1);
    }
  });

  return { open, close };
}

/* --------------------------------------------------------------------------
   Custom Accessible Dropdown (Width-Constrained Select)
   -------------------------------------------------------------------------- */
function initCustomSelect(container, onChange) {
  if (!container) return null;
  const hiddenInput = container.querySelector('input[type="hidden"]');
  const trigger = container.querySelector(".select-trigger");
  const valueEl = container.querySelector(".select-value");
  const menu = container.querySelector(".select-menu");
  const options = Array.from(container.querySelectorAll(".select-option"));
  if (!hiddenInput || !trigger || !valueEl || !menu || !options.length) return null;

  const placeholderText = valueEl.textContent;
  let activeIndex = -1;

  const setOpen = (isOpen) => {
    trigger.setAttribute("aria-expanded", String(isOpen));
    menu.hidden = !isOpen;
    if (isOpen) {
      const selectedIdx = options.findIndex((o) => o.getAttribute("aria-selected") === "true");
      focusOption(selectedIdx >= 0 ? selectedIdx : 0);
    } else {
      options.forEach((o) => o.classList.remove("is-focused"));
      activeIndex = -1;
    }
  };

  const focusOption = (idx) => {
    activeIndex = (idx + options.length) % options.length;
    options.forEach((o, i) => o.classList.toggle("is-focused", i === activeIndex));
    options[activeIndex].focus();
  };

  const selectOption = (option) => {
    const val = option.dataset.value || "";
    hiddenInput.value = val;
    valueEl.textContent = option.textContent.trim();
    valueEl.classList.remove("is-placeholder");
    options.forEach((o) => o.setAttribute("aria-selected", String(o === option)));
    setOpen(false);
    trigger.focus();
    if (typeof onChange === "function") onChange(val);
  };

  trigger.addEventListener("click", () => {
    const isOpen = trigger.getAttribute("aria-expanded") === "true";
    setOpen(!isOpen);
  });

  trigger.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen(true);
    }
  });

  options.forEach((option, idx) => {
    option.addEventListener("click", () => selectOption(option));
    option.addEventListener("mouseenter", () => {
      activeIndex = idx;
      options.forEach((o, i) => o.classList.toggle("is-focused", i === idx));
    });
    option.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        focusOption(idx + 1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        focusOption(idx - 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        focusOption(0);
      } else if (event.key === "End") {
        event.preventDefault();
        focusOption(options.length - 1);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectOption(option);
      } else if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        trigger.focus();
      } else if (event.key === "Tab") {
        setOpen(false);
      }
    });
  });

  document.addEventListener("click", (event) => {
    if (!menu.hidden && !container.contains(event.target)) {
      setOpen(false);
    }
  });

  return {
    reset() {
      hiddenInput.value = "";
      valueEl.textContent = placeholderText;
      valueEl.classList.add("is-placeholder");
      options.forEach((o) => o.setAttribute("aria-selected", "false"));
      setOpen(false);
    },
  };
}

/* --------------------------------------------------------------------------
   Sponsor & LGU Inquiry Form (Validation + Confirmation + Webhook Hook)
   -------------------------------------------------------------------------- */
function initInquiryForm() {
  const form = document.getElementById("inquiry-form");
  const confirmation = document.getElementById("inquiry-confirmation");
  const confirmRef = document.getElementById("confirm-ref");
  const confirmNote = document.getElementById("confirm-note");
  const confirmSummary = document.getElementById("confirm-summary");
  const copyBtn = document.getElementById("copy-summary-btn");
  const resetBtn = document.getElementById("reset-form-btn");
  const copyFeedback = document.getElementById("copy-feedback");
  const submitBtn = document.getElementById("submit-btn");

  if (!form || !confirmation || !confirmSummary) return;

  const fields = {
    name: { input: document.getElementById("inq-name"), error: document.getElementById("err-name") },
    org: { input: document.getElementById("inq-org"), error: document.getElementById("err-org") },
    email: { input: document.getElementById("inq-email"), error: document.getElementById("err-email") },
    eventType: {
      input: document.getElementById("inq-event-type"),
      focusTarget: document.getElementById("inq-event-type-trigger"),
      error: document.getElementById("err-event-type"),
    },
    targetDate: { input: document.getElementById("inq-target-date"), error: document.getElementById("err-target-date") },
    pax: { input: document.getElementById("inq-pax"), error: document.getElementById("err-pax") },
    notes: { input: document.getElementById("inq-notes"), error: null },
  };
  const deliverablesError = document.getElementById("err-deliverables");
  const deliverableBoxes = Array.from(form.querySelectorAll('input[name="deliverables"]'));

  let lastSummaryText = "";

  const setFieldError = (fieldObj, message) => {
    if (!fieldObj || !fieldObj.error) return;
    const target = fieldObj.focusTarget || fieldObj.input;
    if (!target) return;
    fieldObj.error.textContent = message;
    if (message) {
      target.setAttribute("aria-invalid", "true");
      target.setAttribute("aria-describedby", fieldObj.error.id);
    } else {
      target.removeAttribute("aria-invalid");
      target.removeAttribute("aria-describedby");
    }
  };

  const clearDeliverablesError = () => {
    if (deliverablesError) deliverablesError.textContent = "";
  };

  const eventTypeSelect = initCustomSelect(form.querySelector("[data-custom-select]"), () => {
    setFieldError(fields.eventType, "");
  });

  Object.values(fields).forEach((fieldObj) => {
    if (!fieldObj.input || !fieldObj.error || fieldObj.focusTarget) return;
    const eventName = fieldObj.input.tagName === "SELECT" ? "change" : "input";
    fieldObj.input.addEventListener(eventName, () => setFieldError(fieldObj, ""));
  });

  deliverableBoxes.forEach((box) => {
    box.addEventListener("change", () => {
      if (deliverableBoxes.some((cb) => cb.checked)) {
        clearDeliverablesError();
      }
    });
  });

  const validate = () => {
    let firstInvalid = null;

    const markInvalid = (fieldObj, msg) => {
      setFieldError(fieldObj, msg);
      const focusEl = fieldObj.focusTarget || fieldObj.input;
      if (!firstInvalid && focusEl) firstInvalid = focusEl;
    };

    const nameVal = fields.name.input.value.trim();
    const orgVal = fields.org.input.value.trim();
    const emailVal = fields.email.input.value.trim();
    const eventTypeVal = fields.eventType.input.value;
    const targetDateVal = fields.targetDate.input.value.trim();
    const paxRaw = fields.pax.input.value.trim();
    const paxNum = Number(paxRaw);
    const checkedDeliverables = deliverableBoxes.filter((cb) => cb.checked).map((cb) => cb.value);

    if (!nameVal) markInvalid(fields.name, "Please enter your name.");
    else setFieldError(fields.name, "");

    if (!orgVal) markInvalid(fields.org, "Please enter your organization, LGU, or brand.");
    else setFieldError(fields.org, "");

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailVal) markInvalid(fields.email, "Please enter a valid email address.");
    else if (!emailRegex.test(emailVal)) markInvalid(fields.email, "Email format looks incomplete (e.g. name@organization.ph).");
    else setFieldError(fields.email, "");

    if (!eventTypeVal) markInvalid(fields.eventType, "Please select a partnership type.");
    else setFieldError(fields.eventType, "");

    if (!targetDateVal) markInvalid(fields.targetDate, "Please choose a target month and year.");
    else setFieldError(fields.targetDate, "");

    if (!paxRaw || Number.isNaN(paxNum) || paxNum < 50) markInvalid(fields.pax, "Please enter an estimated participant count (minimum 50).");
    else setFieldError(fields.pax, "");

    if (checkedDeliverables.length === 0) {
      if (deliverablesError) deliverablesError.textContent = "Select at least one deliverable needed.";
      if (!firstInvalid && deliverableBoxes[0]) firstInvalid = deliverableBoxes[0];
    } else {
      clearDeliverablesError();
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return null;
    }

    return {
      name: nameVal,
      organization: orgVal,
      email: emailVal,
      eventType: eventTypeVal,
      targetMonthYear: targetDateVal,
      estimatedPax: paxNum,
      deliverables: checkedDeliverables,
      projectNotes: fields.notes.input.value.trim(),
    };
  };

  const formatMonthYear = (ym) => {
    const [year, month] = ym.split("-");
    const parsed = new Date(Number(year), Number(month) - 1, 1);
    if (Number.isNaN(parsed.getTime())) return ym;
    return parsed.toLocaleDateString("en-PH", { month: "long", year: "numeric" });
  };

  const generateRefCode = () => {
    const year = new Date().getFullYear();
    const digits = String(Math.floor(1000 + Math.random() * 9000));
    return `RMP-${year}-${digits}`;
  };

  const renderSummary = (payload, refCode) => {
    confirmRef.textContent = refCode;
    confirmSummary.innerHTML = "";

    const rows = [
      ["Reference", refCode],
      ["Name", payload.name],
      ["Brand / Company / LGU", payload.organization],
      ["Email", payload.email],
      ["Partnership Type", payload.eventType],
      ["Target Month/Year", formatMonthYear(payload.targetMonthYear)],
      ["Target Reach / Pax", `${payload.estimatedPax.toLocaleString("en-PH")} runners`],
      ["Interest / Deliverables", payload.deliverables.join(", ")],
    ];
    if (payload.projectNotes) rows.push(["Project Notes", payload.projectNotes]);

    rows.forEach(([label, value]) => {
      const rowEl = document.createElement("div");
      rowEl.className = "confirm-summary-row";
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
      rowEl.append(dt, dd);
      confirmSummary.appendChild(rowEl);
    });

    lastSummaryText = [
      "Run Mania Philippines — Sponsorship & Partnership Inquiry",
      ...rows.map(([label, value]) => `${label}: ${value}`),
    ].join("\n");
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = validate();
    if (!payload) return;

    const refCode = generateRefCode();
    const body = { ...payload, referenceId: refCode, submittedAt: new Date().toISOString() };

    const deliverablesSummaryInput = document.getElementById("inq-deliverables-summary");
    if (deliverablesSummaryInput) {
      deliverablesSummaryInput.value = payload.deliverables.join(", ");
    }
    const refInput = document.getElementById("inq-reference-id");
    if (refInput) {
      refInput.value = refCode;
    }

    const isLocalHost =
      window.location.protocol === "file:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";

    const originalLabel = submitBtn.textContent;
    if (INQUIRY_WEBHOOK_URL) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending inquiry...";
      try {
        const res = await fetch(INQUIRY_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        confirmNote.textContent =
          "Your partnership brief has been submitted to Run Mania Philippines. We typically respond within 24–48 business hours.";
      } catch (_err) {
        confirmNote.textContent =
          "We could not reach the configured endpoint right now. Please copy the summary below and message us on Facebook.";
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    } else if (!isLocalHost) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending inquiry...";
      try {
        const formData = new FormData(form);
        formData.set("form-name", "partnership-inquiry");
        const res = await fetch("/", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams(formData).toString(),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        confirmNote.textContent =
          "Your partnership brief has been submitted to Run Mania Philippines. We typically respond within 24–48 business hours.";
      } catch (_err) {
        confirmNote.textContent =
          "We could not submit right now. Please copy the summary below and message us on Facebook.";
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    }

    renderSummary(payload, refCode);
    copyFeedback.textContent = "";
    form.hidden = true;
    confirmation.hidden = false;
    confirmation.focus();
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      if (!lastSummaryText) return;
      try {
        await navigator.clipboard.writeText(lastSummaryText);
        copyFeedback.textContent = "Summary copied to clipboard.";
      } catch (_err) {
        copyFeedback.textContent = "Clipboard access unavailable—select the text above to copy.";
      }
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      form.reset();
      if (eventTypeSelect) eventTypeSelect.reset();
      Object.values(fields).forEach((fieldObj) => setFieldError(fieldObj, ""));
      clearDeliverablesError();
      copyFeedback.textContent = "";
      confirmation.hidden = true;
      form.hidden = false;
      fields.name.input.focus();
    });
  }
}
