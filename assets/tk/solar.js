/* Tikhala portfolio · China's solar PV exports (needs D3 v7, d3-sankey, topojson-client, site.js)
   Data: Ember, China Solar PV Export Explorer (assets/tk/solar.json). Palette: greens, greys, black. */
(function () {
  if (typeof d3 === "undefined") return;
  const reduce = window.TK && TK.reduce, tip = window.TK && TK.tip;
  const show = (e, h) => tip && tip.show(h, e), move = e => tip && tip.move(e), hide = () => tip && tip.hide();
  const K = { black: "#0b0b0b", dark: "#00552a", green: "#00a14b", mid: "#4cc07f", light: "#a8e0bc", pale: "#e6f5ec", grey: "#9b9b9b", lgrey: "#d9d9d9", land: "#dcdcdc", ink: "#1a1a1a", mute: "#666" };
  const REG = ["Europe", "Asia", "Latin America and Caribbean", "Middle East", "Africa", "Oceania", "North America"];
  const RC = { "Europe": "#00552a", "Asia": "#00a14b", "Latin America and Caribbean": "#4cc07f", "Middle East": "#8fd3a9", "Africa": "#0b0b0b", "Oceania": "#6e6e6e", "North America": "#b3b3b3" };
  const SHORT = { "Latin America and Caribbean": "Latin America & Caribbean" };
  const short = r => SHORT[r] || r;
  const NM = { "The Philippines": "Philippines", "Tanzania (the United Republic of)": "Tanzania", "Congo (DRC)": "DR Congo", "Hong Kong (SAR of China)": "Hong Kong", "Taiwan (China)": "Taiwan", "United Arab Emirates": "UAE", "Bosnia Herzegovina": "Bosnia", "Palestine (State of)": "Palestine" };
  const nm = n => NM[n] || n;
  const fGW = v => v >= 1000 ? d3.format(",.1f")(v / 1000) + " GW" : d3.format(",.0f")(v) + " MW";
  const f0 = d3.format(",.0f"), f1 = d3.format(",.1f");

  const css = document.createElement("style");
  css.textContent = `
  .sviz { margin: 1.3rem 0 2.2rem; position: relative; }
  .sviz svg { display: block; width: 100%; overflow: visible; font-family: var(--f-text); }
  .sviz text { fill: ${K.ink}; font-size: 12px; }
  .sviz .mute { fill: ${K.mute}; font-size: 11.5px; }
  .sviz .val { font-family: var(--f-display); font-weight: 700; }
  .sviz .ttl { font-family: var(--f-display); font-weight: 700; font-size: 13px; }
  .sviz .axis path { display: none; }
  .sviz .axis line { stroke: #c8c8c8; }
  .sviz .axis text { fill: ${K.mute}; font-size: 11px; }
  .sviz .grid line { stroke: #ececec; } .sviz .grid path { display: none; }
  .sviz .legend { display: flex; flex-wrap: wrap; gap: .35rem 1.1rem; font-size: var(--t-xs); color: ${K.mute}; margin: 0 0 .7rem; }
  .sviz .legend i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: .45em; vertical-align: -1px; }
  .sviz .legend i.ln { height: 3px; border-radius: 2px; vertical-align: 3px; width: 18px; }
  .sviz .ctl { display: flex; gap: .3rem; margin: 0 0 .8rem; flex-wrap: wrap; align-items: center; }
  .sviz .ctl span.lab { font: 600 var(--t-xs) var(--f-display); color: ${K.mute}; margin-right: .3rem; }
  .sviz .ctl button { font: 600 var(--t-xs) var(--f-display); border: 1px solid #cfcfcf; background: #fff; color: ${K.ink}; border-radius: 999px; padding: .45em 1em; cursor: pointer; transition: background .2s, color .2s, border-color .2s; }
  .sviz .ctl button[aria-pressed="true"] { background: ${K.black}; color: #fff; border-color: ${K.black}; }
  .sviz .ctl button:hover { border-color: ${K.green}; color: ${K.green}; }
  .sviz .ctl button[aria-pressed="true"]:hover { color: #fff; background: ${K.green}; border-color: ${K.green}; }
  .sviz .note { font-size: var(--t-xs); color: ${K.mute}; margin: .5rem 0 0; }
  .sviz .hot { cursor: pointer; }
  .article .source { font-size: var(--t-sm); color: ${K.mute}; border-top: 1px solid #e6e6e6; padding-top: 1.2rem; margin-top: 2.6rem; }
  .article .source a { color: ${K.ink}; }`;
  document.head.appendChild(css);

  const charts = [];
  function chart(id, draw) {
    const el = document.getElementById(id);
    if (!el) return;
    let seen = false, w0 = 0;
    const run = anim => { el.innerHTML = ""; w0 = el.getBoundingClientRect().width; draw(el, Math.max(280, w0), anim && !reduce); };
    el._redraw = anim => seen && run(anim);
    charts.push(el);
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { seen = true; o.disconnect(); run(true); } }, { threshold: 0.15 }).observe(el);
    new ResizeObserver(() => { const w = el.getBoundingClientRect().width; if (seen && Math.abs(w - w0) > 4) run(false); }).observe(el);
  }
  const legend = (el, items) => {
    const lg = d3.select(el).append("div").attr("class", "legend");
    items.forEach(([t, c, ln]) => lg.append("span").html(`<i class="${ln ? "ln" : ""}" style="background:${c}"></i>${t}`));
  };
  const buttons = (el, label, opts, cur, onPick) => {
    const ctl = d3.select(el).append("div").attr("class", "ctl").attr("role", "group").attr("aria-label", label);
    ctl.append("span").attr("class", "lab").text(label);
    opts.forEach(([k, t]) => ctl.append("button").attr("type", "button").attr("aria-pressed", k === cur).text(t).on("click", () => onPick(k)));
  };
  const svgOf = (el, W, H) => d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
  const drawLine = (p, anim, dur = 1200) => { if (!anim) return; const L = p.node().getTotalLength(); p.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().duration(dur).attr("stroke-dashoffset", 0).on("end", () => p.attr("stroke-dasharray", null)); };

  // shared period, used by the Sankey and the map
  const PERIODS = [["all", "2017 to 2026"], ["2023", "2023"], ["2024", "2024"], ["2025", "2025"], ["2026", "2026 (Jan to Nov)"]];
  let period = "all";
  const setPeriod = k => { period = k; ["sSankey", "sRadial"].forEach(id => { const el = document.getElementById(id); el && el._redraw && el._redraw(false); }); };

  Promise.all([
    fetch("assets/tk/solar.json").then(r => r.json()),
    fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json").then(r => r.json()).catch(() => null)
  ]).then(([D, world]) => {
    const M = D.months, C = D.countries;
    const yrsOf = k => k === "all" ? null : k;
    const pan = (c, k) => { const y = yrsOf(k); return y ? (c.yr.p[y] || [0])[0] : d3.sum(Object.values(c.yr.p), v => v[0]); };
    const usd = (c, k) => { const y = yrsOf(k); return y ? (c.yr.p[y] || [0, 0])[1] : d3.sum(Object.values(c.yr.p), v => v[1]); };
    const pLabel = () => PERIODS.find(p => p[0] === period)[1];

    /* ================= 1. Sankey: world -> regions -> top 5 countries ================= */
    chart("sSankey", (el, W, anim) => {
      buttons(el, "Period", PERIODS, period, setPeriod);
      const small = W < 600;
      const nodes = [{ id: "World", name: "World", kind: "w" }], links = [];
      const tot = d3.sum(C, c => pan(c, period));
      REG.forEach(r => {
        const list = C.filter(c => c.r === r).map(c => ({ c, v: pan(c, period) })).filter(o => o.v > 0).sort((a, b) => b.v - a.v);
        const rv = d3.sum(list, o => o.v); if (!rv) return;
        nodes.push({ id: r, name: short(r), kind: "r", r });
        links.push({ source: "World", target: r, value: rv, r });
        list.slice(0, 5).forEach(o => { nodes.push({ id: o.c.n, name: nm(o.c.n), kind: "c", r, usd: usd(o.c, period) }); links.push({ source: r, target: o.c.n, value: o.v, r }); });
        const rest = d3.sum(list.slice(5), o => o.v);
        if (rest > 0) { nodes.push({ id: "Other " + r, name: `${list.length - 5} others`, kind: "o", r }); links.push({ source: r, target: "Other " + r, value: rest, r }); }
      });
      const H = small ? 900 : 860, padR = small ? 118 : 190, padL = small ? 0 : 0;
      const svg = svgOf(el, W, H);
      const sk = d3.sankey().nodeId(d => d.id).nodeWidth(small ? 10 : 14).nodePadding(small ? 5 : 6).nodeSort(null)
        .extent([[padL + (small ? 2 : 4), 6], [W - padR, H - 6]]);
      const G = sk({ nodes: nodes.map(d => Object.assign({}, d)), links: links.map(d => Object.assign({}, d)) });
      // region column labels need room on the right of the region nodes
      const lk = svg.append("g").attr("fill", "none").selectAll("path").data(G.links).join("path")
        .attr("d", d3.sankeyLinkHorizontal()).attr("stroke", d => RC[d.r]).attr("stroke-opacity", .42)
        .attr("stroke-width", d => Math.max(1, d.width)).attr("class", "hot")
        .on("pointerenter", function (e, d) { d3.select(this).attr("stroke-opacity", .8); show(e, `<b>${d.source.name} to ${d.target.name}</b>${fGW(d.value)} of modules, ${pLabel()}<br>${f1(d.value / tot * 100)}% of all module exports`); })
        .on("pointermove", move).on("pointerleave", function () { d3.select(this).attr("stroke-opacity", .42); hide(); });
      if (anim) lk.attr("stroke-dasharray", function () { const L = this.getTotalLength(); return `${L} ${L}`; }).attr("stroke-dashoffset", function () { return this.getTotalLength(); })
        .transition().duration(1100).delay(d => d.source.depth * 500).attr("stroke-dashoffset", 0);
      const nd = svg.append("g").selectAll("g").data(G.nodes).join("g");
      nd.append("rect").attr("x", d => d.x0).attr("y", d => d.y0).attr("width", d => d.x1 - d.x0).attr("height", d => Math.max(1, d.y1 - d.y0))
        .attr("fill", d => d.kind === "w" ? K.black : d.kind === "o" ? K.lgrey : RC[d.r]).attr("rx", 2).attr("class", "hot")
        .on("pointerenter", (e, d) => show(e, `<b>${d.kind === "r" ? d.r : d.id}</b>${fGW(d.value)} of modules, ${pLabel()}<br>${f1(d.value / tot * 100)}% of the world total${d.usd ? `<br>$${f1(d.usd / 1000)} bn` : ""}`))
        .on("pointermove", move).on("pointerleave", hide);
      nd.filter(d => d.kind !== "w").append("text")
        .attr("x", d => d.x1 + 6).attr("y", d => (d.y0 + d.y1) / 2).attr("dy", ".35em")
        .style("font-size", d => d.kind === "r" ? (small ? "11px" : "12.5px") : (small ? "10.5px" : "12px"))
        .style("font-weight", d => d.kind === "r" ? 700 : 400).attr("class", d => d.kind === "o" ? "mute" : null)
        .style("paint-order", "stroke").style("stroke", "#fff").style("stroke-width", d => d.kind === "r" ? 4 : 0)
        .text(d => (d.y1 - d.y0 < 7 && d.kind !== "r") ? "" : (small && d.kind === "r") ? d.name : `${d.name}  ${fGW(d.value)}`);
      const w = G.nodes[0];
      svg.append("text").attr("class", "val").attr("x", w.x1 + 6).attr("y", w.y0 + 14).style("font-size", "13px").text("World");
      svg.append("text").attr("class", "mute").attr("x", w.x1 + 6).attr("y", w.y0 + 30).text(fGW(tot));
    });

    /* ================= 2. China-centred map + radial histogram ================= */
    chart("sRadial", (el, W, anim) => {
      buttons(el, "Period", PERIODS, period, setPeriod);
      legend(el, REG.map(r => [short(r), RC[r]]));
      const small = W < 600, S = Math.min(W, 920), N = small ? 32 : 56;
      const cx = W / 2, cy = S / 2 + 4, R0 = S * (small ? 0.29 : 0.3), R1 = S * (small ? 0.43 : 0.44);
      const svg = svgOf(el, W, S + 10);
      const CN = [104.2, 35.9];
      const proj = d3.geoAzimuthalEquidistant().rotate([-CN[0], -CN[1]]).clipAngle(179.9).scale(R0 * 0.96 / Math.PI).translate([cx, cy]);
      const path = d3.geoPath(proj);
      svg.append("circle").attr("cx", cx).attr("cy", cy).attr("r", R0 * 0.96).attr("fill", "#f6f6f6");
      if (world && window.topojson) {
        const land = topojson.feature(world, world.objects.countries);
        svg.append("g").selectAll("path").data(land.features).join("path").attr("d", path)
          .attr("fill", d => d.id === "156" ? K.black : K.land).attr("stroke", "#fff").attr("stroke-width", .4);
      }
      svg.append("circle").attr("cx", cx).attr("cy", cy).attr("r", R0 * 0.96).attr("fill", "none").attr("stroke", "#cfcfcf");
      // pick the top N markets, then order them by direction from China
      const list = C.filter(c => c.lon != null).map(c => ({ c, v: pan(c, period) })).filter(o => o.v > 0).sort((a, b) => b.v - a.v).slice(0, N);
      list.forEach(o => { const p = proj([o.c.lon, o.c.lat]); o.p = p; o.az = Math.atan2(p[0] - cx, -(p[1] - cy)); });
      list.sort((a, b) => a.az - b.az);
      const step = 2 * Math.PI / N, bw = step * 0.72;
      // rotate the ring so each bar sits close to its true direction
      const off = d3.mean(list, (o, i) => { let dd = o.az - i * step; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI; return dd; });
      list.forEach((o, i) => o.a = i * step + off);
      const rS = d3.scaleSqrt().domain([0, d3.max(list, o => o.v)]).range([0, R1 - R0 - (small ? 30 : 40)]);
      const pol = (a, r) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
      const tot = d3.sum(C, c => pan(c, period));
      const g = svg.append("g");
      list.forEach((o, i) => {
        const [bx, by] = pol(o.a, R0 + 2);
        const route = g.append("path").attr("fill", "none").attr("stroke", RC[o.c.r]).attr("stroke-width", Math.max(.6, rS(o.v) / 30)).attr("stroke-opacity", .55)
          .attr("d", `M${cx},${cy}L${o.p[0]},${o.p[1]}L${bx},${by}`);
        drawLine(route, anim, 900);
        o.route = route;
      });
      // China
      svg.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 4.5).attr("fill", K.green).attr("stroke", "#fff").attr("stroke-width", 1.5);
      const arc = d3.arc().innerRadius(R0 + 4).padAngle(0).cornerRadius(2);
      const bars = svg.append("g").selectAll("path").data(list).join("path").attr("class", "hot").attr("fill", o => RC[o.c.r])
        .attr("transform", `translate(${cx},${cy})`)
        .attr("d", o => arc({ startAngle: o.a - bw / 2, endAngle: o.a + bw / 2, outerRadius: R0 + 4 + (anim ? 0 : rS(o.v)) }))
        .on("pointerenter", function (e, o) { list.forEach(x => x.route.attr("stroke-opacity", x === o ? 1 : .12)); o.route.attr("stroke-width", 2.5); show(e, `<b>${o.c.n}</b>${o.c.r}<br>${fGW(o.v)} of modules, ${pLabel()}<br>${f1(o.v / tot * 100)}% of China's module exports`); })
        .on("pointermove", move).on("pointerleave", function (e, o) { list.forEach(x => x.route.attr("stroke-opacity", .55)); o.route.attr("stroke-width", Math.max(.6, rS(o.v) / 30)); hide(); });
      if (anim) bars.transition().duration(900).delay((o, i) => 300 + i * 12).attrTween("d", o => { const ip = d3.interpolate(0, rS(o.v)); return t => arc({ startAngle: o.a - bw / 2, endAngle: o.a + bw / 2, outerRadius: R0 + 4 + ip(t) }); });
      // names around the ring
      svg.append("g").selectAll("text").data(list).join("text")
        .attr("transform", o => { const deg = o.a * 180 / Math.PI, flip = Math.sin(o.a) < 0; const [x, y] = pol(o.a, R0 + 10 + rS(o.v)); return `translate(${x},${y}) rotate(${flip ? deg + 90 : deg - 90})`; })
        .attr("text-anchor", o => Math.sin(o.a) < 0 ? "end" : "start").attr("dy", ".35em")
        .style("font-size", small ? "8.5px" : "10.5px").text(o => nm(o.c.n));
      svg.append("text").attr("class", "val").attr("x", cx).attr("y", cy + 20).attr("text-anchor", "middle").style("font-size", "11px").style("paint-order", "stroke").style("stroke", "#fff").style("stroke-width", 3).text("China");
      d3.select(el).append("p").attr("class", "note").text(`Top ${N} markets for ${pLabel()}. Bar length is scaled by square root so that small markets stay visible. Lines run from China to each market, then out to its bar.`);
    });

    /* ================= 3. timeline with region drill-down ================= */
    let tReg = "World", tMode = "roll";
    chart("sTime", (el, W, anim) => {
      buttons(el, "Show", [["World", "All regions"]].concat(REG.map(r => [r, short(r)])), tReg, k => { tReg = k; el._redraw(true); });
      buttons(el, "Measure", [["roll", "Rolling 12 months"], ["month", "Each month"]], tMode, k => { tMode = k; el._redraw(true); });
      const dates = M.map(m => new Date(m + "-01"));
      const roll = a => a.map((v, i) => i < 11 ? null : d3.sum(a.slice(i - 11, i + 1)));
      let series;
      if (tReg === "World") series = REG.map(r => ({ k: r, name: short(r), col: RC[r], v: d3.range(M.length).map(i => d3.sum(C.filter(c => c.r === r), c => c.m[i])) }));
      else {
        const shades = [K.black, K.dark, K.green, K.mid, K.grey];
        series = C.filter(c => c.r === tReg).sort((a, b) => d3.sum(b.m.slice(-36)) - d3.sum(a.m.slice(-36))).slice(0, 5)
          .map((c, i) => ({ k: c.n, name: nm(c.n), col: shades[i], v: c.m }));
      }
      series.forEach(s => s.y = tMode === "roll" ? roll(s.v) : s.v);
      legend(el, series.map(s => [s.name, s.col, true]));
      const small = W < 560, left = 50, right = small ? 12 : 120, top = 10, H = Math.min(420, Math.max(280, W * 0.5)), svg = svgOf(el, W, H);
      const x = d3.scaleTime().domain(d3.extent(dates)).range([left, W - right]);
      const y = d3.scaleLinear().domain([0, d3.max(series, s => d3.max(s.y)) * 1.08]).nice().range([H - 26, top]);
      svg.append("g").attr("class", "grid").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(6).tickSize(-(W - right - left)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(6).tickFormat(v => v >= 1000 ? d3.format(",")(v / 1000) + " GW" : v + " MW"));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 26})`).call(d3.axisBottom(x).ticks(small ? 5 : 10).tickFormat(d3.timeFormat("%Y")));
      const ln = d3.line().defined(v => v != null).x((v, i) => x(dates[i])).y(v => y(v)).curve(d3.curveMonotoneX);
      series.forEach((s, j) => {
        const p = svg.append("path").datum(s.y).attr("d", ln).attr("fill", "none").attr("stroke", s.col).attr("stroke-width", 2);
        drawLine(p, anim, 1300);
      });
      if (!small) {
        // end labels, nudged apart
        const ends = series.map(s => ({ s, y: y(s.y[s.y.length - 1]) })).sort((a, b) => a.y - b.y);
        for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
        ends.forEach(e => svg.append("text").attr("x", W - right + 8).attr("y", e.y).attr("dy", ".35em").style("font-size", "11.5px").text(e.s.name.length > 16 ? e.s.name.slice(0, 15) + "…" : e.s.name));
      }
      const cross = svg.append("line").attr("y1", top).attr("y2", H - 26).attr("stroke", K.black).attr("stroke-dasharray", "3 3").style("display", "none");
      const dots = series.map(s => svg.append("circle").attr("r", 4).attr("fill", s.col).attr("stroke", "#fff").attr("stroke-width", 1.5).style("display", "none"));
      svg.append("rect").attr("x", left).attr("y", top).attr("width", W - right - left).attr("height", H - 26 - top).attr("fill", "transparent").attr("class", "hot")
        .on("pointermove", e => {
          const t = x.invert(d3.pointer(e)[0]), i = Math.max(0, Math.min(M.length - 1, d3.bisectCenter(dates, t)));
          cross.style("display", null).attr("x1", x(dates[i])).attr("x2", x(dates[i]));
          let h = `<b>${d3.timeFormat("%B %Y")(dates[i])}</b>${tMode === "roll" ? "12 months to this month" : "This month"}`;
          series.slice().sort((a, b) => (b.y[i] || 0) - (a.y[i] || 0)).forEach(s => { h += `<br>${s.name}: ${s.y[i] == null ? "n/a" : fGW(s.y[i])}`; });
          series.forEach((s, j) => s.y[i] == null ? dots[j].style("display", "none") : dots[j].style("display", null).attr("cx", x(dates[i])).attr("cy", y(s.y[i])));
          show(e, h);
        }).on("pointerleave", () => { cross.style("display", "none"); dots.forEach(d => d.style("display", "none")); hide(); });
      if (tReg !== "World") d3.select(el).append("p").attr("class", "note").text(`Five largest markets in ${tReg} over the last three years.`);
    });

    /* ================= 4. share by region, 100% stacked ================= */
    const YRS = d3.range(2017, 2027);
    const yLab = y => y === 2026 ? (window.innerWidth < 560 ? "'26*" : "2026*") : String(y);
    chart("sShare", (el, W, anim) => {
      legend(el, REG.map(r => [short(r), RC[r]]));
      const rows = YRS.map(y => { const o = { y }; REG.forEach(r => o[r] = d3.sum(C.filter(c => c.r === r), c => (c.yr.p[y] || [0])[0])); o.t = d3.sum(REG, r => o[r]); return o; });
      const st = d3.stack().keys(REG).offset(d3.stackOffsetExpand)(rows);
      const small = W < 560, left = 40, top = 6, H = small ? 300 : 340, svg = svgOf(el, W, H);
      const x = d3.scaleBand().domain(YRS).range([left, W - 4]).padding(0.18);
      const y = d3.scaleLinear().domain([0, 1]).range([H - 24, top]);
      svg.append("g").attr("class", "axis").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 24})`).call(d3.axisBottom(x).tickFormat(yLab));
      st.forEach((layer, li) => {
        svg.append("g").selectAll("rect").data(layer).join("rect").attr("class", "hot")
          .attr("x", d => x(d.data.y)).attr("width", x.bandwidth()).attr("fill", RC[layer.key]).attr("stroke", "#fff").attr("stroke-width", 1)
          .attr("y", d => anim ? y(0) : y(d[1])).attr("height", d => anim ? 0 : Math.max(0, y(d[0]) - y(d[1])))
          .on("pointerenter", (e, d) => show(e, `<b>${layer.key}, ${d.data.y}${d.data.y === 2026 ? " (Jan to Nov)" : ""}</b>${f1((d[1] - d[0]) * 100)}% of module exports<br>${fGW(d.data[layer.key])}`))
          .on("pointermove", move).on("pointerleave", hide)
          .transition().duration(anim ? 800 : 0).delay((d, i) => i * 60 + li * 40).attr("y", d => y(d[1])).attr("height", d => Math.max(0, y(d[0]) - y(d[1])));
        // direct label for Europe's share
        if (layer.key === "Europe" && !small) layer.forEach(d => { const v = d[1] - d[0]; if (v > .1) svg.append("text").attr("x", x(d.data.y) + x.bandwidth() / 2).attr("y", y(d[1]) + 15).attr("text-anchor", "middle").style("fill", "#fff").style("font-size", "11px").attr("class", "val").text(f0(v * 100) + "%"); });
      });
      d3.select(el).append("p").attr("class", "note").text("* 2026 covers January to November.");
    });

    /* ================= 5. price per watt ================= */
    chart("sPrice", (el, W, anim) => {
      legend(el, [["Modules, average export price", K.green, true], ["Cells, average export price", K.black, true]]);
      const dates = M.map(m => new Date(m + "-01"));
      const left = 50, top = 14, H = Math.min(320, Math.max(240, W * 0.42)), svg = svgOf(el, W, H);
      const x = d3.scaleTime().domain(d3.extent(dates)).range([left, W - 14]);
      const y = d3.scaleLinear().domain([0, 0.42]).range([H - 26, top]);
      svg.append("g").attr("class", "grid").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - 14 - left)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(v => "$" + d3.format(".2f")(v)));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 26})`).call(d3.axisBottom(x).ticks(W < 560 ? 5 : 10).tickFormat(d3.timeFormat("%Y")));
      const ln = d3.line().defined(v => v != null).x((v, i) => x(dates[i])).y(v => y(v)).curve(d3.curveMonotoneX);
      const pm = svg.append("path").datum(D.price.p).attr("d", ln).attr("fill", "none").attr("stroke", K.green).attr("stroke-width", 2.4);
      const pc = svg.append("path").datum(D.price.c).attr("d", ln).attr("fill", "none").attr("stroke", K.black).attr("stroke-width", 1.8);
      drawLine(pm, anim); drawLine(pc, anim);
      const ann = (i, t, dy) => { const v = D.price.p[i]; svg.append("circle").attr("cx", x(dates[i])).attr("cy", y(v)).attr("r", 4).attr("fill", K.green).attr("stroke", "#fff").attr("stroke-width", 1.5); svg.append("text").attr("class", "val").attr("x", x(dates[i])).attr("y", y(v) + dy).attr("text-anchor", i ? "middle" : "start").style("font-size", "12px").text(t); };
      ann(0, "$0.38/W", -10);
      const iMin = D.price.p.indexOf(d3.min(D.price.p.filter(v => v)));
      ann(iMin, "$" + d3.format(".2f")(D.price.p[iMin]) + "/W", -12);
      const cross = svg.append("line").attr("y1", top).attr("y2", H - 26).attr("stroke", K.grey).style("display", "none");
      svg.append("rect").attr("x", left).attr("y", top).attr("width", W - 14 - left).attr("height", H - 26 - top).attr("fill", "transparent").attr("class", "hot")
        .on("pointermove", e => { const i = Math.max(0, Math.min(M.length - 1, d3.bisectCenter(dates, x.invert(d3.pointer(e)[0])))); cross.style("display", null).attr("x1", x(dates[i])).attr("x2", x(dates[i]));
          show(e, `<b>${d3.timeFormat("%B %Y")(dates[i])}</b>Modules: $${d3.format(".3f")(D.price.p[i])}/W${D.price.c[i] ? `<br>Cells: $${d3.format(".3f")(D.price.c[i])}/W` : ""}`); })
        .on("pointerleave", () => { cross.style("display", "none"); hide(); });
    });

    /* ================= 6. annual volume by product ================= */
    const PR = [["p", "Modules", K.green], ["c", "Cells", K.dark], ["w", "Wafers", K.black]];
    chart("sVolume", (el, W, anim) => {
      legend(el, PR.map(p => [p[1], p[2]]));
      const rows = YRS.map(y => { const o = { y }; PR.forEach(([k]) => o[k] = d3.sum(C, c => (c.yr[k][y] || [0])[0])); return o; });
      const small = W < 560, left = 50, top = 16, H = small ? 280 : 330, svg = svgOf(el, W, H);
      const x0 = d3.scaleBand().domain(YRS).range([left, W - 4]).padding(0.14);
      const x1 = d3.scaleBand().domain(PR.map(p => p[0])).range([0, x0.bandwidth()]).padding(0.08);
      const y = d3.scaleLinear().domain([0, 260000]).range([H - 24, top]);
      svg.append("g").attr("class", "grid").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - 4 - left)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(v => v / 1000 + " GW"));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 24})`).call(d3.axisBottom(x0).tickFormat(yLab));
      rows.forEach((r, i) => PR.forEach(([k, n, col]) => {
        if (!r[k]) return;
        svg.append("rect").attr("class", "hot").attr("x", x0(r.y) + x1(k)).attr("width", x1.bandwidth()).attr("fill", col).attr("rx", 2)
          .attr("y", anim ? y(0) : y(r[k])).attr("height", anim ? 0 : y(0) - y(r[k]))
          .on("pointerenter", e => show(e, `<b>${n}, ${r.y}${r.y === 2026 ? " (Jan to Nov)" : ""}</b>${fGW(r[k])}`)).on("pointermove", move).on("pointerleave", hide)
          .transition().duration(anim ? 800 : 0).delay(i * 70).attr("y", y(r[k])).attr("height", y(0) - y(r[k]));
      }));
      d3.select(el).append("p").attr("class", "note").text("Cells and wafers are reported from 2022. * 2026 covers January to November.");
    });

    /* ================= 7. who buys cells and wafers ================= */
    chart("sParts", (el, W, anim) => {
      legend(el, PR.map(p => [p[1], p[2]]));
      const sum = (c, k) => d3.sum(Object.entries(c.yr[k]).filter(([y]) => +y >= 2022), ([, v]) => v[0]);
      const list = C.map(c => ({ c, p: sum(c, "p"), cw: sum(c, "c") + sum(c, "w"), cc: sum(c, "c"), ww: sum(c, "w") })).sort((a, b) => b.cw - a.cw).slice(0, 10);
      const small = W < 560, left = small ? 86 : 110, rowH = 30, top = 4, H = top + list.length * rowH + 26, svg = svgOf(el, W, H);
      const x = d3.scaleLinear().domain([0, d3.max(list, o => o.cc + o.ww + o.p)]).range([left, W - (small ? 56 : 120)]);
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).ticks(small ? 3 : 6).tickFormat(v => v / 1000 + " GW"));
      list.forEach((o, i) => {
        const yy = top + i * rowH, g = svg.append("g").attr("transform", `translate(0,${yy})`).attr("class", "hot");
        g.append("text").attr("x", left - 8).attr("y", rowH / 2).attr("dy", ".35em").attr("text-anchor", "end").style("font-size", "12px").text(nm(o.c.n));
        let x0 = 0;
        [["c", o.cc, K.dark], ["w", o.ww, K.black], ["p", o.p, K.green]].forEach(([k, v, col], j) => {
          g.append("rect").attr("x", x(x0)).attr("y", 6).attr("height", rowH - 12).attr("fill", col).attr("stroke", "#fff").attr("stroke-width", 1)
            .attr("width", anim ? 0 : x(v) - x(0)).transition().duration(anim ? 700 : 0).delay(i * 50 + j * 150).attr("width", x(v) - x(0));
          x0 += v;
        });
        g.append("text").attr("class", "val").attr("x", x(x0) + 6).attr("y", rowH / 2).attr("dy", ".35em").style("font-size", "11.5px").text(f0(o.cw / (o.cw + o.p) * 100) + "% parts");
        g.append("rect").attr("width", W).attr("height", rowH).attr("fill", "transparent")
          .on("pointerenter", e => show(e, `<b>${o.c.n}</b>2022 to Nov 2026<br>Cells ${fGW(o.cc)} &middot; Wafers ${fGW(o.ww)}<br>Finished modules ${fGW(o.p)}`)).on("pointermove", move).on("pointerleave", hide);
      });
      d3.select(el).append("p").attr("class", "note").text("Top ten buyers of cells and wafers, 2022 to November 2026. The label is the share of each country's purchases that were parts rather than finished modules.");
    });

    /* ================= 8. fastest-growing markets ================= */
    chart("sRise", (el, W, anim) => {
      legend(el, [["2023", K.grey], ["Latest 12 months (Dec 2025 to Nov 2026)", K.green]]);
      const i23 = M.indexOf("2023-01"), iL = M.length - 12;
      const list = C.map(c => ({ c, a: d3.sum(c.m.slice(i23, i23 + 12)), b: d3.sum(c.m.slice(iL)) })).filter(o => o.b > 1500 && o.a > 50)
        .map(o => Object.assign(o, { g: o.b / o.a })).sort((p, q) => q.g - p.g).slice(0, 14);
      const small = W < 560, left = small ? 86 : 120, rowH = 28, top = 4, H = top + list.length * rowH + 26, svg = svgOf(el, W, H);
      const x = d3.scaleLog().domain([50, 15000]).range([left, W - (small ? 50 : 70)]);
      svg.append("g").attr("class", "grid").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).tickValues([100, 300, 1000, 3000, 10000]).tickSize(-(H - 22 - top)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).tickValues(small ? [100, 1000, 10000] : [100, 300, 1000, 3000, 10000]).tickFormat(v => v >= 1000 ? v / 1000 + " GW" : v + " MW"));
      list.forEach((o, i) => {
        const yy = top + i * rowH + rowH / 2, g = svg.append("g").attr("class", "hot");
        g.append("text").attr("x", left - 8).attr("y", yy).attr("dy", ".35em").attr("text-anchor", "end").style("font-size", "12px").text(nm(o.c.n));
        g.append("line").attr("x1", x(o.a)).attr("x2", anim ? x(o.a) : x(o.b)).attr("y1", yy).attr("y2", yy).attr("stroke", RC[o.c.r]).attr("stroke-width", 2.5)
          .transition().duration(anim ? 800 : 0).delay(i * 50).attr("x2", x(o.b));
        g.append("circle").attr("cx", x(o.a)).attr("cy", yy).attr("r", 5).attr("fill", K.grey);
        g.append("circle").attr("cx", anim ? x(o.a) : x(o.b)).attr("cy", yy).attr("r", 5.5).attr("fill", K.green).attr("stroke", "#fff").attr("stroke-width", 1.5)
          .transition().duration(anim ? 800 : 0).delay(i * 50).attr("cx", x(o.b));
        g.append("text").attr("class", "val").attr("x", W).attr("text-anchor", "end").attr("y", yy).attr("dy", ".35em").style("font-size", "11.5px").text("x" + (o.g >= 10 ? f0(o.g) : f1(o.g)));
        g.append("rect").attr("x", 0).attr("y", yy - rowH / 2).attr("width", W).attr("height", rowH).attr("fill", "transparent")
          .on("pointerenter", e => show(e, `<b>${o.c.n}</b>${o.c.r}<br>2023: ${fGW(o.a)}<br>Latest 12 months: ${fGW(o.b)}<br>${f1(o.g)} times larger`)).on("pointermove", move).on("pointerleave", hide);
      });
      d3.select(el).append("p").attr("class", "note").text("Markets above 1.5 GW in the latest twelve months, on a log scale. The line colour shows the region.");
    });
  }).catch(err => console.error("solar data", err));
})();
