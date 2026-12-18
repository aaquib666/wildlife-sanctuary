/* Shared site scripts. Features hook onto data-* attributes. */
(() => {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const root = document.documentElement;
  root.classList.remove("no-js");
  root.classList.add("js");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // localStorage can throw (private mode, quota)
  const store = {
    get(key, fallback) {
      try {
        const v = JSON.parse(localStorage.getItem(key));
        return v ?? fallback;
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
    },
  };
  window.WSL = { store, EMAIL_RE };

  // Toast
  let toastRegion;
  function toast(message, ms = 4200) {
    if (!toastRegion) {
      toastRegion = document.createElement("div");
      toastRegion.className = "toast-region";
      toastRegion.setAttribute("role", "status");
      toastRegion.setAttribute("aria-live", "polite");
      document.body.append(toastRegion);
    }
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = message;
    toastRegion.append(t);
    setTimeout(() => {
      t.classList.add("is-leaving");
      t.addEventListener("animationend", () => t.remove(), { once: true });
    }, ms);
  }
  window.WSL.toast = toast;

  // Flash message from the previous page
  try {
    const msg = sessionStorage.getItem("wsl-flash");
    if (msg) { sessionStorage.removeItem("wsl-flash"); setTimeout(() => toast(msg), 700); }
  } catch {}

  // Signed-in state
  let session = null;
  try { session = JSON.parse(sessionStorage.getItem("wsl-session")); } catch {}
  if (session) {
    $$('a[href="signup.html"]').forEach((a) => {
      if (session.role === "admin") {
        a.textContent = "Dashboard";
        a.href = "newsletter_subscriptions.html";
      } else {
        a.textContent = "Sign out";
        a.addEventListener("click", (e) => {
          e.preventDefault();
          sessionStorage.removeItem("wsl-session");
          toast("You have been signed out.");
          $$('a[href="signup.html"]').forEach((l) => { l.textContent = "Sign in"; });
          setTimeout(() => location.reload(), 900);
        });
      }
    });
  }

  // Header + progress bar
  const header = $(".site-header");
  const progress = $(".progress");
  let lastY = window.scrollY;
  let anchorY = lastY;
  let lastDir = 0;
  let hidden = false;
  let scrolled = null;
  let ticking = false;
  // Compare against where the scroll direction last changed, not the previous frame,
  // otherwise slow scrolling toggles the header back and forth.
  const HIDE_AFTER = 64, SHOW_AFTER = 24;
  const setHidden = (h) => {
    if (h === hidden || !header) return;
    hidden = h;
    header.classList.toggle("is-hidden", h);
    root.classList.toggle("header-hidden", h);
  };
  let maxScroll = 0;
  const measure = () => { maxScroll = document.documentElement.scrollHeight - window.innerHeight; };
  function onScroll() {
    const y = Math.max(0, window.scrollY);
    if (header) {
      const s = y > 40 || header.hasAttribute("data-solid");
      if (s !== scrolled) { scrolled = s; header.classList.toggle("is-scrolled", s); }
      const dir = Math.sign(y - lastY);
      if (dir && dir !== lastDir) { anchorY = lastY; lastDir = dir; }
      if (header.classList.contains("menu-open") || y < 160) setHidden(false);
      else if (dir > 0 && y - anchorY > HIDE_AFTER) setHidden(true);
      else if (dir < 0 && anchorY - y > SHOW_AFTER) setHidden(false);
    }
    if (progress) progress.style.setProperty("--progress", maxScroll > 0 ? Math.min(1, y / maxScroll).toFixed(4) : 0);
    lastY = y;
    ticking = false;
  }
  window.addEventListener("scroll", () => {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  // Height changes as lazy images load
  measure();
  window.addEventListener("resize", measure);
  if ("ResizeObserver" in window) new ResizeObserver(measure).observe(document.body);
  onScroll();
  header?.addEventListener("focusin", () => setHidden(false));

  // Current page
  const here = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  $$(".nav a, .mobile-nav a").forEach((a) => {
    const target = (a.getAttribute("href") || "").split("#")[0].replace("./", "").toLowerCase();
    const isParkChild = ["yala.html", "wilpattu.html"].includes(here) && target === "animals_in_srilanka.html";
    if (target === here || isParkChild) a.setAttribute("aria-current", "page");
  });

  // Mobile nav
  const toggle = $(".nav-toggle");
  const mobileNav = $("#mobile-nav");
  if (toggle && mobileNav) {
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      mobileNav.classList.toggle("is-open", open);
      mobileNav.inert = !open;
      header.classList.toggle("menu-open", open);
      document.body.classList.toggle("is-locked", open);
      // Panel isn't focusable until it's visible
      if (open) requestAnimationFrame(() => requestAnimationFrame(() => $("a", mobileNav)?.focus({ preventScroll: true })));
    };
    mobileNav.inert = true;
    $$("li", mobileNav).forEach((li, i) => li.firstElementChild?.style.setProperty("--i", i));
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    mobileNav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && mobileNav.classList.contains("is-open")) { setOpen(false); toggle.focus(); }
    });
    window.matchMedia("(min-width: 1100px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });
  }

  // Scroll reveal
  const revealEls = $$("[data-reveal], [data-clip]");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add("is-visible"); io.unobserve(entry.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    $$("[data-stagger]").forEach((group) => $$(":scope > [data-reveal]", group).forEach((el, i) => el.style.setProperty("--i", i)));
    $$(".timeline, .season").forEach((list) => [...list.children].forEach((el, i) => el.style.setProperty("--i", i)));
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  // Fade in lazy images (cached ones are already complete)
  if (!reduceMotion) {
    $$('img[loading="lazy"]').forEach((img) => {
      if (!img.complete) img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
    });
  }

  // Counters
  const counters = $$("[data-count]");
  function runCounter(el) {
    const target = parseFloat(el.dataset.count);
    const decimals = (el.dataset.count.split(".")[1] || "").length;
    // data-plain: no grouping, for years
    const formatNum = (n) => n.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: !el.hasAttribute("data-plain") });
    const out = el.querySelector("[data-count-value]") || el;
    if (reduceMotion) { out.textContent = formatNum(target); return; }
    const dur = 1800;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / dur, 1);
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      out.textContent = formatNum(target * eased);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  if (counters.length && "IntersectionObserver" in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { runCounter(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.5 });
    counters.forEach((c) => cio.observe(c));
  } else counters.forEach(runCounter);

  // Parallax
  const parallaxEls = $$("[data-parallax]");
  if (parallaxEls.length && !reduceMotion) {
    let pTick = false;
    const update = () => {
      const vh = window.innerHeight;
      // Read all rects before writing to avoid layout thrashing
      const rects = parallaxEls.map((el) => el.parentElement.getBoundingClientRect());
      parallaxEls.forEach((el, i) => {
        const r = rects[i];
        if (r.bottom < -200 || r.top > vh + 200) return;
        const speed = parseFloat(el.dataset.parallax) || 0.15;
        const offset = (r.top + r.height / 2 - vh / 2) * -speed;
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      });
      pTick = false;
    };
    window.addEventListener("scroll", () => { if (!pTick) { requestAnimationFrame(update); pTick = true; } }, { passive: true });
    update();
  }

  // Footer year
  $$("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });

  // Form helpers
  function setFieldError(field, message) {
    const wrap = field.closest(".field");
    const err = wrap?.querySelector(".field__error");
    wrap?.classList.toggle("is-invalid", Boolean(message));
    field.setAttribute("aria-invalid", message ? "true" : "false");
    if (err) err.textContent = message || "";
  }
  window.WSL.setFieldError = setFieldError;

  // Newsletter
  $$("[data-newsletter]").forEach((form) => {
    const input = $("input[type=email]", form);
    const status = $(".form-status", form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const email = input.value.trim().toLowerCase();
      status.className = "form-status";
      if (!EMAIL_RE.test(email)) {
        status.textContent = "Please enter a valid email address.";
        status.classList.add("is-error");
        input.focus();
        return;
      }
      const subs = store.get("subscriptions", []);
      if (subs.some((s) => (s.email || "").toLowerCase() === email)) {
        status.textContent = "You're already on the list. Thank you!";
        status.classList.add("is-success");
        return;
      }
      subs.push({ email, date: new Date().toISOString() });
      store.set("subscriptions", subs);
      form.reset();
      status.textContent = "Welcome aboard. Field notes are on their way.";
      status.classList.add("is-success");
      toast("Subscribed. Thanks for supporting Sri Lanka's wildlife.");
    });
  });

  // Contact form
  const contactForm = $("[data-contact-form]");
  if (contactForm) {
    const rules = {
      name: (v) => (v.trim().length >= 2 ? "" : "Please tell us your name."),
      email: (v) => (EMAIL_RE.test(v.trim()) ? "" : "Please enter a valid email address."),
      topic: (v) => (v ? "" : "Choose a topic so we can route your message."),
      message: (v) => (v.trim().length >= 20 ? "" : "Your message should be at least 20 characters."),
    };
    const counter = $("[data-char-count]", contactForm);
    const msg = contactForm.elements.message;
    msg?.addEventListener("input", () => { if (counter) counter.textContent = `${msg.value.length} / 1000`; });
    Object.keys(rules).forEach((name) => {
      const el = contactForm.elements[name];
      el?.addEventListener("blur", () => setFieldError(el, rules[name](el.value)));
      el?.addEventListener("input", () => { if (el.getAttribute("aria-invalid") === "true") setFieldError(el, rules[name](el.value)); });
    });
    contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      let firstBad = null;
      Object.keys(rules).forEach((name) => {
        const el = contactForm.elements[name];
        const err = rules[name](el.value);
        setFieldError(el, err);
        if (err && !firstBad) firstBad = el;
      });
      const status = $(".form-status", contactForm);
      if (firstBad) {
        firstBad.focus();
        status.className = "form-status is-error";
        status.textContent = "Please fix the highlighted fields.";
        return;
      }
      const data = Object.fromEntries(new FormData(contactForm));
      const messages = store.get("messages", []);
      messages.push({ ...data, date: new Date().toISOString() });
      store.set("messages", messages);
      contactForm.reset();
      if (counter) counter.textContent = "0 / 1000";
      status.className = "form-status is-success";
      status.textContent = `Thank you, ${data.name.split(" ")[0]}. We'll reply to ${data.email} within two working days.`;
      toast("Message sent. We'll be in touch soon.");
    });
  }

  // Maps load on click; each embed is ~1 MB
  $$("[data-map-src]").forEach((wrap) => {
    const btn = $("button", wrap);
    btn?.addEventListener("click", () => {
      const iframe = document.createElement("iframe");
      iframe.src = wrap.dataset.mapSrc;
      iframe.title = wrap.dataset.mapTitle || "Map";
      iframe.loading = "lazy";
      iframe.referrerPolicy = "no-referrer-when-downgrade";
      iframe.allowFullscreen = true;
      wrap.replaceChildren(iframe);
    });
  });

  // Lightbox
  const galleries = $$("[data-gallery]");
  if (galleries.length) {
    const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    const dlg = document.createElement("dialog");
    dlg.className = "lightbox";
    dlg.setAttribute("aria-label", "Image viewer");
    dlg.innerHTML = `
      <div class="lightbox__bar"><span class="lightbox__count"></span>
        <button class="icon-btn" data-close aria-label="Close viewer">${icon("M6 6l12 12M18 6L6 18")}</button></div>
      <div class="lightbox__stage">
        <button class="icon-btn lightbox__prev" aria-label="Previous image">${icon("M15 18l-6-6 6-6")}</button>
        <img alt="">
        <button class="icon-btn lightbox__next" aria-label="Next image">${icon("M9 18l6-6-6-6")}</button>
      </div>
      <p class="lightbox__caption"></p>`;
    document.body.append(dlg);
    const img = $("img", dlg);
    const cap = $(".lightbox__caption", dlg);
    const count = $(".lightbox__count", dlg);
    let items = [];
    let idx = 0;
    const show = (i) => {
      idx = (i + items.length) % items.length;
      const it = items[idx];
      img.src = it.dataset.full;
      img.alt = it.querySelector("img")?.alt || "";
      cap.textContent = it.dataset.caption || img.alt;
      count.textContent = `${String(idx + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
      // Restart the zoom animation
      img.style.animation = "none"; void img.offsetWidth; img.style.animation = "";
    };
    galleries.forEach((g) => {
      const btns = $$("[data-full]", g);
      btns.forEach((b, i) => b.addEventListener("click", () => {
        items = btns; show(i); dlg.showModal(); document.body.classList.add("is-locked");
      }));
    });
    $(".lightbox__prev", dlg).addEventListener("click", () => show(idx - 1));
    $(".lightbox__next", dlg).addEventListener("click", () => show(idx + 1));
    $("[data-close]", dlg).addEventListener("click", () => dlg.close());
    dlg.addEventListener("close", () => document.body.classList.remove("is-locked"));
    dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.classList.contains("lightbox__stage")) dlg.close(); });
    dlg.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") show(idx + 1);
      if (e.key === "ArrowLeft") show(idx - 1);
    });
    let sx = null;
    dlg.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
    dlg.addEventListener("touchend", (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
      sx = null;
    });
  }

  // Carousel
  $$("[data-carousel]").forEach((car) => {
    const track = $(".carousel__track", car);
    const slides = $$(".carousel__slide", car);
    const dotsWrap = $(".carousel__dots", car);
    const live = $(".carousel__count", car);
    const delay = parseInt(car.dataset.autoplay || "6000", 10);
    car.style.setProperty("--autoplay", `${delay}ms`);
    let i = 0;
    let timer = null;
    const dots = slides.map((s, n) => {
      const d = document.createElement("button");
      d.className = "carousel__dot";
      d.type = "button";
      d.setAttribute("aria-label", `Go to slide ${n + 1}`);
      d.addEventListener("click", () => { go(n); restart(); });
      dotsWrap.append(d);
      return d;
    });
    function go(n) {
      i = (n + slides.length) % slides.length;
      track.style.transform = `translateX(${-i * 100}%)`;
      slides.forEach((s, k) => { s.setAttribute("aria-hidden", String(k !== i)); s.inert = k !== i; });
      dots.forEach((d, k) => d.setAttribute("aria-current", String(k === i)));
      if (live) live.textContent = `${String(i + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
    }
    const stop = () => { clearTimeout(timer); timer = null; car.classList.add("is-paused"); };
    const restart = () => {
      clearTimeout(timer);
      if (reduceMotion) return;
      car.classList.remove("is-paused");
      // Restart the progress bar on the active dot
      const d = dots[i]; d.setAttribute("aria-current", "false"); void d.offsetWidth; d.setAttribute("aria-current", "true");
      timer = setTimeout(() => { go(i + 1); restart(); }, delay);
    };
    $("[data-prev]", car)?.addEventListener("click", () => { go(i - 1); restart(); });
    $("[data-next]", car)?.addEventListener("click", () => { go(i + 1); restart(); });
    car.addEventListener("mouseenter", stop);
    car.addEventListener("mouseleave", restart);
    car.addEventListener("focusin", stop);
    car.addEventListener("focusout", (e) => { if (!car.contains(e.relatedTarget)) restart(); });
    car.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { go(i + 1); }
      if (e.key === "ArrowLeft") { go(i - 1); }
    });
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : restart()));
    let sx = null;
    track.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; stop(); }, { passive: true });
    track.addEventListener("touchend", (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
      sx = null; restart();
    });
    go(0);
    restart();
  });

  // Tabs
  $$("[data-tabs]").forEach((wrap) => {
    const tabs = $$("[role=tab]", wrap);
    const select = (tab, focus = false) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, n) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (dir) { e.preventDefault(); select(tabs[(n + dir + tabs.length) % tabs.length], true); }
        if (e.key === "Home") { e.preventDefault(); select(tabs[0], true); }
        if (e.key === "End") { e.preventDefault(); select(tabs[tabs.length - 1], true); }
      });
    });
  });

  // Island map
  const island = $("[data-island]");
  if (island) {
    const pins = $$(".pin", island);
    const panels = $$("[data-park-panel]", island);
    const chips = $$("[data-park-select]", island);
    const activate = (id) => {
      pins.forEach((p) => {
        const on = p.dataset.park === id;
        p.classList.toggle("is-active", on);
        p.setAttribute("aria-pressed", String(on));
      });
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.parkSelect === id)));
      panels.forEach((p) => { p.hidden = p.dataset.parkPanel !== id; });
    };
    pins.forEach((p) => {
      p.addEventListener("click", () => activate(p.dataset.park));
      p.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(p.dataset.park); }
      });
    });
    chips.forEach((c) => c.addEventListener("click", () => activate(c.dataset.parkSelect)));
    activate(pins[0].dataset.park);
  }

  // Species guide
  const guide = $("[data-guide]");
  if (guide) {
    const cards = $$(".species", guide);
    const chips = $$("[data-filter]", guide);
    const search = $("input[type=search]", guide);
    const empty = $(".empty-state", guide);
    const result = $("[data-result-count]", guide);
    let filter = "all";
    chips.forEach((c) => {
      const f = c.dataset.filter;
      const n = f === "all" ? cards.length : cards.filter((card) => card.dataset.tags.split(" ").includes(f)).length;
      const span = $(".count", c);
      if (span) span.textContent = n;
    });
    const apply = () => {
      const q = (search?.value || "").trim().toLowerCase();
      let visible = 0;
      cards.forEach((card) => {
        const okFilter = filter === "all" || card.dataset.tags.split(" ").includes(filter);
        const okSearch = !q || card.textContent.toLowerCase().includes(q);
        card.hidden = !(okFilter && okSearch);
        if (!card.hidden) card.style.setProperty("--n", Math.min(visible++, 8));
      });
      if (empty) empty.hidden = visible > 0;
      if (result) result.textContent = `${visible} species shown`;
    };
    chips.forEach((c) => c.addEventListener("click", () => {
      filter = c.dataset.filter;
      chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
      apply();
    }));
    search?.addEventListener("input", apply);
    cards.forEach((card) => {
      const front = $(".species__front", card);
      const back = $(".species__back", card);
      back.inert = true;
      $$(".species__flip", card).forEach((btn) => btn.addEventListener("click", () => {
        const flipped = card.classList.toggle("is-flipped");
        front.inert = flipped;
        back.inert = !flipped;
        $$(".species__flip", card).forEach((b) => b.setAttribute("aria-expanded", String(flipped)));
        $(".species__flip", flipped ? back : front)?.focus({ preventScroll: true });
      }));
    });
    apply();
  }

  // TOC scroll-spy
  const toc = $("[data-toc]");
  if (toc && "IntersectionObserver" in window) {
    const links = $$("a[href^='#']", toc);
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          links.forEach((l) => l.classList.remove("is-active"));
          const link = map.get(e.target.id);
          link?.classList.add("is-active");
          // Not scrollIntoView: it also scrolls the page and fights the user
          const strip = link?.closest("ol");
          if (strip && strip.scrollWidth > strip.clientWidth) {
            const sr = strip.getBoundingClientRect(), lr = link.getBoundingClientRect();
            const left = strip.scrollLeft + (lr.left - sr.left) - (sr.width - lr.width) / 2;
            strip.scrollTo({ left, behavior: reduceMotion ? "auto" : "smooth" });
          }
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }
})();
