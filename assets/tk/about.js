/* Tikhala portfolio · About page charts (needs D3 v7 and site.js)
   1. "How I got here": a swimlane timeline with two views
        See it all  – every milestone drawn at once, labelled
        Explore     – a green playhead follows the pointer (or a drag);
                      the cards below show what was happening at that moment
   2. Skills map: one bubble per skill, sized by how many projects on this
      site use it. Hover to see the link, click to list the projects.
*/
(function () {
  if (typeof d3 === "undefined") return;
  const reduce = window.TK && TK.reduce;
  const NOW = new Date(2026, 11, 28);
  const D = s => d3.timeParse("%Y-%m-%d")(s);

  /* ================= 1. timeline ================= */
  const LANES = [
    { id: "edu", name: "Education", rows: 1 },
    { id: "cert", name: "Certifications", rows: 3 },
    { id: "work", name: "Work", rows: 1 },
    { id: "com", name: "Community", rows: 4 }
  ];
  // start/end as dates; a milestone with no end is a single point in time
  const ITEMS = [
    { lane: "edu", row: 0, start: "2025-01-01", end: "now", when: "2025 to now", short: "MSc, ITB", what: "MSc Electrical Engineering, Sustainable Energy Systems, Institut Teknologi Bandung", line: "Where power systems meet sustainability, and where most of my energy projects were born." },
    { lane: "edu", row: 0, start: "2015-09-01", end: "2021-08-15", when: "2015 to Aug 2021", short: "BSc, MUBAS", what: "BSc Electrical, Electronics and Computer Engineering (Honours), MUBAS", line: "Where the circuits came first." },
    { lane: "cert", row: 0, start: "2026-02-15", when: "Feb 2026", short: "Sustainable Energy, TU Delft", what: "Sustainable Energy: Systems, Delft University of Technology", line: "Energy policy and system design, the Dutch way." },
    { lane: "cert", row: 1, start: "2026-03-15", when: "Mar 2026", short: "Energy Data Analyst, UCT", what: "Integrated Energy Data Analyst Certification, University of Cape Town", line: "Where I learned to make energy datasets confess." },
    { lane: "cert", row: 2, start: "2026-09-15", when: "Sep 2026", short: "MicrogridsPy, CCG", what: "Off-Grid Systems Modelling with MicrogridsPy, Climate Compatible Growth", line: "Sizing off-grid systems in Python, one village at a time." },
    { lane: "work", row: 0, start: "2019-05-21", when: "2019", short: "ZODIAK", what: "Data Quality and Analysis Clerk, ZODIAK (2019 Tripartite Elections)", line: "My first live data pipeline: election results, in real time, in MySQL." },
    { lane: "work", row: 0, start: "2020-06-01", end: "2020-10-31", when: "Jun to Oct 2020", short: "Design Studio", what: "Electrical and Electronics Technician, Polytechnic Design Studio", line: "Built face shields, spray booths and \u201cJurani\u201d, a contactless access system, during COVID-19." },
    { lane: "work", row: 0, start: "2024-11-01", end: "2025-08-31", when: "Nov 2024 to Aug 2025", short: "Electoral Commission", what: "Data Quality Control Clerk, Malawi Electoral Commission", line: "Zero-defect checks on high-stakes national electoral data." },
    { lane: "com", row: 0, start: "2020-01-01", end: "now", when: "2020 to now", short: "Founder, Bobby Bricks", what: "Founder and Team Leader, Bobby Bricks Build Green Initiative", line: "Greener bricks, and a Tony Elumelu finalist in 2022/23." },
    { lane: "com", row: 1, start: "2023-06-01", end: "now", when: "Jun 2023 to now", short: "Robotics Foundation", what: "Volunteer, Robotics Foundation Limited Malawi", line: "Websites, databases and content for young roboticists." },
    { lane: "com", row: 2, start: "2024-01-01", end: "now", when: "2024 to now", short: "Tony Elumelu mentor", what: "Mentor, Tony Elumelu Africa Entrepreneurship Program", line: "Paying it forward to founders building green businesses." },
    { lane: "com", row: 3, start: "2026-08-03", end: "2026-08-08", when: "3 to 8 Aug 2026", short: "Storytelling workshop", what: "Data Storytelling Instructor, MUBAS Engineering Design Studio", line: "A week teaching engineers, data scientists and analysts to make data speak, with 100+ registrants from around the world." }
  ].map((d, i) => {
    const s = D(d.start), e = d.end === "now" ? NOW : d.end ? D(d.end) : null;
    return Object.assign({}, d, { id: i, s, e, point: !e || (e - s) < 1000 * 60 * 60 * 24 * 20 });
  });
  ITEMS.forEach(d => { if (d.point && d.e) { d.s = new Date((+d.s + +d.e) / 2); d.e = null; } });

  const tlBox = document.querySelector(".timeline");
  if (tlBox) buildTimeline(tlBox);

  function buildTimeline(box) {
    const svg = d3.select(box).select("svg");
    const cardsEl = d3.select(".tl-cards");
    const toggle = document.querySelector(".toggle");
    const hint = document.querySelector(".tl-controls p");
    let mode = "all", at = NOW, W = 0, x, drawn = false, dragging = false;
    const wrapEl = box.parentNode; wrapEl.classList.add("tl-wrap"); wrapEl.dataset.mode = "all";
    // See it all: one row per milestone, oldest first
    const vtl = d3.select(wrapEl).select(".vtl");
    const vli = vtl.selectAll("li").data(ITEMS.slice().sort((a, b) => a.s - b.s)).join("li").attr("tabindex", 0);
    vli.append("span").attr("class", "yr").text(d => d.e && d.e !== NOW && d.e.getFullYear() !== d.s.getFullYear()
      ? `${d.s.getFullYear()}` : d.s.getFullYear());
    vli.append("span").attr("class", "pt").attr("aria-hidden", "true");
    const vt = vli.append("div");
    vt.append("p").attr("class", "what").text(d => d.what);
    vt.append("p").attr("class", "when").text(d => d.when);
    vt.append("p").attr("class", "line").text(d => d.line);
    const vio = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { vio.unobserve(e.target); setTimeout(() => e.target.classList.add("in"), reduce ? 0 : 60); }
    }), { rootMargin: "0px 0px -6% 0px" });
    vli.each(function () { vio.observe(this); });
    const ROW = 30, LANE_GAP = 18, TOP = 22;
    const laneY = {}; let yCursor = TOP;
    LANES.forEach(l => { laneY[l.id] = yCursor; yCursor += l.rows * ROW + LANE_GAP; });
    const H = yCursor + 26;
    const yOf = d => laneY[d.lane] + d.row * ROW + ROW / 2 + 4;

    const gLanes = svg.append("g");
    const gAxis = svg.append("g").attr("class", "axis");
    const gNow = svg.append("g").attr("class", "now");
    const gItems = svg.append("g");
    const gHead = svg.append("g").attr("class", "playhead").style("display", "none");
    gHead.append("line");
    gHead.append("rect").attr("rx", 3).attr("height", 18).attr("width", 64);
    gHead.append("text").attr("dy", "1.05em").attr("text-anchor", "middle");
    const hit = svg.append("rect").attr("fill", "transparent").style("display", "none");

    function layout() {
      W = box.getBoundingClientRect().width;
      const small = W < 620;
      const left = small ? 0 : 118;
      svg.attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
      x = d3.scaleTime().domain([new Date(2015, 0, 1), new Date(2027, 2, 1)]).range([left + 6, W - 8]);

      gLanes.selectAll("g.lane").data(LANES).join(en => {
        const g = en.append("g").attr("class", "lane");
        g.append("line").attr("class", "lane-line");
        g.append("text").attr("class", "lane-label");
        return g;
      }).each(function (l) {
        const g = d3.select(this), y0 = laneY[l.id] - LANE_GAP / 2 + 2;
        g.select("line").attr("x1", 0).attr("x2", W).attr("y1", y0).attr("y2", y0);
        g.select("text").attr("x", 0).attr("y", small ? y0 + 13 : laneY[l.id] + ROW / 2 + 8).text(l.name);
      });

      gAxis.attr("transform", `translate(0,${H - 22})`)
        .call(d3.axisBottom(x).ticks(d3.timeYear.every(small ? 2 : 1)).tickFormat(d3.timeFormat("%Y")).tickSize(4));
      gNow.selectAll("*").remove();
      gNow.append("line").attr("x1", x(NOW)).attr("x2", x(NOW)).attr("y1", 0).attr("y2", H - 22);
      gNow.append("text").attr("transform", `translate(${x(NOW) + 4},${H - 30}) rotate(-90)`).attr("dy", "0.7em").text("NOW");

      const items = gItems.selectAll("g.item").data(ITEMS, d => d.id).join(en => {
        const g = en.append("g").attr("class", d => "item " + d.lane).attr("tabindex", 0)
          .attr("role", "img").attr("aria-label", d => `${d.when}: ${d.what}. ${d.line}`);
        g.filter(d => !d.point).append("rect").attr("height", 8).attr("rx", 4);
        g.filter(d => d.point).append("circle").attr("r", 5.5);
        g.append("text").attr("class", "lab");
        g.append("rect").attr("class", "hit");
        g.on("pointerenter", (e, d) => { if (mode === "all") { focusItem(d); TK.tip.show(`<b>${d.what}</b>${d.when}<br>${d.line}`, e); } })
          .on("pointermove", e => { if (mode === "all") TK.tip.move(e); })
          .on("pointerleave", () => { if (mode === "all") { focusItem(null); TK.tip.hide(); } })
          .on("focus", (e, d) => focusItem(d)).on("blur", () => focusItem(null));
        return g;
      });
      items.attr("transform", d => `translate(0,${yOf(d)})`);
      items.select("rect:not(.hit)").attr("x", d => x(d.s)).attr("y", -4)
        .attr("width", d => drawn ? Math.max(8, x(d.e) - x(d.s)) : 0);
      items.select("circle").attr("cx", d => x(d.s)).attr("r", drawn ? 5.5 : 0);
      items.select("text.lab")
        .attr("x", d => labelRight(d) ? x(d.s) + (d.point ? 11 : 0) : (d.point ? x(d.s) - 11 : x(d.e)))
        .attr("y", d => d.point ? 4 : -9)
        .attr("text-anchor", d => labelRight(d) ? "start" : "end")
        .text(d => d.short)
        .style("display", small ? "none" : null)
        .style("opacity", drawn ? 1 : 0);
      items.select("rect.hit").attr("x", d => x(d.s) - 10).attr("y", -ROW / 2)
        .attr("width", d => (d.point ? 0 : x(d.e) - x(d.s)) + 20).attr("height", ROW);

      hit.attr("x", 0).attr("y", 0).attr("width", W).attr("height", H);
      gHead.select("line").attr("y1", 0).attr("y2", H - 22);
      if (mode === "explore") movePlayhead(at, false);
    }
    // labels go to the right of the mark, unless that would run off the chart
    function labelRight(d) { return x(d.point ? d.s : d.s) < W * 0.66; }

    function animateIn() {
      if (drawn) return; drawn = true;
      const t = reduce ? 0 : 1;
      const items = gItems.selectAll("g.item").sort((a, b) => a.s - b.s);
      items.select("rect:not(.hit)").transition().duration(900 * t).delay((d, i) => i * 110 * t).ease(d3.easeCubicOut)
        .attr("width", d => Math.max(8, x(d.e) - x(d.s)));
      items.select("circle").transition().duration(500 * t).delay((d, i) => i * 110 * t).ease(d3.easeBackOut.overshoot(2.2)).attr("r", 5.5);
      items.select("text.lab").transition().duration(400 * t).delay((d, i) => (i * 110 + 450) * t).style("opacity", 1);
    }

    function activeAt(date) {
      const tol = 1000 * 60 * 60 * 24 * 75;
      return ITEMS.filter(d => d.point ? Math.abs(date - d.s) <= tol : (date >= +d.s - tol / 3 && date <= +d.e + tol / 3));
    }
    function renderCards(list, highlightAll) {
      const data = list.length ? list.slice().sort((a, b) => b.s - a.s) : [];
      const li = cardsEl.selectAll("li").data(data.length ? data : [{ empty: true }], d => d.empty ? "empty" : d.id)
        .join(en => {
          const l = en.append("li");
          l.each(function (d) {
            const el = d3.select(this);
            if (d.empty) { el.attr("class", "empty").text("A quiet stretch. Keep moving the playhead to find the next milestone."); return; }
            el.append("div").attr("class", "when").text(d.when);
            el.append("div").attr("class", "what").text(d.what);
            el.append("p").attr("class", "line").text(d.line);
          });
          if (!reduce && mode === "explore") l.style("opacity", 0).style("transform", "translateY(8px)")
            .transition().duration(300).style("opacity", 1).style("transform", "translateY(0px)");
          return l;
        });
      li.classed("on", d => !d.empty && !highlightAll && mode === "explore");
      li.order();
    }
    function focusItem(d) {
      gItems.selectAll("g.item").classed("on", o => d && o.id === d.id).classed("dim", o => d && o.id !== d.id);
    }
    function movePlayhead(date, anim) {
      at = date < x.domain()[0] ? x.domain()[0] : date > NOW ? NOW : date;
      const px = x(at);
      gHead.style("display", null);
      gHead.select("line").attr("x1", px).attr("x2", px);
      const lbl = d3.timeFormat("%b %Y")(at);
      const rx = Math.min(Math.max(px - 32, 0), W - 64);
      gHead.select("rect").attr("x", rx).attr("y", H - 20);
      gHead.select("text").attr("x", rx + 32).attr("y", H - 20).text(lbl);
      const act = activeAt(at), ids = new Set(act.map(d => d.id));
      gItems.selectAll("g.item").classed("on", d => ids.has(d.id)).classed("dim", d => !ids.has(d.id));
      renderCards(act);
    }
    function setMode(m) {
      mode = m;
      toggle.dataset.mode = m;
      wrapEl.dataset.mode = m;
      toggle.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === m));
      TK.tip.hide();
      if (m === "explore") {
        layout(); animateIn();
        hit.style("display", null).style("cursor", "ew-resize");
        hint.textContent = "Move your pointer across the timeline, or drag it on a phone. Arrow keys work too.";
        svg.attr("tabindex", 0);
        movePlayhead(at, true);
      } else {
        hit.style("display", "none");
        gHead.style("display", "none");
        focusItem(null);
        hint.textContent = "Every milestone, oldest first. Switch to Explore to travel through time.";
        renderCards(ITEMS, true);
      }
    }
    hit.on("pointermove", e => { if (e.pointerType === "mouse" || dragging) movePlayhead(x.invert(d3.pointer(e, svg.node())[0])); })
      .on("pointerdown", e => { dragging = true; hit.node().setPointerCapture(e.pointerId); movePlayhead(x.invert(d3.pointer(e, svg.node())[0])); })
      .on("pointerup pointercancel", () => { dragging = false; });
    svg.on("keydown", e => {
      if (mode !== "explore") return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        movePlayhead(d3.timeMonth.offset(at, e.key === "ArrowLeft" ? -1 : 1));
      }
    });
    toggle.querySelectorAll("button").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));

    layout();
    renderCards(ITEMS, true);
    let w0 = W;
    new ResizeObserver(() => { const w = box.getBoundingClientRect().width; if (Math.abs(w - w0) > 4) { w0 = w; layout(); } }).observe(box);
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { animateIn(); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(box);
  }

  /* ================= 2. skills map ================= */
  const P = {
    pog: ["Proof of Green", "project7.html"],
    delhi: ["Delhi demand forecast", "project6.html"],
    meter: ["A week on a three-phase meter", "project5.html"],
    ba: ["British Airways reviews", "project4.html"],
    hr: ["HR employee report", "project2.html"],
    app: ["What app should I develop?", "project3.html"],
    web: ["Top 10 internet companies", "project1.html"]
  };
  const GROUPS = ["Energy modelling", "Data and code", "Visualization and design"];
  const SKILLS = [
    ["Energy modelling", "PV digital twins", ["pog"]],
    ["Energy modelling", "Load forecasting", ["delhi"]],
    ["Energy modelling", "Carbon accounting", ["pog"]],
    ["Energy modelling", "Power quality", ["meter"]],
    ["Energy modelling", "Microgrid optimization", []],
    ["Energy modelling", "MicrogridsPy", []],
    ["Energy modelling", "DIgSILENT PowerFactory", []],
    ["Energy modelling", "HOMER Pro", []],
    ["Data and code", "Python", ["pog", "delhi", "meter"]],
    ["Data and code", "Pandas and NumPy", ["pog", "delhi", "meter"]],
    ["Data and code", "XGBoost", ["delhi"]],
    ["Data and code", "SQL and MySQL", ["hr", "app"]],
    ["Data and code", "Streamlit", ["pog"]],
    ["Data and code", "Web3.py and Polygon", ["pog"]],
    ["Data and code", "Weather APIs", ["pog"]],
    ["Data and code", "Excel", ["ba"]],
    ["Visualization and design", "Data storytelling", ["meter", "ba", "hr", "web"]],
    ["Visualization and design", "D3.js", ["meter"]],
    ["Visualization and design", "Three.js", ["meter"]],
    ["Visualization and design", "Tableau", ["ba"]],
    ["Visualization and design", "Power BI", ["hr"]],
    ["Visualization and design", "Matplotlib", ["delhi"]],
    ["Visualization and design", "Adobe Illustrator", ["web"]]
  ].map((d, i) => ({ id: i, group: d[0], name: d[1], projects: d[2] }));

  const smBox = document.querySelector(".skillmap");
  if (smBox) buildSkills(smBox);

  function wrap2(name) {
    const words = name.split(" ");
    if (words.length === 1 || name.length <= 10) return [name];
    let best = [name], bestW = Infinity;
    for (let k = 1; k < words.length; k++) {
      const a = words.slice(0, k).join(" "), b = words.slice(k).join(" ");
      const w = Math.max(a.length, b.length);
      if (w < bestW) { bestW = w; best = [a, b]; }
    }
    return best;
  }

  function buildSkills(box) {
    const svg = d3.select(box).select("svg");
    const panel = d3.select(".skill-panel");
    const defaultPanel = panel.html();
    let pinned = null, shown = false;
    SKILLS.forEach(s => {
      s.lines = wrap2(s.name);
      const textR = d3.max(s.lines, l => l.length) * 3.55 + 9;
      s.r = Math.max(textR, 20 + 9 * s.projects.length);
    });

    const s_lab = {};
    function layout() {
      const W = box.getBoundingClientRect().width;
      const stacked = W < 640;
      const scale = stacked ? Math.min(1, W / 420) : Math.min(1, W / 820);
      SKILLS.forEach(s => { s.rr = s.r * Math.max(scale, 0.78); });
      const colX = g => stacked ? W / 2 : W * (0.18 + 0.32 * GROUPS.indexOf(g));
      const rowH = stacked ? 330 * Math.max(scale, 0.8) : 0;
      const H = stacked ? rowH * 3 + 30 : 440;
      const colY = g => stacked ? 40 + rowH * GROUPS.indexOf(g) + rowH / 2 : H / 2 + 14;
      SKILLS.forEach(s => { s.x = colX(s.group) + (Math.random() - 0.5) * 40; s.y = colY(s.group) + (Math.random() - 0.5) * 40; });
      const sim = d3.forceSimulation(SKILLS)
        .force("x", d3.forceX(d => colX(d.group)).strength(0.12))
        .force("y", d3.forceY(d => colY(d.group)).strength(0.12))
        .force("c", d3.forceCollide(d => d.rr + 3).iterations(3))
        .stop();
      for (let i = 0; i < 320; i++) sim.tick();
      SKILLS.forEach(s => { s.x = Math.max(s.rr, Math.min(W - s.rr, s.x)); });
      // shift everything so each cluster sits just under its label, and trim the height
      const top = g => d3.min(SKILLS.filter(s => s.group === g), s => s.y - s.rr);
      const bot = g => d3.max(SKILLS.filter(s => s.group === g), s => s.y + s.rr);
      let H2;
      if (stacked) {
        let cursor = 26;
        GROUPS.forEach(g => { const dy = cursor - top(g); SKILLS.filter(s => s.group === g).forEach(s => { s.y += dy; }); s_lab[g] = cursor - 10; cursor = bot(g) + 44; });
        H2 = cursor - 20;
      } else {
        const t = d3.min(GROUPS, top), dy = 30 - t;
        SKILLS.forEach(s => { s.y += dy; });
        GROUPS.forEach(g => { s_lab[g] = 14; });
        H2 = d3.max(GROUPS, bot) + 8;
      }
      svg.attr("viewBox", `0 0 ${W} ${H2}`).attr("height", H2);
      svg.selectAll("text.group-label").data(GROUPS).join("text").attr("class", "group-label")
        .attr("x", g => colX(g)).attr("y", g => s_lab[g]).text(g => g);

      const b = svg.selectAll("g.bub").data(SKILLS, d => d.id).join(en => {
        const g = en.append("g").attr("class", "bub").attr("tabindex", 0).attr("role", "button");
        g.append("circle").attr("r", 0);
        g.append("text");
        g.on("pointerenter", (e, d) => { hover(d); TK.tip.show(`<b>${d.name}</b>${d.projects.length ? `Used in ${d.projects.length} project${d.projects.length > 1 ? "s" : ""} here. Click to list them.` : "From my MSc and certification work. No public project yet."}`, e); })
          .on("pointermove", e => TK.tip.move(e))
          .on("pointerleave", () => { TK.tip.hide(); hover(pinned); })
          .on("click", (e, d) => pin(pinned && pinned.id === d.id ? null : d))
          .on("keydown", (e, d) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pin(pinned && pinned.id === d.id ? null : d); } })
          .on("focus", (e, d) => hover(d)).on("blur", () => hover(pinned));
        return g;
      });
      b.attr("aria-label", d => `${d.name}. ${d.projects.length} project${d.projects.length === 1 ? "" : "s"}.`)
        .attr("transform", d => `translate(${d.x},${d.y})`);
      b.select("circle").attr("r", d => shown ? d.rr : 0);
      b.select("text").each(function (d) {
        const t = d3.select(this);
        t.selectAll("tspan").data(d.lines).join("tspan").attr("x", 0)
          .attr("dy", (l, i) => i === 0 ? (d.lines.length === 1 ? "0.35em" : "-0.25em") : "1.15em").text(l => l);
      }).style("font-size", d => (d.rr < 34 ? 11 : 12) + "px").style("opacity", shown ? 1 : 0);
    }
    function related(d) { return new Set(SKILLS.filter(s => s.projects.some(p => d.projects.includes(p))).map(s => s.id)); }
    function hover(d) {
      const rel = d ? related(d) : null;
      svg.selectAll("g.bub").classed("on", s => d && s.id === d.id)
        .classed("dim", s => d && d.projects.length && !rel.has(s.id));
    }
    function pin(d) {
      pinned = d; hover(d);
      if (!d) { panel.html(defaultPanel); return; }
      if (!d.projects.length) { panel.html(`<b>${d.name}</b><br>From my MSc and certification work. There's no public project with it yet, but ask me about it.`); return; }
      panel.html(`<b>${d.name}</b> shows up in:<ul>${d.projects.map(p => `<li><a href="${P[p][1]}">${P[p][0]}</a></li>`).join("")}</ul>`);
    }
    function grow() {
      if (shown) return; shown = true;
      const t = reduce ? 0 : 1;
      svg.selectAll("g.bub").select("circle").transition().duration(700 * t).delay(d => (d.id % 8) * 70 * t + GROUPS.indexOf(d.group) * 160 * t)
        .ease(d3.easeBackOut.overshoot(1.4)).attr("r", d => d.rr);
      svg.selectAll("g.bub").select("text").transition().duration(300 * t).delay(d => ((d.id % 8) * 70 + GROUPS.indexOf(d.group) * 160 + 350) * t).style("opacity", 1);
    }
    layout();
    let w0 = box.getBoundingClientRect().width;
    new ResizeObserver(() => { const w = box.getBoundingClientRect().width; if (Math.abs(w - w0) > 4) { w0 = w; layout(); } }).observe(box);
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { grow(); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(box);
  }
})();

