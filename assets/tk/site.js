/* Tikhala portfolio · shared behaviour (needs D3 v7)
   - page veil: fades pages in and out between internal links
   - pointer ring: a green ring that trails the pointer and grows over links
   - reveal: items with data-reveal slide in as they scroll into view
   - waves: pointer-reactive line fields (landing greeting, About footer)
   - tools chart: a bar chart of tools that filters the project cards
   - contact form: opens the visitor's mail app with the message filled in
*/
(function () {
  const doc = document.documentElement;
  doc.classList.remove("no-js");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (reduce) doc.classList.add("no-motion");
  const hasD3 = typeof window.d3 !== "undefined";
  const ACCENT = "#00a14b";

  /* ---------- page veil ---------- */
  const veil = document.querySelector(".veil");
  function lift() {
    if (!veil) return;
    if (!hasD3 || reduce) { veil.style.display = "none"; return; }
    d3.select(veil).transition().delay(420).duration(560).ease(d3.easeCubicInOut)
      .style("opacity", 0).on("end", () => { veil.style.display = "none"; });
  }
  if (document.readyState === "complete") lift(); else window.addEventListener("load", lift);
  // when coming back with the browser's back button, never leave the veil up
  window.addEventListener("pageshow", e => { if (e.persisted && veil) { veil.style.display = "none"; veil.style.opacity = 0; } });

  document.addEventListener("click", e => {
    const a = e.target.closest("a[href]");
    if (!a || !veil || !hasD3 || reduce) return;
    if (a.target === "_blank" || a.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.protocol.indexOf("http") !== 0) return;
    if (url.pathname === location.pathname && url.hash) return; // same-page jump
    e.preventDefault();
    veil.style.display = "block";
    d3.select(veil).interrupt().style("opacity", 0)
      .transition().duration(300).ease(d3.easeCubicIn).style("opacity", 1)
      .transition().duration(260).on("end", () => { location.href = url.href; });
  });

  if (!hasD3) return;

  /* ---------- pointer ring ---------- */
  if (finePointer && !reduce) {
    const ring = d3.select("body").append("div").attr("class", "ring").node();
    const dot = d3.select("body").append("div").attr("class", "dot").node();
    let tx = -100, ty = -100, rx = -100, ry = -100;
    window.addEventListener("pointermove", e => {
      tx = e.clientX; ty = e.clientY;
      dot.style.transform = `translate(${tx}px,${ty}px)`;
      ring.classList.add("show"); dot.classList.add("show");
      const hot = e.target.closest && e.target.closest("a, button, .bub, .item, input, textarea, summary, .atname");
      ring.classList.toggle("big", !!hot);
    }, { passive: true });
    document.addEventListener("pointerleave", () => { ring.classList.remove("show"); dot.classList.remove("show"); });
    d3.timer(() => {
      rx += (tx - rx) * 0.18; ry += (ty - ry) * 0.18;
      ring.style.transform = `translate(${rx}px,${ry}px)`;
    });
  }

  /* ---------- reveal on scroll ---------- */
  const revealEls = document.querySelectorAll("[data-reveal]");
  if (reduce || !("IntersectionObserver" in window)) {
    revealEls.forEach(el => { el.style.opacity = 1; el.style.transform = "none"; });
  } else {
    const io = new IntersectionObserver(entries => {
      const batch = entries.filter(en => en.isIntersecting).map(en => en.target);
      batch.forEach((el, i) => {
        io.unobserve(el);
        d3.select(el).transition().delay(i * 90).duration(700).ease(d3.easeCubicOut)
          .style("opacity", 1).style("transform", "translateY(0px)");
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach(el => io.observe(el));
  }

  /* ---------- tooltip helper ---------- */
  const tip = d3.select("body").append("div").attr("class", "tip").attr("role", "status");
  window.TK = window.TK || {};
  TK.tip = {
    show(html, ev) { tip.html(html).classed("show", true); TK.tip.move(ev); },
    move(ev) {
      const w = tip.node().offsetWidth, h = tip.node().offsetHeight;
      let x = ev.clientX + 16, y = ev.clientY + 16;
      if (x + w > innerWidth - 8) x = ev.clientX - w - 16;
      if (y + h > innerHeight - 8) y = ev.clientY - h - 16;
      tip.style("left", x + "px").style("top", y + "px");
    },
    hide() { tip.classed("show", false); }
  };
  TK.reduce = reduce;
  TK.accent = ACCENT;

  /* ---------- waves ----------
     A field of thin lines. Near the pointer the lines lift toward it, like
     a waveform being pulled by a probe. "phase" mode draws three lines 120°
     apart (a three-phase supply); "mesh" mode draws a ribbon of many lines. */
  TK.waves = function (svgEl, opts) {
    const o = Object.assign({ mode: "phase", lines: 3, opacity: 0.55, amp: 0.16, speed: 0.00035 }, opts || {});
    const svg = d3.select(svgEl);
    const host = svgEl.parentNode;
    let W = 0, H = 0, px = null, py = null, pull = 0;
    const g = svg.append("g").attr("fill", "none").attr("stroke", ACCENT);
    const paths = d3.range(o.lines).map(i => g.append("path")
      .attr("stroke-width", o.mode === "phase" ? 1.4 : 0.9)
      .attr("stroke-opacity", o.mode === "phase" ? o.opacity : o.opacity * (0.35 + 0.65 * (i / (o.lines - 1 || 1)))));
    const line = d3.line().curve(d3.curveBasis);
    function size() { const r = host.getBoundingClientRect(); W = r.width; H = r.height; svg.attr("viewBox", `0 0 ${W} ${H}`); }
    size(); new ResizeObserver(size).observe(host);
    window.addEventListener("pointermove", e => {
      const r = host.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (inside) { px = e.clientX - r.left; py = e.clientY - r.top; } else px = null;
    }, { passive: true });
    document.addEventListener("pointerleave", () => { px = null; });
    function frame(t) {
      if (!W || !H) return;   // hidden (the page veil between visits)
      pull += ((px === null ? 0 : 1) - pull) * 0.06;
      const N = Math.max(40, Math.round(W / 14));
      paths.forEach((p, i) => {
        const pts = d3.range(N + 1).map(k => {
          const x = (k / N) * W;
          let y;
          if (o.mode === "phase") {
            const base = H * 0.62, A = H * o.amp;
            y = base + A * Math.sin((x / W) * Math.PI * 4 + t * o.speed * 6 + i * (2 * Math.PI / 3));
          } else {
            const f = i / (o.lines - 1 || 1);
            const base = H * (0.98 - 0.55 * Math.pow(x / W, 1.2)) + f * H * 0.12;
            y = base + H * o.amp * Math.sin((x / W) * Math.PI * 1.6 + f * 1.4 + t * o.speed * 4);
          }
          if (pull > 0.01 && px !== null) {
            const d = (x - px) / (W * 0.12);
            const bump = Math.exp(-d * d) * pull;
            y += (py - y) * 0.45 * bump;
          }
          return [x, y];
        });
        p.attr("d", line(pts));
      });
    }
    if (reduce) frame(0); else d3.timer(frame);
  };

  document.querySelectorAll("svg.waves").forEach(el => TK.waves(el, {
    mode: el.dataset.mode || "phase",
    lines: +(el.dataset.lines || 3),
    opacity: +(el.dataset.opacity || 0.55),
    amp: +(el.dataset.amp || 0.16)
  }));

  /* ---------- the big name: hover the "a" between h and l ----------
     It flips into a green @ and the link cards fan out. They stay open while
     the pointer is on the name or the cards, and close a moment after it leaves,
     so there is time to reach a card and click it. Tap works on phones. */
  document.querySelectorAll(".atname").forEach(n => {
    const sw = n.querySelector(".swap");
    let timer = null;
    const open = () => { clearTimeout(timer); n.classList.add("open", "seen"); };
    const closeSoon = () => { clearTimeout(timer); timer = setTimeout(() => n.classList.remove("open"), 650); };
    sw.addEventListener("pointerenter", open);
    n.addEventListener("pointerenter", () => { if (n.classList.contains("open")) open(); });
    n.addEventListener("pointerleave", closeSoon);
    n.addEventListener("focusin", open);
    n.addEventListener("focusout", e => { if (!n.contains(e.relatedTarget)) closeSoon(); });
    sw.addEventListener("click", e => { e.preventDefault(); if (n.classList.contains("open")) n.classList.remove("open"); else open(); });
    n.addEventListener("keydown", e => { if (e.key === "Escape") { n.classList.remove("open"); n.blur(); } });
    document.addEventListener("pointerdown", e => { if (!n.contains(e.target)) n.classList.remove("open"); });
  });

  /* ---------- tools chart that filters project cards ---------- */
  document.querySelectorAll(".tools-viz").forEach(box => {
    const cards = Array.from(document.querySelectorAll(".card[data-tools]"));
    const counts = d3.rollups(cards.flatMap(c => c.dataset.tools.split("|")), v => v.length, d => d)
      .sort((a, b) => d3.descending(a[1], b[1]) || d3.ascending(a[0], b[0]));
    const svg = d3.select(box).select("svg");
    const clear = box.querySelector("button.clear");
    const status = box.querySelector(".status");
    let picked = null;
    const rowH = 26;
    function draw() {
      const W = box.getBoundingClientRect().width;
      const cols = W > 640 && counts.length > 6 ? 2 : 1;
      const per = Math.ceil(counts.length / cols);
      const colW = (W - (cols - 1) * 28) / cols;
      const labelW = Math.min(150, colW * 0.42);
      const H = per * rowH;
      svg.attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
      const x = d3.scaleLinear().domain([0, d3.max(counts, d => d[1])]).range([0, colW - labelW - 30]);
      const ox = i => Math.floor(i / per) * (colW + 28);
      const rows = svg.selectAll("g.bar").data(counts, d => d[0]).join(enter => {
        const g = enter.append("g").attr("class", "bar").attr("tabindex", 0).attr("role", "button");
        g.append("text").attr("class", "lab").attr("dy", "0.35em");
        g.append("rect").attr("class", "fill").attr("height", 10).attr("rx", 2).attr("width", 0);
        g.append("text").attr("class", "n").attr("dy", "0.35em");
        g.append("rect").attr("class", "hit");
        g.on("click", (e, d) => pick(picked === d[0] ? null : d[0]))
          .on("keydown", (e, d) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(picked === d[0] ? null : d[0]); } });
        return g;
      });
      rows.attr("transform", (d, i) => `translate(${ox(i)},${(i % per) * rowH + rowH / 2})`)
        .attr("aria-label", d => `${d[0]}, used in ${d[1]} project${d[1] > 1 ? "s" : ""}. Press to filter.`);
      rows.select("text.lab").attr("x", labelW - 12).attr("text-anchor", "end").text(d => d[0]);
      rows.select("rect.fill").attr("x", labelW).attr("y", -5)
        .transition().duration(reduce ? 0 : 900).delay((d, i) => reduce ? 0 : i * 50).ease(d3.easeCubicOut)
        .attr("width", d => Math.max(2, x(d[1])));
      rows.select("text.n").attr("x", d => labelW + x(d[1]) + 8).text(d => d[1]);
      rows.select("rect.hit").attr("x", 0).attr("y", -rowH / 2).attr("width", colW).attr("height", rowH);
      style();
    }
    function style() {
      svg.selectAll("g.bar").classed("on", d => d[0] === picked).classed("dim", d => picked && d[0] !== picked)
        .attr("aria-pressed", d => d[0] === picked);
    }
    function pick(tool) {
      picked = tool; style();
      clear.classList.toggle("on", !!picked);
      let shown = 0;
      cards.forEach(c => {
        const has = !picked || c.dataset.tools.split("|").includes(picked);
        c.classList.toggle("hide", !has);
        if (has) shown++;
        c.querySelectorAll(".tools span").forEach(s => s.classList.toggle("hit", !!picked && s.textContent === picked));
      });
      document.querySelectorAll(".section-label[data-group]").forEach(lbl => {
        const anyShown = cards.some(c => c.dataset.group === lbl.dataset.group && !c.classList.contains("hide"));
        lbl.style.display = anyShown ? "" : "none";
      });
      if (status) status.textContent = picked ? `Showing ${shown} project${shown > 1 ? "s" : ""} that use ${picked}.` : "Click a tool to filter the projects.";
      if (picked && !reduce) {
        cards.filter(c => !c.classList.contains("hide")).forEach((c, i) => {
          d3.select(c).style("opacity", 0).style("transform", "translateY(10px)")
            .transition().delay(i * 70).duration(420).style("opacity", 1).style("transform", "translateY(0px)");
        });
      }
    }
    clear.addEventListener("click", () => pick(null));
    draw();
    let w0 = box.getBoundingClientRect().width;
    new ResizeObserver(() => { const w = box.getBoundingClientRect().width; if (Math.abs(w - w0) > 4) { w0 = w; draw(); } }).observe(box);
  });

  /* ---------- contact form: opens the visitor's mail app ---------- */
  document.querySelectorAll("form.form").forEach(f => {
    f.addEventListener("submit", e => {
      e.preventDefault();
      const name = f.querySelector("[name=name]").value.trim();
      const from = f.querySelector("[name=email]").value.trim();
      const msg = f.querySelector("[name=message]").value.trim();
      const note = f.querySelector(".note");
      if (!name || !msg) { note.textContent = "Add your name and a short message first."; note.classList.remove("ok"); return; }
      const body = `${msg}\n\n${name}${from ? " (" + from + ")" : ""}`;
      location.href = `mailto:${f.dataset.to}?subject=${encodeURIComponent("Hello from your portfolio, " + name)}&body=${encodeURIComponent(body)}`;
      note.textContent = "Thanks! Your mail app should open with the message ready to send. I usually reply within two working days.";
      note.classList.add("ok");
    });
  });
})();
