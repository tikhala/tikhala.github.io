/* Tikhala portfolio · Malawi's grid and generation pipeline (needs D3 v7 and site.js)
   Data: OpenStreetMap contributors (ODbL), Oct 2026; Global Energy Monitor, Aug 2026 (assets/tk/malawi.json). */
(function () {
  if (typeof d3 === "undefined") return;
  const reduce = window.TK && TK.reduce, tip = window.TK && TK.tip;
  const show = (e, h) => tip && tip.show(h, e), move = e => tip && tip.move(e), hide = () => tip && tip.hide();
  const K = { black: "#0b0b0b", dark: "#00552a", green: "#00a14b", mid: "#4cc07f", light: "#a8e0bc", pale: "#e6f5ec", grey: "#9b9b9b", lgrey: "#d9d9d9", land: "#ececec", nb: "#f6f6f6", water: "#dfe9e4", ink: "#1a1a1a", mute: "#666" };
  const f0 = d3.format(",.0f");

  const css = document.createElement("style");
  css.textContent = `
  .mviz { margin: 1.3rem 0 2.2rem; position: relative; }
  .mviz .wrap { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 1.6rem; align-items: start; }
  @media (max-width: 640px) { .mviz .wrap { grid-template-columns: 1fr; } }
  .mviz svg { display: block; width: 100%; overflow: visible; font-family: var(--f-text); }
  .mviz text { fill: ${K.ink}; font-size: 12px; }
  .mviz .mute { fill: ${K.mute}; font-size: 11px; }
  .mviz .val { font-family: var(--f-display); font-weight: 700; }
  .mviz .ttl { font-family: var(--f-display); font-weight: 700; font-size: 13px; }
  .mviz .axis path { display: none; } .mviz .axis line { stroke: #c8c8c8; } .mviz .axis text { fill: ${K.mute}; font-size: 11px; }
  .mviz .legend { display: flex; flex-wrap: wrap; gap: .35rem 1.1rem; font-size: var(--t-xs); color: ${K.mute}; margin: 0 0 .7rem; }
  .mviz .legend i { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: .45em; vertical-align: -1px; }
  .mviz .legend i.ln { height: 3px; border-radius: 2px; vertical-align: 3px; width: 18px; }
  .mviz .ctl { display: flex; gap: .3rem; margin: 0 0 .8rem; flex-wrap: wrap; align-items: center; }
  .mviz .ctl span.lab { font: 600 var(--t-xs) var(--f-display); color: ${K.mute}; margin-right: .3rem; }
  .mviz .ctl button { font: 600 var(--t-xs) var(--f-display); border: 1px solid #cfcfcf; background: #fff; color: ${K.ink}; border-radius: 999px; padding: .45em 1em; cursor: pointer; transition: background .2s, color .2s, border-color .2s; }
  .mviz .ctl button[aria-pressed="true"] { background: ${K.black}; color: #fff; border-color: ${K.black}; }
  .mviz .ctl button:hover { border-color: ${K.green}; color: ${K.green}; }
  .mviz .ctl button[aria-pressed="true"]:hover { color: #fff; background: ${K.green}; border-color: ${K.green}; }
  .mviz .note { font-size: var(--t-xs); color: ${K.mute}; margin: .6rem 0 0; }
  .mviz .hot { cursor: pointer; }
  .mviz .big { font: 700 2.1rem/1 var(--f-display); margin: 0; color: ${K.ink}; }
  .mviz .big + p { font-size: var(--t-xs); color: ${K.mute}; margin: .35rem 0 1.2rem; }
  .article .source { font-size: var(--t-sm); color: ${K.mute}; border-top: 1px solid #e6e6e6; padding-top: 1.2rem; margin-top: 2.6rem; }`;
  document.head.appendChild(css);

  function chart(id, draw) {
    const el = document.getElementById(id);
    if (!el) return;
    let seen = false, w0 = 0;
    const run = anim => { el.innerHTML = ""; w0 = el.getBoundingClientRect().width; draw(el, Math.max(280, w0), anim && !reduce); };
    el._redraw = anim => seen && run(anim);
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { seen = true; o.disconnect(); run(true); } }, { threshold: 0.15 }).observe(el);
    new ResizeObserver(() => { const w = el.getBoundingClientRect().width; if (seen && Math.abs(w - w0) > 4) run(false); }).observe(el);
  }
  const legend = (el, items) => {
    const lg = d3.select(el).append("div").attr("class", "legend");
    items.forEach(([t, c, kind]) => lg.append("span").html(`<i class="${kind === "ln" ? "ln" : ""}" style="${kind === "ring" ? `background:#fff;border:2px ${c === "dash" ? "dashed" : "solid"} ${K.ink};box-sizing:border-box` : `background:${c}`}"></i>${t}`));
  };
  const buttons = (el, label, opts, cur, onPick) => {
    const ctl = d3.select(el).append("div").attr("class", "ctl").attr("role", "group").attr("aria-label", label);
    ctl.append("span").attr("class", "lab").text(label);
    opts.forEach(([k, t]) => ctl.append("button").attr("type", "button").attr("aria-pressed", k === cur).text(t).on("click", () => onPick(k)));
  };

  // shared base map: Malawi, its neighbours, the lakes and towns
  function baseMap(node, D, W) {
    const H = Math.round(W * 2.05);
    const svg = d3.select(node).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
    const proj = d3.geoEqualEarth().fitExtent([[8, 8], [W - 8, H - 8]], { type: "FeatureCollection", features: [D.country].concat(D.lakes) });
    const path = d3.geoPath(proj);
    const clip = "mclip" + Math.round(Math.random() * 1e6);
    svg.append("defs").append("clipPath").attr("id", clip).append("rect").attr("width", W).attr("height", H);
    const g = svg.append("g").attr("clip-path", `url(#${clip})`);
    g.append("g").selectAll("path").data(D.neighbours).join("path").attr("d", path).attr("fill", K.nb).attr("stroke", "#e2e2e2");
    g.append("path").datum(D.country).attr("d", path).attr("fill", K.land).attr("stroke", "#c9c9c9").attr("stroke-width", 1);
    g.append("g").selectAll("path").data(D.lakes).join("path").attr("d", path).attr("fill", K.water).attr("stroke", "none");
    const lake = D.lakes[0] && path.centroid(D.lakes[0]);
    if (lake) g.append("text").attr("class", "mute").attr("transform", `translate(${lake[0] + 4},${lake[1]}) rotate(-78)`).attr("text-anchor", "middle").style("font-style", "italic").style("letter-spacing", ".2em").text("LAKE MALAWI");
    const nbl = { "Tanzania": [33.3, -9.25], "Zambia": [32.85, -12.6], "Mozambique": [35.75, -14.0] };
    Object.entries(nbl).forEach(([n, c]) => { const p = proj(c); g.append("text").attr("class", "mute").attr("x", p[0]).attr("y", p[1]).attr("text-anchor", "middle").style("letter-spacing", ".12em").style("font-size", "10px").text(n.toUpperCase()); });
    return { svg, g, proj, path, H, towns: () => {
      const tg = svg.append("g");
      D.towns.forEach(([n, la, lo]) => { const p = proj([lo, la]); tg.append("rect").attr("x", p[0] - 2.5).attr("y", p[1] - 2.5).attr("width", 5).attr("height", 5).attr("fill", "#fff").attr("stroke", K.ink);
        tg.append("text").attr("x", p[0] - 6).attr("y", p[1]).attr("dy", ".35em").attr("text-anchor", "end").style("font-size", W < 340 ? "9.5px" : "10.5px").style("paint-order", "stroke").style("stroke", "#fff").style("stroke-width", 3).text(n); });
    } };
  }

  fetch("assets/tk/malawi.json").then(r => r.json()).then(D => {

    /* ================= Map 1: the grid ================= */
    const LC = { "220": { t: "220 kV, planned in 2009", c: K.black, w: 2.4 }, "132": { t: "132 kV", c: K.dark, w: 2.6 }, "66": { t: "66 kV", c: K.mid, w: 1.8 }, "33": { t: "33 kV", c: K.grey, w: 1.4 } };
    const SC = { hv: { t: "220 kV and above", c: K.black, r: 7 }, mv: { t: "66 to 219 kV", c: K.dark, r: 5 }, lv: { t: "Below 66 kV or not recorded", c: K.grey, r: 4 } };
    let gShow = "all";
    chart("mGrid", (el, W, anim) => {
      buttons(el, "Show", [["all", "Everything"], ["hv", "Highest voltage only"]], gShow, k => { gShow = k; el._redraw(false); });
      const hasLines = D.lines && D.lines.length;
      legend(el, (hasLines ? Object.values(LC).map(o => [o.t, o.c, "ln"]) : []).concat(Object.values(SC).map(o => ["Substation, " + o.t, o.c])));
      const wrap = d3.select(el).append("div").attr("class", "wrap");
      const mapEl = wrap.append("div").node(), side = wrap.append("div").node();
      const MW = Math.max(260, mapEl.getBoundingClientRect().width || W);
      const m = baseMap(mapEl, D, MW);
      if (hasLines) {
        const ln = d3.line().x(c => m.proj(c)[0]).y(c => m.proj(c)[1]);
        const order = ["33", "66", "132", "220"];
        const L = D.lines.filter(l => gShow === "all" || +l.v >= 132).sort((a, b) => order.indexOf(a.v) - order.indexOf(b.v));
        const paths = m.g.append("g").attr("fill", "none").attr("stroke-linecap", "round").selectAll("path").data(L).join("path")
          .attr("d", l => ln(l.c)).attr("stroke", l => LC[l.v].c).attr("stroke-width", l => LC[l.v].w).attr("class", "hot").attr("data-planned", l => l.s === "Planned" ? 1 : null)
          .on("pointerenter", function (e, l) { d3.select(this).attr("stroke", K.green).attr("stroke-width", LC[l.v].w + 2); show(e, `<b>${l.n || "Transmission line"}</b>${l.kv}, ${l.s.toLowerCase()} in 2009${l.p ? `<br>${l.p}` : ""}<br>About ${f0(l.km)} km, drawn as an approximate route`); })
          .on("pointermove", move).on("pointerleave", function (e, l) { d3.select(this).attr("stroke", LC[l.v].c).attr("stroke-width", LC[l.v].w); hide(); });
        if (anim) paths.each(function () { const T = this.getTotalLength(); d3.select(this).attr("stroke-dasharray", `${T} ${T}`).attr("stroke-dashoffset", T).transition().duration(1400).delay(300).attr("stroke-dashoffset", 0).on("end", function () { d3.select(this).attr("stroke-dasharray", this.getAttribute("data-planned") ? "6 4" : null); }); });
        else paths.attr("stroke-dasharray", l => l.s === "Planned" ? "6 4" : null);
      }
      const S = D.subs.filter(s => gShow === "all" || s.c === "hv").slice().sort((a, b) => ["lv", "mv", "hv"].indexOf(a.c) - ["lv", "mv", "hv"].indexOf(b.c));
      const dots = m.svg.append("g").selectAll("circle").data(S).join("circle").attr("class", "hot")
        .attr("cx", s => m.proj([s.lon, s.lat])[0]).attr("cy", s => m.proj([s.lon, s.lat])[1])
        .attr("r", s => anim ? 0 : SC[s.c].r).attr("fill", s => SC[s.c].c).attr("stroke", "#fff").attr("stroke-width", 1.5)
        .on("pointerenter", function (e, s) { d3.select(this).attr("stroke", K.green).attr("stroke-width", 3); show(e, `<b>${s.n || "Unnamed substation"}</b>${SC[s.c].t}<br>${Math.abs(s.lat).toFixed(3)}° S, ${s.lon.toFixed(3)}° E`); })
        .on("pointermove", move).on("pointerleave", function () { d3.select(this).attr("stroke", "#fff").attr("stroke-width", 1.5); hide(); });
      if (anim) dots.transition().duration(500).delay((s, i) => 200 + i * 18).attr("r", s => SC[s.c].r);
      m.towns();
      // Phombeya and Nkhoma labels: the two 220 kV+ nodes
      D.subs.filter(s => s.c === "hv").forEach(s => { const p = m.proj([s.lon, s.lat]); m.svg.append("text").attr("class", "val").attr("x", p[0] + 10).attr("y", p[1] + 4).style("font-size", "11px").style("paint-order", "stroke").style("stroke", "#fff").style("stroke-width", 3).text(s.n.replace(" Substation", "")); });

      // side panel: headline, length by voltage, substations by class
      const sd = d3.select(side);
      sd.append("p").attr("class", "big").text("2,546 km");
      sd.append("p").text("of transmission line mapped inside Malawi on OpenStreetMap (2026). 1,377 km of it, 54%, runs at 132 kV or above. These figures come from OpenStreetMap, not from the lines drawn on the map.");
      const SW = Math.max(240, side.getBoundingClientRect().width || W);
      const rows = D.lengths, rowH = 34, left = 0, H = rows.length * rowH + 30;
      const svg = sd.append("svg").attr("viewBox", `0 0 ${SW} ${H}`).attr("height", H);
      svg.append("text").attr("class", "ttl").attr("x", 0).attr("y", 12).text("OpenStreetMap length by voltage, 2026");
      const x = d3.scaleLinear().domain([0, 1200]).range([0, SW - 60]);
      const cols = [K.black, K.dark, K.mid, K.light, K.grey];
      rows.forEach(([t, v], i) => {
        const y = 24 + i * rowH;
        svg.append("text").attr("class", "mute").attr("x", left).attr("y", y + 9).text(t);
        svg.append("rect").attr("x", left).attr("y", y + 14).attr("height", 10).attr("rx", 2).attr("fill", cols[i]).attr("width", anim ? 0 : Math.max(2, x(v)))
          .transition().duration(anim ? 800 : 0).delay(300 + i * 90).attr("width", Math.max(2, x(v)));
        svg.append("text").attr("class", "val").attr("x", left + Math.max(2, x(v)) + 6).attr("y", y + 23).style("font-size", "11.5px").text(f0(v) + " km");
      });
      const cnt = d3.rollup(D.subs, v => v.length, s => s.c);
      sd.append("p").attr("class", "big").style("margin-top", "1.4rem").text(D.subs.length);
      sd.append("p").text(`substations mapped: ${cnt.get("hv") || 0} at 220 kV and above (Phombeya and Nkhoma), ${cnt.get("mv") || 0} at 66 to 219 kV, and ${cnt.get("lv") || 0} below 66 kV or with no voltage recorded. They cluster around Lilongwe and Blantyre, where the load is.`);
      d3.select(el).append("p").attr("class", "note").text(hasLines
        ? "Lines: World Bank AICD, Malawi Electricity Transmission Network (2009), compiled from an ESCOM power system map. Routes are approximate and show the main connections, not the path on the ground. Dashed lines were planned in 2009. Substations: OpenStreetMap (October 2026). Towns are for orientation."
        : "Substations from OpenStreetMap (October 2026). Voltage is missing for most substations, so the lightest class mixes small sites with unrecorded ones. Towns are for orientation.");
    });

    /* ================= Map 2: the pipeline ================= */
    const TC = { Hydro: K.dark, Solar: K.green, Wind: K.light, Coal: K.black };
    const ST = [["construction", "Under construction"], ["pre-construction", "Pre-construction"], ["announced", "Announced"]];
    const stName = s => ST.find(o => o[0] === s)[1];
    let pShow = "all";
    chart("mPipe", (el, W, anim) => {
      buttons(el, "Stage", [["all", "All 1,915 MW"]].concat(ST), pShow, k => { pShow = k; el._redraw(false); });
      legend(el, Object.entries(TC).map(([t, c]) => [t, c]).concat([["2009 grid, for context", "#b9b9b9", "ln"], ["Under construction: solid", "solid", "ring"], ["Pre-construction: light fill", "rgba(0,85,42,.35)"], ["Announced: dashed", "dash", "ring"]]));
      const wrap = d3.select(el).append("div").attr("class", "wrap");
      const mapEl = wrap.append("div").node(), side = wrap.append("div").node();
      const MW = Math.max(260, mapEl.getBoundingClientRect().width || W);
      const m = baseMap(mapEl, D, MW);
      // the 2009 network as faint context, so plants can be read against the grid
      const lnp = d3.line().x(c => m.proj(c)[0]).y(c => m.proj(c)[1]);
      m.g.append("g").attr("fill", "none").selectAll("path").data(D.lines || []).join("path").attr("d", l => lnp(l.c))
        .attr("stroke", l => l.s === "Planned" ? K.ink : "#b9b9b9").attr("stroke-width", l => +l.v >= 132 ? 1.6 : 1).attr("stroke-dasharray", l => l.s === "Planned" ? "5 4" : null);
      // merge units at the same site and stage into one project
      const key = p => p.n + "|" + p.s;
      const P = Array.from(d3.rollup(D.pipe, v => Object.assign({}, v[0], { mw: d3.sum(v, p => p.mw) }), key).values());
      // nudge projects that share a site so both stay visible
      const seen = new Map();
      P.forEach(p => { const k = p.lat + "," + p.lon; const n = seen.get(k) || 0; seen.set(k, n + 1); p.dx = n ? 12 * n : 0; });
      const r = d3.scaleSqrt().domain([0, 360]).range([0, MW * 0.07]);
      const vis = P.filter(p => pShow === "all" || p.s === pShow).sort((a, b) => b.mw - a.mw);
      m.towns();
      const cg = m.svg.append("g").selectAll("circle").data(vis).join("circle").attr("class", "hot")
        .attr("cx", p => m.proj([p.lon, p.lat])[0] + p.dx).attr("cy", p => m.proj([p.lon, p.lat])[1])
        .attr("r", p => anim ? 0 : r(p.mw))
        .attr("fill", p => p.s === "construction" ? TC[p.t] : p.s === "pre-construction" ? d3.color(TC[p.t]).copy({ opacity: .35 }) : "rgba(255,255,255,.55)")
        .attr("stroke", p => TC[p.t] === K.light && p.s !== "construction" ? K.mid : TC[p.t]).attr("stroke-width", 2)
        .attr("stroke-dasharray", p => p.s === "announced" ? "4 3" : null)
        .on("pointerenter", function (e, p) { d3.select(this).attr("stroke-width", 3.5); show(e, `<b>${p.n}</b>${p.t}, ${f0(p.mw)} MW<br>${stName(p.s)}${p.y ? `, start ${p.y}` : ""}`); })
        .on("pointermove", move).on("pointerleave", function () { d3.select(this).attr("stroke-width", 2); hide(); });
      if (anim) cg.transition().duration(700).delay((p, i) => 200 + i * 40).attr("r", p => r(p.mw));
      // label the three largest
      vis.slice(0, 3).forEach(p => { const c = m.proj([p.lon, p.lat]); m.svg.append("text").attr("class", "val").attr("x", c[0] + p.dx + r(p.mw) + 4).attr("y", c[1] + 4).style("font-size", "11px").style("paint-order", "stroke").style("stroke", "#fff").style("stroke-width", 3).text(`${p.n.replace(" hydroelectric plant", "").replace(" power station", "")} ${f0(p.mw)} MW`); });

      // side panel: stage bar and technology bars
      const sd = d3.select(side), SW = Math.max(240, side.getBoundingClientRect().width || W);
      const byS = ST.map(([k, t]) => [k, t, d3.sum(P.filter(p => p.s === k), p => p.mw)]), tot = d3.sum(byS, d => d[2]);
      sd.append("p").attr("class", "big").text(f0(byS[0][2]) + " MW");
      sd.append("p").text(`is actually under construction: ${(byS[0][2] / tot * 100).toFixed(1)}% of a ${f0(tot)} MW pipeline, all of it solar.`);
      let H = 150; const svg = sd.append("svg").attr("viewBox", `0 0 ${SW} ${H}`).attr("height", H);
      svg.append("text").attr("class", "ttl").attr("x", 0).attr("y", 12).text("How far along the pipeline is");
      const x = d3.scaleLinear().domain([0, tot]).range([0, SW]);
      let x0 = 0;
      byS.forEach(([k, t, v], i) => {
        const fill = k === "construction" ? K.green : k === "pre-construction" ? K.light : "#fff";
        const st = sel => sel.attr("fill", fill).attr("stroke", k === "announced" ? K.ink : "#fff").attr("stroke-dasharray", k === "announced" ? "4 3" : null).attr("stroke-width", k === "announced" ? 1.2 : 2);
        st(svg.append("rect").attr("x", x(x0)).attr("y", 24).attr("height", 26)).attr("width", anim ? 0 : Math.max(2, x(v) - 2)).attr("class", "hot")
          .on("pointerenter", e => show(e, `<b>${t}</b>${f0(v)} MW, ${(v / tot * 100).toFixed(1)}%`)).on("pointermove", move).on("pointerleave", hide)
          .transition().duration(anim ? 700 : 0).delay(i * 250).attr("width", Math.max(2, x(v) - 2));
        const y = 66 + i * 26;
        st(svg.append("rect").attr("x", 0).attr("y", y).attr("width", 14).attr("height", 14).attr("rx", 2)).attr("stroke", k === "construction" ? K.green : k === "pre-construction" ? K.light : K.ink);
        svg.append("text").attr("x", 22).attr("y", y + 11).style("font-size", "12px").text(t);
        svg.append("text").attr("class", "val").attr("x", SW).attr("text-anchor", "end").attr("y", y + 11).style("font-size", "12px").text(`${f0(v)} MW · ${(v / tot * 100).toFixed(1)}%`);
        x0 += v;
      });
      const byT = Object.keys(TC).map(t => ({ t, v: ST.map(([k]) => d3.sum(P.filter(p => p.t === t && p.s === k), p => p.mw)) })).map(o => Object.assign(o, { s: d3.sum(o.v) })).sort((a, b) => b.s - a.s);
      const rowH = 38; H = 28 + byT.length * rowH;
      const s2 = sd.append("svg").attr("viewBox", `0 0 ${SW} ${H}`).attr("height", H).style("margin-top", "1rem");
      s2.append("text").attr("class", "ttl").attr("x", 0).attr("y", 12).text("By technology and stage");
      const x2 = d3.scaleLinear().domain([0, d3.max(byT, o => o.s)]).range([0, SW - 70]);
      byT.forEach((o, i) => {
        const y = 24 + i * rowH; let a = 0;
        s2.append("text").attr("class", "mute").attr("x", 0).attr("y", y + 9).text(o.t);
        o.v.forEach((v, j) => {
          if (!v) return;
          const k = ST[j][0];
          s2.append("rect").attr("x", x2(a)).attr("y", y + 14).attr("height", 12).attr("stroke", TC[o.t] === K.light ? K.mid : TC[o.t]).attr("stroke-width", 1.2).attr("stroke-dasharray", k === "announced" ? "3 2" : null)
            .attr("fill", k === "construction" ? TC[o.t] : k === "pre-construction" ? d3.color(TC[o.t]).copy({ opacity: .35 }) : "#fff").attr("class", "hot")
            .attr("width", anim ? 0 : Math.max(1, x2(v) - 1))
            .on("pointerenter", e => show(e, `<b>${o.t}, ${ST[j][1].toLowerCase()}</b>${f0(v)} MW`)).on("pointermove", move).on("pointerleave", hide)
            .transition().duration(anim ? 700 : 0).delay(300 + i * 90 + j * 120).attr("width", Math.max(1, x2(v) - 1));
          a += v;
        });
        s2.append("text").attr("class", "val").attr("x", x2(o.s) + 6).attr("y", y + 24).style("font-size", "11.5px").text(f0(o.s) + " MW");
      });
      d3.select(el).append("p").attr("class", "note").text("Global Energy Monitor, Global Integrated Power Tracker, August 2026. Operating, cancelled, shelved and retired units are excluded. Circle area is capacity and colour is technology. Units at one site and stage are merged. Grey lines are the 2009 World Bank network, for context. Towns are for orientation.");
    });
  }).catch(err => console.error("malawi data", err));
})();
