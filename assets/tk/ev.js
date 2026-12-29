/* Tikhala portfolio · EV project charts (needs D3 v7 and site.js)
   The three charts of the Illustrator dashboard, rebuilt in its own colours:
   A. market share donut, B. purchase drivers bars, C. chargers above / price below.
   Every chart redraws to fit its box and animates in when it scrolls into view. */
(function () {
  if (typeof d3 === "undefined") return;
  const reduce = window.TK && TK.reduce;
  const C = { green: "#45bd7f", slate: "#56647f", navy: "#222546", grey: "#c4c4c4", ink: "#2c2a2b", mute: "#6b6b6b", line: "#e4e4e4" };

  const css = document.createElement("style");
  css.textContent = `
  .evviz { margin: 1.4rem 0 2.2rem; position: relative; }
  .evviz svg { display: block; width: 100%; overflow: visible; font-family: var(--f-text); }
  .evviz text { fill: ${C.ink}; font-size: 13px; }
  .evviz .mute { fill: ${C.mute}; font-size: 12px; }
  .evviz .val { font-family: var(--f-display); font-weight: 700; }
  .evviz .in { fill: #fff; font-family: var(--f-display); font-weight: 700; }
  .evviz .grid line { stroke: ${C.line}; stroke-dasharray: 3 4; }
  .evviz .grid path, .evviz .axis path { display: none; }
  .evviz .axis line { stroke: #bbb; }
  .evviz .axis text { fill: ${C.mute}; font-size: 11px; }
  .evviz .col { cursor: pointer; }
  .evviz .col.dim { opacity: .35; }
  .evviz .seg { cursor: pointer; transition: opacity .2s; }
  .evviz .seg.dim { opacity: .35; }
  .evviz .legend { display: flex; flex-wrap: wrap; gap: .4rem 1.4rem; font-size: var(--t-xs); color: ${C.mute}; margin: 0 0 .6rem; }
  .evviz .legend i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: .45em; vertical-align: -1px; }
  .evviz .bar-row { cursor: default; }
  .evviz .bar-row:hover rect { opacity: .85; }
  .evviz figcaption { font-size: var(--t-xs); color: ${C.mute}; margin-top: .6rem; }
  .article figure.evviz { margin: 1.4rem 0 2.2rem; }
  .plain { background: none !important; }`;
  document.head.appendChild(css);

  const tip = window.TK && TK.tip;
  const fmtK = v => v >= 1000 ? d3.format(",.1~f")(v / 1000) + "K" : d3.format(",")(v);

  // draws when first seen, redraws on resize
  function chart(el, draw) {
    if (!el) return;
    let seen = false, w0 = 0;
    const run = anim => { el.querySelectorAll("svg, .legend").forEach(n => n.remove()); draw(el, el.getBoundingClientRect().width, anim && !reduce); };
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { seen = true; o.disconnect(); run(true); } }, { threshold: 0.25 }).observe(el);
    new ResizeObserver(() => { const w = el.getBoundingClientRect().width; if (seen && Math.abs(w - w0) > 4) { w0 = w; run(false); } }).observe(el);
  }

  /* ---------- A. market share donut ---------- */
  const MARKET = [
    { k: "Battery Electric Vehicle (BEV)", short: "BEV", v: 64.5, c: C.green },
    { k: "Plug-in Hybrid (PHEV)", short: "PHEV", v: 28.7, c: C.slate },
    { k: "Fuel Cell (FCEV)", short: "FCEV", v: 6.7, c: C.navy }
  ];
  chart(document.getElementById("evDonut"), (el, W, anim) => {
    const small = W < 560;
    const R = Math.min(small ? W / 2 - 8 : 170, 190), H = R * 2 + 20;
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
    const cx = small ? W / 2 : R + 10, g = svg.append("g").attr("transform", `translate(${cx},${R + 10})`);
    const pie = d3.pie().value(d => d.v).sort(null).startAngle(-Math.PI * 0.38).endAngle(Math.PI * 1.62).padAngle(0.012);
    const arc = d3.arc().innerRadius(R * 0.48).outerRadius(R), arcH = d3.arc().innerRadius(R * 0.48).outerRadius(R + 8);
    const arcs = pie(MARKET);
    const p = g.selectAll("path").data(arcs).join("path").attr("class", "seg").attr("fill", d => d.data.c)
      .on("pointerenter", function (e, d) { d3.select(this).transition().duration(200).attr("d", arcH); p.classed("dim", o => o !== d); tip && tip.show(`<b>${d.data.k}</b>${d.data.v}% of the EV market, 2025 to 2026`, e); })
      .on("pointermove", e => tip && tip.move(e))
      .on("pointerleave", function () { d3.select(this).transition().duration(200).attr("d", arc); p.classed("dim", false); tip && tip.hide(); });
    if (anim) p.transition().duration(1100).ease(d3.easeCubicOut).attrTween("d", d => { const i = d3.interpolate({ startAngle: d.startAngle, endAngle: d.startAngle }, d); return t => arc(i(t)); });
    else p.attr("d", arc);
    // values inside the ring
    g.selectAll("text.in").data(arcs).join("text").attr("class", "in").attr("text-anchor", "middle").attr("dy", ".35em")
      .attr("transform", d => `translate(${d3.arc().innerRadius(R * 0.74).outerRadius(R * 0.74).centroid(d)})`)
      .style("font-size", d => d.data.v < 10 ? "12px" : "16px").text(d => d.data.v + "%")
      .style("opacity", anim ? 0 : 1).transition().delay(anim ? 900 : 0).duration(300).style("opacity", 1);
    g.append("text").attr("class", "val").attr("text-anchor", "middle").attr("dy", "-.1em").style("font-size", R > 120 ? "28px" : "20px").attr("fill", C.green).text("+18.4%");
    g.append("text").attr("class", "mute").attr("text-anchor", "middle").attr("dy", "1.4em").text("BEVs, year on year");
    // labels: beside the ring on wide screens, a legend under it on phones
    if (small) {
      svg.attr("height", H + 90).attr("viewBox", `0 0 ${W} ${H + 90}`);
      const lg = svg.append("g").attr("transform", `translate(${W / 2 - 110},${H + 12})`);
      MARKET.forEach((d, i) => {
        const r = lg.append("g").attr("transform", `translate(0,${i * 24})`);
        r.append("rect").attr("width", 12).attr("height", 12).attr("rx", 3).attr("y", -10).attr("fill", d.c);
        r.append("text").attr("x", 20).text(`${d.k}, ${d.v}%`);
      });
    } else {
      const lx = cx + R + 40;
      MARKET.forEach((d, i) => {
        const y = R * 0.45 + i * 64;
        const r = svg.append("g").attr("transform", `translate(${lx},${y})`);
        r.append("rect").attr("width", 14).attr("height", 14).attr("rx", 3).attr("y", -12).attr("fill", d.c);
        r.append("text").attr("x", 24).attr("class", "val").style("font-size", "22px").text(d.v + "%");
        r.append("text").attr("x", 24).attr("y", 22).attr("class", "mute").text(d.k);
      });
    }
  });

  /* ---------- B. purchase drivers ---------- */
  const DRIVERS = [
    { k: "Fuel cost savings", n: 1420, p: 78.5 },
    { k: "Environmental concerns", n: 1160, p: 64.1 },
    { k: "Government tax rebates", n: 762, p: 42.1 },
    { k: "Vehicle performance", n: 561, p: 31.0 },
    { k: "Home charging convenience", n: 488, p: 27.0 }
  ];
  chart(document.getElementById("evDrivers"), (el, W, anim) => {
    const small = W < 560, left = small ? 0 : 190, rowH = small ? 54 : 40, top = 6;
    const H = top + DRIVERS.length * rowH + 34;
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
    const x = d3.scaleLinear().domain([0, 1750]).range([left, W - (small ? 70 : 96)]);
    svg.append("g").attr("class", "grid").attr("transform", `translate(0,${H - 28})`)
      .call(d3.axisBottom(x).ticks(small ? 4 : 7).tickSize(-(H - 28 - top)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 28})`).call(d3.axisBottom(x).ticks(small ? 4 : 7).tickSize(4).tickFormat(d3.format(",")));
    svg.append("text").attr("class", "mute").attr("x", (x.range()[0] + x.range()[1]) / 2).attr("y", H).attr("text-anchor", "middle").text("Number of surveyed users");
    const bh = small ? 18 : 22;
    const row = svg.selectAll("g.bar-row").data(DRIVERS).join("g").attr("class", "bar-row")
      .attr("transform", (d, i) => `translate(0,${top + i * rowH + (small ? 20 : (rowH - bh) / 2)})`);
    row.append("text").attr("x", small ? 0 : left - 12).attr("y", small ? -6 : bh / 2).attr("dy", small ? 0 : ".35em")
      .attr("text-anchor", small ? "start" : "end").text(d => d.k);
    const r = row.append("rect").attr("x", x(0)).attr("height", bh).attr("rx", 3).attr("fill", (d, i) => i === 0 ? C.green : C.grey)
      .attr("width", anim ? 0 : d => x(d.n) - x(0));
    const v = row.append("text").attr("class", "val").attr("y", bh / 2).attr("dy", ".35em").style("font-size", "12px")
      .attr("x", d => x(d.n) + 8).text(d => `${d3.format(",")(d.n)} (${d.p.toFixed(1)}%)`);
    row.on("pointerenter", (e, d) => tip && tip.show(`<b>${d.k}</b>${d3.format(",")(d.n)} surveyed users, ${d.p.toFixed(1)}%`, e))
      .on("pointermove", e => tip && tip.move(e)).on("pointerleave", () => tip && tip.hide());
    if (anim) {
      r.transition().duration(900).delay((d, i) => i * 90).ease(d3.easeCubicOut).attr("width", d => x(d.n) - x(0));
      v.style("opacity", 0).transition().delay((d, i) => 600 + i * 90).duration(300).style("opacity", 1);
    }
  });

  /* ---------- C. chargers above, price below ---------- */
  const REGIONS = [
    { k: "North America", std: 128500, fast: 42800, cost: 0.34 },
    { k: "Europe", std: 245100, fast: 68400, cost: 0.41 },
    { k: "Asia-Pacific", std: 380000, fast: 112000, cost: 0.22 },
    { k: "Latin America", std: 18200, fast: 6500, cost: 0.29 }
  ];
  REGIONS.forEach(d => d.total = d.std + d.fast);
  chart(document.getElementById("evRegions"), (el, W, anim) => {
    const small = W < 560;
    const lg = d3.select(el).insert("div", ":first-child").attr("class", "legend");
    [["Standard chargers", C.slate], ["Fast chargers", C.navy], ["Average cost, USD per kWh", C.green]].forEach(([t, c]) =>
      lg.append("span").html(`<i style="background:${c}"></i>${t}`));
    const left = small ? 40 : 52, topH = small ? 220 : 280, mid = 40, botH = small ? 170 : 210, H = topH + mid + botH + 26;
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
    const x = d3.scaleBand().domain(REGIONS.map(d => d.k)).range([left, W]).paddingInner(small ? 0.28 : 0.38).paddingOuter(0.2);
    const yT = d3.scaleLinear().domain([0, 500000]).range([topH, 8]);
    const yB = d3.scaleLinear().domain([0, 0.5]).range([topH + mid, topH + mid + botH]);
    svg.append("g").attr("class", "grid").call(g => g.attr("transform", `translate(${left},0)`).call(d3.axisLeft(yT).ticks(5).tickSize(-(W - left)).tickFormat("")));
    svg.append("g").attr("class", "grid").call(g => g.attr("transform", `translate(${left},0)`).call(d3.axisLeft(yB).ticks(5).tickSize(-(W - left)).tickFormat("")));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${left},0)`).call(d3.axisLeft(yT).ticks(5).tickSize(4).tickFormat(v => v ? fmtK(v) : "0"));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${left},0)`).call(d3.axisLeft(yB).ticks(5).tickSize(4).tickFormat(v => "$" + v.toFixed(1)));
    svg.append("line").attr("x1", left).attr("x2", W).attr("y1", topH).attr("y2", topH).attr("stroke", "#999");
    svg.append("line").attr("x1", left).attr("x2", W).attr("y1", topH + mid).attr("y2", topH + mid).attr("stroke", "#999");
    svg.append("text").attr("class", "mute").attr("x", left).attr("y", H - 4).text("Chargers above the line, average cost below it");

    const bw = x.bandwidth(), dur = anim ? 900 : 0;
    const col = svg.selectAll("g.col").data(REGIONS).join("g").attr("class", "col").attr("transform", d => `translate(${x(d.k)},0)`);
    // stacked chargers: fast at the bottom, standard on top
    const fast = col.append("rect").attr("width", bw).attr("fill", C.navy).attr("y", topH).attr("height", 0);
    const std = col.append("rect").attr("width", bw).attr("fill", C.slate).attr("y", topH).attr("height", 0);
    const cost = col.append("rect").attr("width", bw).attr("fill", C.green).attr("y", topH + mid).attr("height", 0);
    const t = sel => anim ? sel.transition().duration(dur).delay((d, i) => i * 120).ease(d3.easeCubicOut) : sel;
    t(fast).attr("y", d => yT(d.fast)).attr("height", d => topH - yT(d.fast));
    t(std).attr("y", d => yT(d.total)).attr("height", d => yT(d.fast) - yT(d.total));
    t(cost).attr("height", d => yB(d.cost) - yB(0));
    col.append("text").attr("class", "val").attr("x", bw / 2).attr("y", d => yT(d.total) - 8).attr("text-anchor", "middle").style("font-size", small ? "11px" : "13px").text(d => fmtK(d.total));
    col.append("text").attr("class", "val").attr("x", bw / 2).attr("y", d => yB(d.cost) + 18).attr("text-anchor", "middle").style("font-size", small ? "11px" : "13px").text(d => "$" + d.cost.toFixed(2));
    col.append("text").attr("x", bw / 2).attr("y", topH + mid / 2).attr("dy", ".35em").attr("text-anchor", "middle")
      .style("font-family", "var(--f-display)").style("font-weight", 700).style("font-size", small ? "10.5px" : "13px")
      .text(d => small ? d.k.replace("North America", "N. America").replace("Latin America", "Lat. America") : d.k);
    if (anim) col.selectAll("text.val").style("opacity", 0).transition().delay(dur).duration(300).style("opacity", 1);
    // a full-height hover target per region
    col.append("rect").attr("x", -x.step() * x.paddingInner() / 2).attr("width", x.step()).attr("y", 0).attr("height", topH + mid + botH).attr("fill", "transparent")
      .on("pointerenter", (e, d) => {
        col.classed("dim", o => o !== d);
        tip && tip.show(`<b>${d.k}</b>${d3.format(",")(d.total)} public chargers<br>${d3.format(",")(d.std)} standard, ${d3.format(",")(d.fast)} fast<br>Average cost $${d.cost.toFixed(2)} per kWh`, e);
      })
      .on("pointermove", e => tip && tip.move(e))
      .on("pointerleave", () => { col.classed("dim", false); tip && tip.hide(); });
  });
})();
