/* Tikhala portfolio · Tual 20 kV microgrid study (needs D3 v7 and site.js)
   Charts built from the project's Excel data (assets/tk/tual.json) and the
   report's result tables. Palette: greens, greys and black.
   Every chart fits its box, redraws on resize and animates in once. */
(function () {
  if (typeof d3 === "undefined") return;
  const reduce = window.TK && TK.reduce;
  const tip = window.TK && TK.tip;
  const K = { black: "#0b0b0b", dark: "#00552a", green: "#00a14b", mid: "#4cc07f", light: "#a8e0bc", pale: "#e6f5ec", grey: "#9b9b9b", lgrey: "#d9d9d9", ink: "#1a1a1a", mute: "#666" };
  const FEED = [
    { k: "EX", name: "Ekspress" }, { k: "LGR", name: "Langgur" }, { k: "DNR", name: "Danar" },
    { k: "DBT", name: "Debut" }, { k: "NGLF", name: "Ngilngof" }
  ];

  const css = document.createElement("style");
  css.textContent = `
  .tviz { margin: 1.3rem 0 2rem; position: relative; }
  .tviz svg { display: block; width: 100%; overflow: visible; font-family: var(--f-text); }
  .tviz text { fill: ${K.ink}; font-size: 12px; }
  .tviz .mute { fill: ${K.mute}; font-size: 11.5px; }
  .tviz .val { font-family: var(--f-display); font-weight: 700; }
  .tviz .ttl { font-family: var(--f-display); font-weight: 700; font-size: 13px; }
  .tviz .axis path { display: none; }
  .tviz .axis line { stroke: #c8c8c8; }
  .tviz .axis text { fill: ${K.mute}; font-size: 11px; }
  .tviz .grid line { stroke: #ececec; }
  .tviz .grid path { display: none; }
  .tviz .legend { display: flex; flex-wrap: wrap; gap: .35rem 1.2rem; font-size: var(--t-xs); color: ${K.mute}; margin: 0 0 .7rem; }
  .tviz .legend i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: .45em; vertical-align: -1px; }
  .tviz .legend i.ln { height: 3px; border-radius: 2px; vertical-align: 3px; width: 18px; }
  .tviz .ctl { display: inline-flex; gap: .3rem; margin: 0 0 .8rem; flex-wrap: wrap; }
  .tviz .ctl button { font: 600 var(--t-xs) var(--f-display); border: 1px solid #cfcfcf; background: #fff; color: ${K.ink}; border-radius: 999px; padding: .45em 1em; cursor: pointer; transition: background .2s, color .2s, border-color .2s; }
  .tviz .ctl button[aria-pressed="true"] { background: ${K.black}; color: #fff; border-color: ${K.black}; }
  .tviz .ctl button:hover { border-color: ${K.green}; color: ${K.green}; }
  .tviz .ctl button[aria-pressed="true"]:hover { color: #fff; background: ${K.green}; border-color: ${K.green}; }
  .tviz .note { font-size: var(--t-xs); color: ${K.mute}; margin: .5rem 0 0; }
  .tviz .hot { cursor: pointer; }
  .shot { margin: 1.4rem 0 2rem; }
  .shot img { width: 100%; border: 1px solid #e3e3e3; border-radius: 8px; background: #fafafa; }
  .shot figcaption { font-size: var(--t-xs); color: ${K.mute}; margin-top: .5rem; }
  .shots2, .shots3 { display: grid; gap: 1rem; margin: 1.4rem 0 2rem; }
  .shots2 { grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
  .shots3 { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
  .shots2 .shot, .shots3 .shot { margin: 0; }
  .article .source { font-size: var(--t-sm); color: ${K.mute}; border-top: 1px solid #e6e6e6; padding-top: 1.2rem; margin-top: 2.6rem; }
  .article sub { font-size: .72em; }`;
  document.head.appendChild(css);

  function chart(id, draw) {
    const el = document.getElementById(id);
    if (!el) return;
    let seen = false, w0 = 0;
    const run = anim => { el.innerHTML = ""; draw(el, Math.max(280, el.getBoundingClientRect().width), anim && !reduce); };
    el._redraw = () => run(false);
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { seen = true; o.disconnect(); run(true); } }, { threshold: 0.2 }).observe(el);
    new ResizeObserver(() => { const w = el.getBoundingClientRect().width; if (seen && Math.abs(w - w0) > 4) { w0 = w; run(false); } }).observe(el);
  }
  const legend = (el, items) => {
    const lg = d3.select(el).append("div").attr("class", "legend");
    items.forEach(([t, c, ln]) => lg.append("span").html(`<i class="${ln ? "ln" : ""}" style="background:${c}"></i>${t}`));
  };
  const svgOf = (el, W, H) => d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
  const show = (e, h) => tip && tip.show(h, e), move = e => tip && tip.move(e), hide = () => tip && tip.hide();
  const f1 = d3.format(",.1f"), f0 = d3.format(",.0f"), f2 = d3.format(".2f"), f3 = d3.format(".3f");

  /* ============ 1. the generating fleet (Electrical Data Kab. Malra) ============ */
  const UNITS = [
    ["PLTD Langgur (PLN)", "Caterpillar 3516", 2017, 1420, 1100, "Standby"],
    ["PLTD Langgur (PLN)", "Caterpillar 3516", 2017, 1420, 1100, "Running"],
    ["PLTD Langgur (PLN)", "Caterpillar 3606", 1997, 1420, 900, "Running"],
    ["PLTD Langgur (PLN)", "MTU 18V2000 G65", 2003, 720, 600, "Standby"],
    ["PLTD Langgur (PLN)", "MTU 18V2000 G65", 2003, 720, 400, "Standby"],
    ["PLTD Langgur (PLN)", "MTU 18V2000 G63", 2004, 700, 0, "Fault"],
    ["PLTD Langgur (PLN)", "MTU 18V2000 G62", 2003, 700, 650, "Running"],
    ["PLTD Langgur (PLN)", "Komatsu SAA12V140", 2005, 720, 550, "Standby"],
    ["Sewatama (rental)", "Caterpillar 3516", 2005, 1500, 1000, "Running"],
    ["Sewatama (rental)", "Caterpillar 3516", 2005, 1500, 1000, "Running"],
    ["Sewatama (rental)", "Caterpillar 3516", 2005, 1500, 1000, "Running"],
    ["Sewatama (rental)", "Caterpillar 3516", 2005, 1500, 0, "Fault"],
    ["Sewatama (rental)", "Caterpillar 3516", 2005, 1500, 1000, "Running"],
    ["Aggreko (rental)", "Cummins KTA50 G3", 2011, 1500, 850, "Running"],
    ["Aggreko (rental)", "Cummins KTA50 G4", 2011, 1500, 850, "Running"],
    ["Aggreko (rental)", "Cummins KTA50 G5", 2011, 1500, 850, "Standby"],
    ["Aggreko (rental)", "Cummins KTA50 G6", 2011, 1500, 850, "Running"]
  ].map(([plant, model, year, inst, cap, status], i) => ({ plant, model, year, inst, cap, status, i }));
  const STC = { Running: K.green, Standby: K.dark, Fault: K.black };
  chart("tFleet", (el, W, anim) => {
    legend(el, [["Can deliver now, running", K.green], ["Can deliver now, on standby", K.dark], ["Nameplate rating", K.lgrey], ["Out on a fault", K.black]]);
    const small = W < 600, rowH = small ? 17 : 19, groups = d3.groups(UNITS, d => d.plant);
    const gap = 26, top = 6, H = top + UNITS.length * rowH + groups.length * gap + 26;
    const left = small ? 118 : 170, svg = svgOf(el, W, H);
    const x = d3.scaleLinear().domain([0, 1600]).range([left, W - (small ? 44 : 60)]);
    svg.append("g").attr("class", "grid").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).ticks(small ? 4 : 8).tickSize(-(H - 22 - top)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).ticks(small ? 4 : 8).tickFormat(d => d ? d3.format(",")(d) + " kW" : "0"));
    let y = top;
    groups.forEach(([plant, list]) => {
      const tot = d3.sum(list, d => d.inst), cap = d3.sum(list, d => d.cap);
      svg.append("text").attr("class", "ttl").attr("x", 0).attr("y", y + 12).text(plant);
      svg.append("text").attr("class", "mute").attr("x", W).attr("text-anchor", "end").attr("y", y + 12).text(`${f1(cap / 1000)} of ${f1(tot / 1000)} MW`);
      y += 20;
      list.forEach(d => {
        const g = svg.append("g").attr("transform", `translate(0,${y})`).attr("class", "hot");
        g.append("text").attr("x", left - 8).attr("y", rowH / 2).attr("dy", ".35em").attr("text-anchor", "end").attr("class", "mute").text(small ? d.model.replace("Caterpillar", "Cat").replace("Cummins ", "").replace("18V2000 ", "") : d.model);
        g.append("rect").attr("x", x(0)).attr("y", 2).attr("height", rowH - 5).attr("rx", 2).attr("fill", K.lgrey).attr("width", anim ? 0 : x(d.inst) - x(0))
          .transition().duration(anim ? 700 : 0).delay(d.i * 35).attr("width", x(d.inst) - x(0));
        g.append("rect").attr("x", x(0)).attr("y", 2).attr("height", rowH - 5).attr("rx", 2).attr("fill", d.cap ? STC[d.status] : K.black)
          .attr("width", anim ? 0 : d.cap ? x(d.cap) - x(0) : 4).transition().duration(anim ? 800 : 0).delay(300 + d.i * 35).attr("width", d.cap ? x(d.cap) - x(0) : 4);
        if (!d.cap) g.append("text").attr("x", x(0) + 10).attr("y", rowH / 2).attr("dy", ".35em").style("font-size", "11px").text("fault");
        g.append("rect").attr("x", 0).attr("width", W).attr("height", rowH).attr("fill", "transparent")
          .on("pointerenter", e => show(e, `<b>${d.model}</b>${d.plant}, in service since ${d.year}<br>Rated ${f0(d.inst)} kW, can deliver ${f0(d.cap)} kW<br>Status: ${d.status.toLowerCase()}`))
          .on("pointermove", move).on("pointerleave", hide);
        y += rowH;
      });
      y += gap - 20;
    });
  });

  /* load the Excel-derived data once, then draw everything that needs it */
  fetch("assets/tk/tual.json").then(r => r.json()).then(D => {
    const HRS = D.hours;
    const MW = d => d.tot / 1000;

    /* ============ 2. heatmap of June 2019, hour by day ============ */
    chart("tHeat", (el, W, anim) => {
      const small = W < 560, left = small ? 30 : 46, top = 18, cw = (W - left - 4) / 24, ch = Math.max(11, Math.min(18, cw * 0.72));
      const H = top + 30 * ch + 50, svg = svgOf(el, W, H);
      const c = d3.scaleSequential().domain([2.5, 9.1]).interpolator(d3.interpolateRgbBasis([K.pale, K.light, K.green, K.dark, K.black]));
      const hours = d3.range(1, 25);
      svg.selectAll("text.hx").data(hours.filter(h => small ? h % 3 === 0 : h % 2 === 0)).join("text").attr("class", "mute")
        .attr("x", h => left + (h - 0.5) * cw).attr("y", top - 6).attr("text-anchor", "middle").text(h => String(h).padStart(2, "0"));
      svg.selectAll("text.dy").data(d3.range(1, 31).filter(d => d % (small ? 3 : 2) === 1)).join("text").attr("class", "mute")
        .attr("x", left - 6).attr("y", d => top + (d - 0.5) * ch).attr("dy", ".35em").attr("text-anchor", "end").text(d => d);
      const cells = svg.append("g").selectAll("rect").data(HRS).join("rect")
        .attr("x", d => left + (d.h - 1) * cw + 0.5).attr("y", d => top + (d.day - 1) * ch + 0.5)
        .attr("width", Math.max(1, cw - 1)).attr("height", ch - 1).attr("rx", 1.5)
        .attr("fill", d => d.tot < 4000 && d.day === 22 && d.h >= 10 && d.h <= 15 ? "#fff" : c(MW(d)))
        .attr("stroke", d => d.day === 22 && d.h >= 10 && d.h <= 15 ? "#bbb" : "none").attr("stroke-dasharray", "2 2")
        .attr("class", "hot")
        .on("pointerenter", function (e, d) {
          d3.select(this).attr("stroke", K.black).attr("stroke-dasharray", null).attr("stroke-width", 1.5);
          show(e, `<b>${d.day} June 2019, ${String(d.h).padStart(2, "0")}:00</b>${f2(MW(d))} MW generated<br>PLN ${f2(d.pln / 1000)} &middot; Sewatama ${f2(d.sew / 1000)} &middot; Aggreko ${f2(d.agg / 1000)} MW<br>Units running: ${d.u_pln + d.u_sew + d.u_agg}${d.day === 22 && d.h >= 10 && d.h <= 15 ? "<br><b>Outage on four feeders</b>" : ""}`);
        })
        .on("pointermove", move).on("pointerleave", function (e, d) { d3.select(this).attr("stroke", d.day === 22 && d.h >= 10 && d.h <= 15 ? "#bbb" : "none").attr("stroke-dasharray", "2 2").attr("stroke-width", 1); hide(); });
      if (anim) cells.style("opacity", 0).transition().duration(400).delay(d => d.day * 28 + d.h * 6).style("opacity", 1);
      svg.append("text").attr("class", "mute").attr("x", left).attr("y", top + 30 * ch + 18).text("Hour of the day (each row is one day of June)");
      // colour key
      const kw = Math.min(220, W * 0.45), kx = W - kw - 4, ky = top + 30 * ch + 26;
      const gid = "tHeatGrad" + Math.round(Math.random() * 1e6), grad = svg.append("defs").append("linearGradient").attr("id", gid);
      d3.range(0, 1.01, 0.1).forEach(t => grad.append("stop").attr("offset", t).attr("stop-color", c(2.5 + t * 6.6)));
      svg.append("rect").attr("x", kx).attr("y", ky).attr("width", kw).attr("height", 9).attr("rx", 4).attr("fill", `url(#${gid})`);
      svg.append("text").attr("class", "mute").attr("x", kx).attr("y", ky + 22).text("2.5 MW");
      svg.append("text").attr("class", "mute").attr("x", kx + kw).attr("y", ky + 22).attr("text-anchor", "end").text("9.1 MW");
    });

    /* ============ 3. typical day per feeder: min-max band and mean ============ */
    chart("tFeeders", (el, W, anim) => {
      legend(el, [["Average current", K.dark, true], ["Lowest to highest at that hour", K.light]]);
      const small = W < 560, left = small ? 74 : 96, ph = small ? 58 : 66, gap = 10, top = 4;
      const H = top + FEED.length * (ph + gap) + 24, svg = svgOf(el, W, H);
      const x = d3.scaleLinear().domain([1, 24]).range([left, W - 46]);
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).ticks(small ? 6 : 12).tickFormat(h => String(h).padStart(2, "0") + ":00"));
      const marks = [];
      FEED.forEach((f, i) => {
        const data = D.typday[f.k], y0 = top + i * (ph + gap);
        const y = d3.scaleLinear().domain([0, d3.max(data, d => d.max) * 1.08]).range([y0 + ph, y0]);
        const g = svg.append("g");
        g.append("line").attr("x1", left).attr("x2", W - 46).attr("y1", y0 + ph).attr("y2", y0 + ph).attr("stroke", "#e2e2e2");
        g.append("text").attr("class", "ttl").attr("x", 0).attr("y", y0 + ph / 2 - 4).text(f.name);
        const pk = d3.max(data, d => d.mean);
        g.append("text").attr("class", "mute").attr("x", 0).attr("y", y0 + ph / 2 + 12).text(`peak avg ${f0(pk)} A`);
        const band = d3.area().x(d => x(d.h)).y0(d => y(d.min)).y1(d => y(d.max)).curve(d3.curveMonotoneX);
        const line = d3.line().x(d => x(d.h)).y(d => y(d.mean)).curve(d3.curveMonotoneX);
        g.append("path").datum(data).attr("d", band).attr("fill", K.light).attr("opacity", .75);
        const p = g.append("path").datum(data).attr("d", line).attr("fill", "none").attr("stroke", f.k === "EX" ? K.black : K.dark).attr("stroke-width", 2);
        if (anim) { const L = p.node().getTotalLength(); p.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().duration(1100).delay(i * 120).attr("stroke-dashoffset", 0); }
        const dot = g.append("circle").attr("r", 4).attr("fill", K.green).attr("stroke", "#fff").attr("stroke-width", 1.5).style("display", "none");
        const lab = g.append("text").attr("class", "val").style("font-size", "11px").style("display", "none");
        marks.push({ f, data, y, dot, lab });
      });
      const cross = svg.append("line").attr("y1", top).attr("y2", H - 22).attr("stroke", K.black).attr("stroke-dasharray", "3 3").style("display", "none");
      svg.append("rect").attr("x", left).attr("y", top).attr("width", W - 46 - left).attr("height", H - 22 - top).attr("fill", "transparent").attr("class", "hot")
        .on("pointermove", e => {
          const h = Math.max(1, Math.min(24, Math.round(x.invert(d3.pointer(e)[0])))), px = x(h);
          cross.style("display", null).attr("x1", px).attr("x2", px);
          let html = `<b>${String(h).padStart(2, "0")}:00, June 2019</b>`;
          marks.forEach(m => {
            const d = m.data.find(o => o.h === h);
            m.dot.style("display", null).attr("cx", px).attr("cy", m.y(d.mean));
            m.lab.style("display", null).attr("x", px + 8).attr("y", m.y(d.mean) - 6).text(f0(d.mean) + " A");
            html += `<br>${m.f.name}: ${f0(d.mean)} A (${f0(d.min)} to ${f0(d.max)})`;
          });
          show(e, html);
        })
        .on("pointerleave", () => { cross.style("display", "none"); marks.forEach(m => { m.dot.style("display", "none"); m.lab.style("display", "none"); }); hide(); });
    });

    /* ============ 4. load duration curve, 2019 and 2023 against capacity ============ */
    chart("tLdc", (el, W, anim) => {
      legend(el, [["June 2019, logged", K.green, true], ["Same hours scaled to 2023 (x1.331)", K.black, true], ["Available generation, 12.7 MW", K.grey, true]]);
      const left = 40, top = 10, H = Math.min(340, Math.max(240, W * 0.42)), svg = svgOf(el, W, H);
      const L19 = HRS.map(d => d.tot / 1000).filter(v => v > 0).sort((a, b) => b - a), L23 = L19.map(v => v * 1.331);
      const x = d3.scaleLinear().domain([0, L19.length]).range([left, W - 10]);
      const y = d3.scaleLinear().domain([0, 13.5]).range([H - 28, top]);
      svg.append("g").attr("class", "grid").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(6).tickSize(-(W - 10 - left)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(6).tickFormat(v => v + " MW"));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 28})`).call(d3.axisBottom(x).ticks(6).tickFormat(v => v + " h"));
      const ar = d3.area().x((d, i) => x(i)).y0(y(0)).y1(d => y(d)).curve(d3.curveStepAfter);
      const ln = d3.line().x((d, i) => x(i)).y(d => y(d)).curve(d3.curveStepAfter);
      svg.append("path").datum(L19).attr("d", ar).attr("fill", K.pale);
      const a = svg.append("path").datum(L19).attr("d", ln).attr("fill", "none").attr("stroke", K.green).attr("stroke-width", 2);
      const b = svg.append("path").datum(L23).attr("d", ln).attr("fill", "none").attr("stroke", K.black).attr("stroke-width", 1.6).attr("stroke-dasharray", "5 4");
      svg.append("line").attr("x1", left).attr("x2", W - 10).attr("y1", y(12.7)).attr("y2", y(12.7)).attr("stroke", K.grey).attr("stroke-width", 2);
      svg.append("text").attr("class", "mute").attr("x", W - 12).attr("y", y(12.7) - 6).attr("text-anchor", "end").text("12.7 MW available");
      if (anim) [a].forEach(p => { const L = p.node().getTotalLength(); p.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().duration(1200).attr("stroke-dashoffset", 0); });
      const cross = svg.append("line").attr("y1", top).attr("y2", H - 28).attr("stroke", K.black).attr("stroke-width", 1).style("display", "none");
      svg.append("rect").attr("x", left).attr("y", top).attr("width", W - 10 - left).attr("height", H - 28 - top).attr("fill", "transparent").attr("class", "hot")
        .on("pointermove", e => {
          const i = Math.max(0, Math.min(L19.length - 1, Math.round(x.invert(d3.pointer(e)[0]))));
          cross.style("display", null).attr("x1", x(i)).attr("x2", x(i));
          show(e, `<b>${i + 1} hours of June</b>at or above ${f2(L19[i])} MW in 2019<br>${f2(L23[i])} MW at 2023 load<br>Headroom in 2023: ${f2(12.7 - L23[i])} MW`);
        }).on("pointerleave", () => { cross.style("display", "none"); hide(); });
    });

    /* ============ 7. measured transformer loading by feeder (Pengukuran Tual 2019) ============ */
    chart("tSwarm", (el, W, anim) => {
      legend(el, [["Below 80% of rating", K.mid], ["80 to 100%", K.dark], ["Above rating", K.black]]);
      const tx = D.tx.filter(t => t.feeder !== "Kyur").map(t => Object.assign({}, t, { feeder: t.feeder === "Ohoitel" ? "Ekspress" : t.feeder }));
      const names = ["Ekspress", "Langgur", "Danar", "Debut", "Ngilngof"];
      const small = W < 560, left = small ? 66 : 90, band = small ? 64 : 76, top = 8, H = top + names.length * band + 30, svg = svgOf(el, W, H);
      const x = d3.scaleLinear().domain([0, 170]).range([left, W - 10]);
      const r = d3.scaleSqrt().domain([15, 400]).range([small ? 2.4 : 3, small ? 6.5 : 8.5]);
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 26})`).call(d3.axisBottom(x).ticks(small ? 5 : 9).tickFormat(v => v + "%"));
      [80, 100].forEach(v => {
        svg.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", top).attr("y2", H - 26).attr("stroke", v === 100 ? K.black : K.grey).attr("stroke-dasharray", v === 100 ? null : "4 4");
        svg.append("text").attr("class", "mute").attr("x", x(v) + 4).attr("y", top + 10).text(v === 100 ? "rating" : "80%");
      });
      names.forEach((n, i) => {
        const cy = top + i * band + band / 2;
        svg.append("text").attr("class", "ttl").attr("x", 0).attr("y", cy).attr("dy", ".35em").text(n);
        svg.append("line").attr("x1", left).attr("x2", W - 10).attr("y1", top + (i + 1) * band).attr("y2", top + (i + 1) * band).attr("stroke", "#f0f0f0");
      });
      const nodes = tx.map(t => ({ t, x: x(Math.min(t.pct, 168)), y: top + names.indexOf(t.feeder) * band + band / 2, r: r(t.kva) }));
      const sim = d3.forceSimulation(nodes).force("x", d3.forceX(d => x(Math.min(d.t.pct, 168))).strength(1))
        .force("y", d3.forceY(d => top + names.indexOf(d.t.feeder) * band + band / 2).strength(0.12))
        .force("c", d3.forceCollide(d => d.r + 0.8)).stop();
      for (let i = 0; i < 220; i++) sim.tick();
      nodes.forEach(d => { const c = top + names.indexOf(d.t.feeder) * band + band / 2; d.y = Math.max(c - band / 2 + d.r, Math.min(c + band / 2 - d.r, d.y)); });
      const col = p => p > 100 ? K.black : p >= 80 ? K.dark : K.mid;
      const dots = svg.append("g").selectAll("circle").data(nodes).join("circle").attr("class", "hot")
        .attr("cx", d => anim ? x(0) : d.x).attr("cy", d => d.y).attr("r", d => d.r).attr("fill", d => col(d.t.pct)).attr("stroke", "#fff").attr("stroke-width", .8)
        .on("pointerenter", function (e, d) { d3.select(this).attr("stroke", K.green).attr("stroke-width", 2.5); const t = d.t; show(e, `<b>${t.id}</b>${t.feeder} feeder, ${t.kva} kVA${t.ph === 1 ? ", single phase" : ""}<br>Load ${f1(t.load)} kVA, <b>${f0(t.pct)}%</b> of rating${t.unb != null ? `<br>Phase unbalance ${f0(t.unb)}%` : ""}${t.vll ? `<br>LV line voltage ${f0(t.vll)} V` : ""}`); })
        .on("pointermove", move).on("pointerleave", function () { d3.select(this).attr("stroke", "#fff").attr("stroke-width", .8); hide(); });
      if (anim) dots.transition().duration(900).delay((d, i) => i * 4).ease(d3.easeCubicOut).attr("cx", d => d.x);
      d3.select(el).append("p").attr("class", "note").text("Loading at the evening peak. Dot size is the transformer rating. Hover a dot for its unbalance and voltage.");
    });
  }).catch(err => console.error("tual data", err));

  /* ============ 5. the lumping rule, interactive ============ */
  chart("tLump", (el, W, anim) => {
    let mode = el._mode || "half";
    const ctl = d3.select(el).append("div").attr("class", "ctl").attr("role", "group").attr("aria-label", "Equivalent");
    [["half", "Load at L/2: same voltage drop"], ["third", "Load at L/3: same losses"]].forEach(([m, t]) =>
      ctl.append("button").attr("type", "button").attr("aria-pressed", m === mode).text(t).on("click", () => { el._mode = m; el._redraw(); }));
    legend(el, [["Real feeder, load spread evenly", K.green, true], [mode === "half" ? "Equivalent, all load at L/2" : "Equivalent, all load at L/3", K.black, true]]);
    const small = W < 560, left = 46, top = 12, plotW = small ? W - left - 10 : (W - left) * 0.66, H = 260, svg = svgOf(el, W, H + (small ? 120 : 0));
    const x = d3.scaleLinear().domain([0, 1]).range([left, left + plotW]);
    const y = d3.scaleLinear().domain([0, 1.05]).range([H - 30, top]);
    svg.append("g").attr("class", "grid").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-plotW).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 30})`).call(d3.axisBottom(x).tickValues([0, 1 / 3, .5, 1]).tickFormat(v => v === 0 ? "source" : v === 1 ? "L, far end" : v === .5 ? "L/2" : "L/3"));
    svg.append("text").attr("class", "mute").attr("x", left).attr("y", top - 2).text("Voltage drop, share of the real drop at the far end");
    const xs = d3.range(0, 1.0001, 0.01);
    const real = s => 2 * s - s * s, eqv = s => mode === "half" ? Math.min(2 * s, 1) : Math.min(2 * s, 2 / 3);
    const ln = f => d3.line().x(s => x(s)).y(s => y(f(s)));
    const p1 = svg.append("path").datum(xs).attr("d", ln(real)).attr("fill", "none").attr("stroke", K.green).attr("stroke-width", 2.5);
    const p2 = svg.append("path").datum(xs).attr("d", ln(eqv)).attr("fill", "none").attr("stroke", K.black).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
    if (anim) { const L = p1.node().getTotalLength(); p1.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().duration(1000).attr("stroke-dashoffset", 0); }
    const endE = eqv(1);
    svg.append("circle").attr("cx", x(1)).attr("cy", y(1)).attr("r", 5).attr("fill", K.green);
    svg.append("circle").attr("cx", x(1)).attr("cy", y(endE)).attr("r", 5).attr("fill", K.black);
    svg.append("text").attr("class", "val").attr("x", x(1) - 6).attr("y", y(endE) + (mode === "half" ? -10 : 18)).attr("text-anchor", "end").style("font-size", "12px")
      .text(small ? "" : mode === "half" ? "same drop at the end" : "end drop 33% too small");
    // losses
    const bx = small ? left : left + plotW + 34, by = small ? H + 6 : top + 20, bw = small ? W - left - 10 : W - bx - 6;
    svg.append("text").attr("class", "ttl").attr("x", bx).attr("y", by).text("Line losses");
    const bars = [["Real feeder", 1 / 3, K.green], [mode === "half" ? "Load at L/2" : "Load at L/3", mode === "half" ? .5 : 1 / 3, K.black]];
    const bxScale = d3.scaleLinear().domain([0, .55]).range([0, bw - 50]);
    bars.forEach(([t, v, c], i) => {
      const yy = by + 16 + i * 42;
      svg.append("text").attr("class", "mute").attr("x", bx).attr("y", yy + 8).text(t);
      svg.append("rect").attr("x", bx).attr("y", yy + 14).attr("height", 14).attr("rx", 3).attr("fill", c).attr("width", anim ? 0 : bxScale(v)).transition().duration(anim ? 700 : 0).delay(300).attr("width", bxScale(v));
      svg.append("text").attr("class", "val").attr("x", bx + bxScale(v) + 6).attr("y", yy + 25).style("font-size", "12px").text(i === 0 ? "100%" : mode === "half" ? "150%" : "100%");
    });
    svg.append("text").attr("class", "mute").attr("x", bx).attr("y", by + 112).text(mode === "half" ? "Chosen: voltage is exact," : "Losses exact, but voltage");
    svg.append("text").attr("class", "mute").attr("x", bx).attr("y", by + 128).text(mode === "half" ? "losses read high." : "drop is underestimated.");
    // readout along the feeder
    const cross = svg.append("line").attr("y1", top).attr("y2", H - 30).attr("stroke", K.grey).style("display", "none");
    const lab = svg.append("text").attr("class", "val").style("font-size", "11.5px").style("display", "none");
    svg.append("rect").attr("x", left).attr("y", top).attr("width", plotW).attr("height", H - 30 - top).attr("fill", "transparent").attr("class", "hot")
      .on("pointermove", e => {
        const s = Math.max(0, Math.min(1, x.invert(d3.pointer(e)[0])));
        cross.style("display", null).attr("x1", x(s)).attr("x2", x(s));
        lab.style("display", null).attr("x", Math.min(x(s) + 6, left + plotW - 110)).attr("y", top + 14).text(`real ${f0(real(s) * 100)}% · equivalent ${f0(eqv(s) * 100)}%`);
      }).on("pointerleave", () => { cross.style("display", "none"); lab.style("display", "none"); });
  });

  /* ============ 6. lumped sections (report table 3.1) ============ */
  const LUMP = [
    ["Langgur", "AAAC 150", 2.941, 4836, 24, 1707.8], ["Dullah", "AAAC 150", 14.564, 3340, 17, 1398.9],
    ["Ohoitel north", "AAAC 70", 14.947, 2935, 15, 1108.5], ["Danar", "AAAC 70", 49.903, 2717, 14, 530.0],
    ["Debut", "AAAC 70", 37.477, 1704, 9, 618.3], ["Ohoitel south", "", 0, 1220, 6, 359.3],
    ["Ngilngof", "AAAC 70", 14.981, 1016, 5, 294.4], ["MES", "", 0, 400, 1, 152.3], ["Ohoijang", "AAAC 70", 2.012, 360, 2, 171.4]
  ].map(([n, c, L, inst, m, P]) => ({ n, c, L, inst, m, P, S: P / 0.85 }));
  chart("tLumpTable", (el, W, anim) => {
    legend(el, [["Installed transformer capacity", K.lgrey], ["Load at the 19:00 validation point", K.green], ["Real feeder length (right)", K.black]]);
    const small = W < 600, left = small ? 92 : 110, rowH = 30, top = 4, split = small ? W - 70 : W * 0.68;
    const H = top + LUMP.length * rowH + 26, svg = svgOf(el, W, H);
    const x = d3.scaleLinear().domain([0, 6400]).range([left, split - 46]);
    const xl = d3.scaleLinear().domain([0, 50]).range([split + 6, W - 6]);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).ticks(small ? 3 : 5).tickFormat(v => v ? d3.format(",")(v) + " kVA" : "0"));
    if (!small) svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(xl).ticks(3).tickFormat(v => v + " km"));
    LUMP.forEach((d, i) => {
      const y = top + i * rowH, g = svg.append("g").attr("transform", `translate(0,${y})`).attr("class", "hot");
      g.append("text").attr("x", left - 8).attr("y", rowH / 2).attr("dy", ".35em").attr("text-anchor", "end").style("font-size", "12px").text(d.n);
      g.append("rect").attr("x", x(0)).attr("y", 6).attr("height", rowH - 12).attr("rx", 2).attr("fill", K.lgrey).attr("width", anim ? 0 : x(d.inst) - x(0)).transition().duration(anim ? 700 : 0).delay(i * 50).attr("width", x(d.inst) - x(0));
      g.append("rect").attr("x", x(0)).attr("y", 10).attr("height", rowH - 20).attr("rx", 2).attr("fill", K.green).attr("width", anim ? 0 : x(d.S) - x(0)).transition().duration(anim ? 800 : 0).delay(250 + i * 50).attr("width", x(d.S) - x(0));
      g.append("text").attr("class", "mute").attr("x", x(d.inst) + 6).attr("y", rowH / 2).attr("dy", ".35em").text(`${d.m} x ${d.n === "MES" ? 400 : 200} kVA`);
      if (d.L) {
        if (small) g.append("text").attr("class", "val").attr("x", W).attr("text-anchor", "end").attr("y", rowH / 2).attr("dy", ".35em").style("font-size", "11px").text(f1(d.L) + " km");
        else {
          g.append("line").attr("x1", xl(0)).attr("x2", xl(d.L)).attr("y1", rowH / 2).attr("y2", rowH / 2).attr("stroke", K.black).attr("stroke-width", 2);
          g.append("line").attr("x1", xl(d.L / 2)).attr("x2", xl(d.L / 2)).attr("y1", rowH / 2 - 5).attr("y2", rowH / 2 + 5).attr("stroke", K.green).attr("stroke-width", 2);
        }
      }
      g.append("rect").attr("width", W).attr("height", rowH).attr("fill", "transparent")
        .on("pointerenter", e => show(e, `<b>${d.n}</b>${d.L ? `${d.c}, ${f1(d.L)} km, modelled as ${f1(d.L / 2)} km` : "No line section: load on the bus"}<br>${d3.format(",")(d.inst)} kVA installed, bundled as ${d.m} x ${d.n === "MES" ? 400 : 200} kVA<br>Load ${f0(d.P)} kW at pf 0.85`))
        .on("pointermove", move).on("pointerleave", hide);
    });
    if (!small) svg.append("text").attr("class", "mute").attr("x", split + 6).attr("y", top - 0).attr("dy", "-.2em").text("green tick: modelled at L/2");
  });

  /* ============ 8. validation dumbbell (report table 5.2) ============ */
  const VAL = [
    ["TR_ABM099", "ABM099", 396.0, 397.2, "+1"], ["TR_HST103", "HST103", 393.0, 397.6, "+1"], ["TR_Langgur", "CKW008", 396.0, 397.6, "+1"],
    ["TR_Danar", "YTF161", 390.8, 391.6, "+1"], ["TR_Debut", "OHU061", 395.1, 390.4, "+1"], ["TR_Ngilngof", "NGF072", 397.0, 398.0, "+1"],
    ["TR_Dullah", "TMD026", 392.6, 388.0, "+1"], ["TR_Ohoijang", "TAR010", 385.6, 382.4, "+2"], ["TR_Ohoitel_2", "NAM204", 393.9, 396.8, "0"], ["TR_Ohoitel_1", "UNA013", 388.5, 384.0, "+2"]
  ].map(([m, at, meas, sim, tap]) => ({ m, at, meas, sim, tap, err: (sim - meas) / meas * 100 }));
  chart("tValid", (el, W, anim) => {
    legend(el, [["Measured in the field", K.black], ["PowerFactory after setting the taps", K.green], ["Tolerance, measured +/-2%", K.pale]]);
    const small = W < 560, left = small ? 92 : 118, rowH = 30, top = 4, H = top + VAL.length * rowH + 28, svg = svgOf(el, W, H);
    const x = d3.scaleLinear().domain([374, 406]).range([left, W - (small ? 44 : 70)]);
    svg.append("g").attr("class", "grid").attr("transform", `translate(0,${H - 24})`).call(d3.axisBottom(x).ticks(6).tickSize(-(H - 24 - top)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 24})`).call(d3.axisBottom(x).ticks(6).tickFormat(v => v + " V"));
    VAL.forEach((d, i) => {
      const y = top + i * rowH + rowH / 2, g = svg.append("g").attr("class", "hot");
      g.append("rect").attr("x", x(d.meas * 0.98)).attr("width", x(d.meas * 1.02) - x(d.meas * 0.98)).attr("y", y - 9).attr("height", 18).attr("rx", 3).attr("fill", K.pale);
      g.append("text").attr("x", left - 10).attr("y", y).attr("dy", ".35em").attr("text-anchor", "end").style("font-size", "12px").text(d.m.replace("TR_", ""));
      g.append("line").attr("x1", x(d.meas)).attr("x2", anim ? x(d.meas) : x(d.sim)).attr("y1", y).attr("y2", y).attr("stroke", K.grey).attr("stroke-width", 2)
        .transition().duration(anim ? 700 : 0).delay(i * 60).attr("x2", x(d.sim));
      g.append("circle").attr("cx", x(d.meas)).attr("cy", y).attr("r", 5.5).attr("fill", K.black);
      g.append("circle").attr("cx", anim ? x(d.meas) : x(d.sim)).attr("cy", y).attr("r", 5.5).attr("fill", K.green).attr("stroke", "#fff").attr("stroke-width", 1.5)
        .transition().duration(anim ? 700 : 0).delay(i * 60).attr("cx", x(d.sim));
      g.append("text").attr("class", "val").attr("x", W).attr("text-anchor", "end").attr("y", y).attr("dy", ".35em").style("font-size", "11.5px").text((d.err > 0 ? "+" : "") + f2(d.err) + "%");
      g.append("rect").attr("x", 0).attr("y", y - rowH / 2).attr("width", W).attr("height", rowH).attr("fill", "transparent")
        .on("pointerenter", e => show(e, `<b>${d.m}</b>Measured at ${d.at}: ${f1(d.meas)} V<br>Simulated: ${f1(d.sim)} V (${d.err > 0 ? "+" : ""}${f2(d.err)}%)<br>Tap position ${d.tap}`))
        .on("pointermove", move).on("pointerleave", hide);
    });
  });

  /* ============ 9. losses by feeder, June 2019 and typical 2023 month (tables 6.2, 7.6) ============ */
  const LOSS = [
    ["Ekspress", 28.5, 26.5, 85.5, 2.8], ["Langgur", 1.9, 14.6, 22.7, 1.5], ["Danar", 9.9, 6.4, 25.0, 4.0],
    ["Debut", 5.1, 4.8, 15.0, 2.8], ["Ngilngof", 0.4, 2.3, 3.5, 1.8], ["Step-up transformers", 0, 35.9, 50.9, 0.9]
  ].map(([n, ln, tr, y23, pct]) => ({ n, ln, tr, t19: +(ln + tr).toFixed(1), y23, pct }));
  chart("tLoss", (el, W, anim) => {
    legend(el, [["Line losses, June 2019", K.dark], ["Transformer losses, June 2019", K.light], ["Typical month in 2023", K.black, true]]);
    const small = W < 560, left = small ? 92 : 150, rowH = 38, top = 4, H = top + LOSS.length * rowH + 50, svg = svgOf(el, W, H);
    const x = d3.scaleLinear().domain([0, 92]).range([left, W - (small ? 60 : 110)]);
    svg.append("g").attr("class", "grid").attr("transform", `translate(0,${H - 46})`).call(d3.axisBottom(x).ticks(5).tickSize(-(H - 46 - top)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 46})`).call(d3.axisBottom(x).ticks(small ? 3 : 5).tickFormat(v => v + " MWh"));
    LOSS.forEach((d, i) => {
      const y = top + i * rowH, g = svg.append("g").attr("transform", `translate(0,${y})`).attr("class", "hot");
      g.append("text").attr("x", left - 10).attr("y", rowH / 2).attr("dy", ".35em").attr("text-anchor", "end").style("font-size", "12px").text(small ? d.n.replace("Step-up transformers", "Step-up TRs") : d.n);
      const t = sel => anim ? sel.transition().duration(700).delay(i * 80) : sel;
      t(g.append("rect").attr("x", x(0)).attr("y", 9).attr("height", rowH - 18).attr("fill", K.dark).attr("width", 0)).attr("width", x(d.ln) - x(0));
      t(g.append("rect").attr("x", x(0)).attr("y", 9).attr("height", rowH - 18).attr("fill", K.light).attr("width", 0)).attr("x", x(d.ln)).attr("width", x(d.t19) - x(d.ln));
      g.append("line").attr("x1", x(d.y23)).attr("x2", x(d.y23)).attr("y1", 4).attr("y2", rowH - 4).attr("stroke", K.black).attr("stroke-width", 2.5);
      g.append("line").attr("x1", x(d.t19)).attr("x2", x(d.y23)).attr("y1", rowH / 2).attr("y2", rowH / 2).attr("stroke", K.black).attr("stroke-dasharray", "2 3");
      g.append("text").attr("class", "val").attr("x", x(d.y23) + 8).attr("y", rowH / 2).attr("dy", ".35em").style("font-size", "11.5px").text(`+${f0((d.y23 / d.t19 - 1) * 100)}%`);
      g.append("rect").attr("width", W).attr("height", rowH).attr("fill", "transparent")
        .on("pointerenter", e => show(e, `<b>${d.n}</b>June 2019: ${f1(d.t19)} MWh (lines ${f1(d.ln)}, transformers ${f1(d.tr)})<br>${d.pct}% of the energy it delivered<br>Typical 2023 month: ${f1(d.y23)} MWh`))
        .on("pointermove", move).on("pointerleave", hide);
    });
    if (small) { svg.append("text").attr("class", "val").attr("x", 0).attr("y", H - 14).style("font-size", "12px").text("Total: 136 MWh in June 2019 (3.4%)"); svg.append("text").attr("class", "val").attr("x", 0).attr("y", H).style("font-size", "12px").text("About 203 MWh a month in 2023 (3.8%)"); }
    else svg.append("text").attr("class", "val").attr("x", left).attr("y", H - 8).style("font-size", "13px").text("Total: 136 MWh in June 2019 (3.4%), about 203 MWh a month in 2023 (3.8%)");
  });

  /* ============ 10. forecast against available generation (Forecast Tual.xlsx) ============ */
  fetch("assets/tk/tual.json").then(r => r.json()).then(D => chart("tForecast", (el, W, anim) => {
    legend(el, [["Forecast annual peak", K.green, true], ["Available generation, 12.7 MW", K.black, true], ["Peak above what the fleet can deliver", K.lgrey]]);
    const F = D.forecast, left = 44, top = 16, H = Math.min(330, Math.max(240, W * 0.42)), svg = svgOf(el, W, H);
    const x = d3.scaleLinear().domain([2018, 2028]).range([left, W - 16]);
    const y = d3.scaleLinear().domain([0, 20]).range([H - 28, top]);
    svg.append("g").attr("class", "grid").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - 16 - left)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(v => v + " MW"));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 28})`).call(d3.axisBottom(x).ticks(W < 500 ? 5 : 10).tickFormat(d3.format("d")));
    const cap = 12.7;
    const over = d3.area().x(d => x(d.y)).y0(d => y(Math.min(d.peak, cap))).y1(d => y(Math.max(d.peak, cap))).curve(d3.curveMonotoneX);
    svg.append("path").datum(F).attr("d", over).attr("fill", K.lgrey).attr("opacity", .8);
    svg.append("line").attr("x1", left).attr("x2", W - 16).attr("y1", y(cap)).attr("y2", y(cap)).attr("stroke", K.black).attr("stroke-width", 2);
    const ln = d3.line().x(d => x(d.y)).y(d => y(d.peak)).curve(d3.curveMonotoneX);
    const p = svg.append("path").datum(F).attr("d", ln).attr("fill", "none").attr("stroke", K.green).attr("stroke-width", 2.6);
    if (anim) { const L = p.node().getTotalLength(); p.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().duration(1200).attr("stroke-dashoffset", 0); }
    svg.selectAll("circle.pt").data(F).join("circle").attr("cx", d => x(d.y)).attr("cy", d => y(d.peak)).attr("r", d => d.y === 2019 || d.y === 2023 ? 5.5 : 3.5)
      .attr("fill", d => d.y === 2023 ? K.black : K.green).attr("stroke", "#fff").attr("stroke-width", 1.5);
    [[2019, "11.06 MW"], [2023, "14.72 MW"]].forEach(([yr, t]) => {
      const d = F.find(o => o.y === yr);
      svg.append("text").attr("class", "val").attr("x", x(yr)).attr("y", y(d.peak) - 12).attr("text-anchor", "middle").style("font-size", "12px").text(t);
    });
    svg.append("text").attr("class", "mute").attr("x", W - 18).attr("y", y(cap) + 16).attr("text-anchor", "end").text("12.7 MW available");
    const cross = svg.append("line").attr("y1", top).attr("y2", H - 28).attr("stroke", K.grey).style("display", "none");
    svg.append("rect").attr("x", left).attr("y", top).attr("width", W - 16 - left).attr("height", H - 28 - top).attr("fill", "transparent").attr("class", "hot")
      .on("pointermove", e => {
        const yr = Math.round(x.invert(d3.pointer(e)[0])), d = F.find(o => o.y === yr); if (!d) return;
        cross.style("display", null).attr("x1", x(yr)).attr("x2", x(yr));
        show(e, `<b>${yr}</b>Peak ${f2(d.peak)} MW, ${f1(d.gwh)} GWh a year<br>Load factor ${f0(d.lf)}%<br>${d.peak > cap ? `<b>${f2(d.peak - cap)} MW short</b>` : `${f2(cap - d.peak)} MW of headroom`}`);
      }).on("pointerleave", () => { cross.style("display", "none"); hide(); });
  }));

  /* ============ 11. fault level against breaker ratings (table 7.2) ============ */
  chart("tFault", (el, W, anim) => {
    const rows = [["Breaking current I_b", 1.71, 12.5, "rated breaking current"], ["Initial current I_k''", 2.21, 12.5, "rated breaking current"], ["Peak current i_p", 5.13, 31.25, "rated making current"]];
    const small = W < 560, left = small ? 100 : 150, rowH = 56, top = 4, H = top + rows.length * rowH + 26, svg = svgOf(el, W, H);
    const x = d3.scaleLinear().domain([0, 32]).range([left, W - 12]);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).ticks(small ? 4 : 8).tickFormat(v => v + " kA"));
    rows.forEach(([n, v, lim, lt], i) => {
      const y = top + i * rowH;
      svg.append("text").attr("x", left - 10).attr("y", y + rowH / 2 + 10).attr("dy", ".35em").attr("text-anchor", "end").style("font-size", "12px").text(n.replace("I_b", "Ib").replace("I_k''", "Ik''").replace("i_p", "ip"));
      svg.append("rect").attr("x", x(0)).attr("y", y + 22).attr("height", rowH - 28).attr("rx", 3).attr("fill", K.pale).attr("width", x(lim) - x(0));
      svg.append("line").attr("x1", x(lim)).attr("x2", x(lim)).attr("y1", y + 18).attr("y2", y + rowH - 2).attr("stroke", K.black).attr("stroke-width", 2.5);
      svg.append("rect").attr("x", x(0)).attr("y", y + 27).attr("height", rowH - 38).attr("rx", 2).attr("fill", K.green).attr("width", anim ? 0 : x(v) - x(0)).transition().duration(anim ? 800 : 0).delay(i * 120).attr("width", x(v) - x(0));
      svg.append("text").attr("class", "val").attr("x", x(0)).attr("y", y + 13).style("font-size", "12px").text(small ? `${v} kA, ${f0(v / lim * 100)}% of ${lim} kA rating` : `${v} kA, ${f0(v / lim * 100)}% of the ${lt} (${lim} kA)`);
    });
  });

  /* ============ 12. 2023 LV voltages, 2019 taps against new taps (table 7.3) ============ */
  const TAPS = [
    ["TR_Ohoijang", "+2", .944, "+1", .968], ["TR_Danar", "+1", .948, "0", .973], ["TR_Ohoitel_1", "+2", .950, "+1", .974], ["TR_Dullah", "+1", .954, "0", .979],
    ["TR_Debut", "+1", .969, "+1", .969], ["TR_Ohoitel_2", "0", .975, "0", .975], ["TR_Langgur", "+1", .986, "+1", .986], ["TR_ABM099", "+1", .986, "+1", .986],
    ["TR_HST103", "+1", .987, "+1", .987], ["TR_Ngilngof", "+1", .991, "+1", .991], ["TR_MES", "0", .997, "0", .997], ["TR_WDP122", "0", 1.007, "0", 1.007]
  ].map(([m, t0, u0, t1, u1]) => ({ m, t0, u0, t1, u1, moved: t0 !== t1 }));
  chart("tTaps", (el, W, anim) => {
    legend(el, [["2019 taps", K.grey], ["Recommended 2023 taps", K.green], ["0.955 p.u. watch line", K.black, true]]);
    const small = W < 560, left = small ? 92 : 116, rowH = 26, top = 4, H = top + TAPS.length * rowH + 28, svg = svgOf(el, W, H);
    const x = d3.scaleLinear().domain([0.93, 1.015]).range([left, W - (small ? 50 : 90)]);
    svg.append("g").attr("class", "grid").attr("transform", `translate(0,${H - 24})`).call(d3.axisBottom(x).ticks(6).tickSize(-(H - 24 - top)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 24})`).call(d3.axisBottom(x).ticks(6).tickFormat(v => f2(v) + " pu"));
    svg.append("line").attr("x1", x(.955)).attr("x2", x(.955)).attr("y1", top).attr("y2", H - 24).attr("stroke", K.black).attr("stroke-dasharray", "4 3");
    TAPS.forEach((d, i) => {
      const y = top + i * rowH + rowH / 2, g = svg.append("g").attr("class", "hot");
      g.append("text").attr("x", left - 10).attr("y", y).attr("dy", ".35em").attr("text-anchor", "end").style("font-size", "12px").style("font-weight", d.moved ? 700 : 400).text(d.m.replace("TR_", ""));
      if (d.moved) g.append("line").attr("x1", x(d.u0)).attr("x2", anim ? x(d.u0) : x(d.u1)).attr("y1", y).attr("y2", y).attr("stroke", K.green).attr("stroke-width", 2).transition().duration(anim ? 800 : 0).delay(400 + i * 80).attr("x2", x(d.u1));
      g.append("circle").attr("cx", x(d.u0)).attr("cy", y).attr("r", 5).attr("fill", d.moved ? K.grey : K.green);
      if (d.moved) g.append("circle").attr("cx", anim ? x(d.u0) : x(d.u1)).attr("cy", y).attr("r", 5.5).attr("fill", K.green).attr("stroke", "#fff").attr("stroke-width", 1.5).transition().duration(anim ? 800 : 0).delay(400 + i * 80).attr("cx", x(d.u1));
      g.append("text").attr("class", "val").attr("x", W).attr("text-anchor", "end").attr("y", y).attr("dy", ".35em").style("font-size", "11px").text(d.moved ? `tap ${d.t0} to ${d.t1}` : `tap ${d.t0}`);
      g.append("rect").attr("x", 0).attr("y", y - rowH / 2).attr("width", W).attr("height", rowH).attr("fill", "transparent")
        .on("pointerenter", e => show(e, `<b>${d.m}</b>2023 peak, 2019 tap ${d.t0}: ${f3(d.u0)} p.u.${d.moved ? `<br>New tap ${d.t1}: ${f3(d.u1)} p.u.` : "<br>Tap unchanged"}`))
        .on("pointermove", move).on("pointerleave", hide);
    });
  });
})();
