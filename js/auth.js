/* Accounts and admin dashboard. There's no server, so users live in
   localStorage with salted SHA-256 hashes. Fine for a demo, not real auth. */
(() => {
  "use strict";
  const { store, toast, setFieldError, EMAIL_RE } = window.WSL;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  const ADMIN_EMAIL = "aaquib@admin.com";
  // SHA-256 of the admin password
  const ADMIN_HASH = "ca10eb8ab544eec860bd2c3e7c95182e269cd599dd6afb3c6e43f44bb5cd34ed";
  const SESSION_KEY = "wsl-session";

  // The old site stored credentials in plain text under this key
  try { localStorage.removeItem("userData"); } catch {}

  async function sha256(text) {
    if (!window.crypto?.subtle) throw new Error("Secure hashing is unavailable in this browser context.");
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  const randomSalt = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const setSession = (s) => sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
  const flash = (msg) => sessionStorage.setItem("wsl-flash", msg);

  // Sign-in page
  const authRoot = $("[data-auth]");
  if (authRoot) {
    const seg = $(".segmented", authRoot);
    const tabs = $$("[role=tab]", seg);
    const show = (which) => {
      seg.dataset.active = which;
      tabs.forEach((t) => {
        const on = t.dataset.tab === which;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      history.replaceState(null, "", which === "signup" ? "#signup" : location.pathname + location.search);
    };
    tabs.forEach((t) => {
      t.addEventListener("click", () => show(t.dataset.tab));
      t.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          const next = tabs[(tabs.indexOf(t) + 1) % 2];
          show(next.dataset.tab); next.focus();
        }
      });
    });
    $$("[data-switch]", authRoot).forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault(); show(a.dataset.switch); $(`[data-tab="${a.dataset.switch}"]`).focus();
    }));
    show(location.hash === "#signup" ? "signup" : "signin");

    $$(".pw-toggle", authRoot).forEach((btn) => btn.addEventListener("click", () => {
      const input = btn.parentElement.querySelector("input");
      const visible = input.type === "text";
      input.type = visible ? "password" : "text";
      btn.setAttribute("aria-pressed", String(!visible));
      btn.setAttribute("aria-label", visible ? "Show password" : "Hide password");
    }));

    // Strength meter
    const pw = $("#su-password");
    const meter = $(".strength", authRoot);
    const meterText = $("#su-strength");
    pw?.addEventListener("input", () => {
      const v = pw.value;
      let s = 0;
      if (v.length >= 8) s++;
      if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
      if (/\d/.test(v)) s++;
      if (/[^A-Za-z0-9]/.test(v) || v.length >= 14) s++;
      meter.style.setProperty("--s", v ? s : 0);
      meterText.textContent = v ? ["Too weak", "Weak", "Fair", "Good", "Strong"][s] : "";
    });

    // Sign in
    const signIn = $("#signin-form");
    signIn.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = signIn.email.value.trim().toLowerCase();
      const pass = signIn.password.value;
      const status = $(".form-status", signIn);
      setFieldError(signIn.email, EMAIL_RE.test(email) ? "" : "Enter the email you registered with.");
      setFieldError(signIn.password, pass ? "" : "Enter your password.");
      if (!EMAIL_RE.test(email) || !pass) return;
      try {
        if (email === ADMIN_EMAIL && (await sha256(pass)) === ADMIN_HASH) {
          setSession({ role: "admin", name: "Admin", email });
          flash("Signed in as administrator.");
          location.href = "newsletter_subscriptions.html";
          return;
        }
        const user = store.get("users", []).find((u) => u.email === email);
        if (user && (await sha256(user.salt + pass)) === user.hash) {
          setSession({ role: "member", name: user.name, email });
          flash(`Welcome back, ${user.name.split(" ")[0]}.`);
          location.href = "index.html";
          return;
        }
        status.className = "form-status is-error";
        status.textContent = "That email and password don't match an account in this browser.";
        signIn.password.value = "";
        signIn.password.focus();
      } catch (err) {
        status.className = "form-status is-error";
        status.textContent = err.message;
      }
    });

    // Sign up
    const signUp = $("#signup-form");
    signUp.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = signUp.name.value.trim();
      const email = signUp.email.value.trim().toLowerCase();
      const pass = signUp.password.value;
      const users = store.get("users", []);
      const errors = {
        name: name.length >= 2 ? "" : "Please enter your name.",
        email: !EMAIL_RE.test(email) ? "Please enter a valid email address."
          : users.some((u) => u.email === email) || email === ADMIN_EMAIL ? "An account with this email already exists. Try signing in." : "",
        password: pass.length >= 8 ? "" : "Use at least 8 characters.",
        terms: signUp.terms.checked ? "" : "Please accept the terms to continue.",
      };
      Object.entries(errors).forEach(([k, msg]) => setFieldError(signUp[k], msg));
      const firstBad = Object.keys(errors).find((k) => errors[k]);
      if (firstBad) { signUp[firstBad].focus(); return; }
      try {
        const salt = randomSalt();
        users.push({ name, email, salt, hash: await sha256(salt + pass), joined: new Date().toISOString() });
        store.set("users", users);
        setSession({ role: "member", name, email });
        flash(`Welcome to the community, ${name.split(" ")[0]}!`);
        location.href = "index.html";
      } catch (err) {
        const status = $(".form-status", signUp);
        status.className = "form-status is-error";
        status.textContent = err.message;
      }
    });

    // Background slideshow
    const imgs = $$(".auth__visual img");
    const slogans = $$(".auth__slogans span");
    let i = 0;
    const step = () => {
      const prev = i;
      i = (i + 1) % imgs.length;
      imgs[prev].classList.remove("is-active"); imgs[i].classList.add("is-active");
      slogans[prev].classList.remove("is-active"); slogans[prev].classList.add("is-past");
      slogans[i].classList.remove("is-past"); slogans[i].classList.add("is-active");
      setTimeout(() => slogans[prev].classList.remove("is-past"), 950);
    };
    if (imgs.length > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) setInterval(step, 5000);
  }

  // Dashboard
  const dash = $("[data-dashboard]");
  if (dash) {
    let session = null;
    try { session = JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch {}
    if (!session || session.role !== "admin") {
      location.replace("signup.html");
      return;
    }
    dash.hidden = false;
    const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "n/a");
    const cell = (text) => { const td = document.createElement("td"); td.textContent = text; return td; };

    function renderTable(key, tbodySel, cols, emptyText) {
      const tbody = $(tbodySel);
      const rows = store.get(key, []);
      tbody.replaceChildren();
      if (!rows.length) {
        const tr = document.createElement("tr");
        const td = cell(emptyText);
        td.colSpan = cols.length + 1;
        td.style.color = "var(--text-muted)";
        tr.append(td); tbody.append(tr);
      }
      rows.forEach((row, idx) => {
        const tr = document.createElement("tr");
        cols.forEach((c) => tr.append(cell(c(row))));
        const td = document.createElement("td");
        const btn = document.createElement("button");
        btn.className = "btn-remove"; btn.type = "button"; btn.textContent = "Remove";
        btn.setAttribute("aria-label", `Remove ${cols[0](row)}`);
        btn.addEventListener("click", () => {
          const list = store.get(key, []);
          list.splice(idx, 1);
          store.set(key, list);
          toast("Entry removed.");
          renderAll();
        });
        td.append(btn); tr.append(td); tbody.append(tr);
      });
      return rows.length;
    }
    function renderAll() {
      $("[data-stat=subs]").textContent = renderTable("subscriptions", "#subs-body", [(r) => r.email, (r) => fmt(r.date)], "No subscribers yet.");
      $("[data-stat=msgs]").textContent = renderTable("messages", "#msgs-body", [(r) => r.name, (r) => r.email, (r) => r.topic, (r) => r.message, (r) => fmt(r.date)], "No messages yet.");
      $("[data-stat=users]").textContent = renderTable("users", "#users-body", [(r) => r.name, (r) => r.email, (r) => fmt(r.joined)], "No members yet.");
    }
    renderAll();

    $("[data-export]")?.addEventListener("click", () => {
      const subs = store.get("subscriptions", []);
      if (!subs.length) { toast("Nothing to export yet."); return; }
      const csv = "email,date\n" + subs.map((s) => `"${s.email.replace(/"/g, '""')}",${s.date || ""}`).join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "newsletter-subscribers.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    $("[data-signout]")?.addEventListener("click", () => {
      sessionStorage.removeItem(SESSION_KEY);
      flash("You have been signed out.");
      location.href = "signup.html";
    });
  }
})();
