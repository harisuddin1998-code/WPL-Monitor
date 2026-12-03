/* Small SVG chart helpers (no library needed, works offline) */
(function(){
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const niceMax = v => { const p = Math.pow(10, Math.floor(Math.log10(v || 1))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };

  // Area line chart. pts: [{label, value}], opts: {min,max,suffix,color,height}
  function area(pts, o = {}) {
    const W = o.width || 640, H = o.height || 220, L = 38, R = 12, T = 12, B = 26;
    const min = o.min ?? 0, max = o.max ?? niceMax(Math.max(...pts.map(p => p.value)));
    const x = i => L + i * (W - L - R) / (pts.length - 1), y = v => T + (H - T - B) * (1 - (v - min) / (max - min));
    const col = o.color || "var(--brand)", id = "g" + Math.random().toString(36).slice(2, 7);
    const ticks = 4; let g = "";
    for (let i = 0; i <= ticks; i++) { const v = min + (max - min) * i / ticks; g += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}${o.suffix || ""}</text>`; }
    const every = Math.ceil(pts.length / 8);
    pts.forEach((p, i) => { if (i % every === 0 && !(i !== pts.length - 1 && pts.length - 1 - i < every / 1.5) || i === pts.length - 1) g += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(p.label)}</text>`; });
    const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
    const fill = `${line}L${x(pts.length - 1)},${y(min)}L${x(0)},${y(min)}Z`;
    let dots = "";
    pts.forEach((p, i) => { dots += `<g class="hv"><line class="gl" x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}"/><circle class="gd" cx="${x(i)}" cy="${y(p.value)}" r="5" fill="${col}" stroke="var(--surface)" stroke-width="2.5"/><rect x="${x(i) - (W - L - R) / pts.length / 2}" y="${T}" width="${(W - L - R) / pts.length}" height="${H - T - B}" fill="transparent" data-tip="${esc(p.label)}: ${p.value}${o.suffix || ""}"/></g>`; });
    const last = pts[pts.length - 1];
    let ref = "";
    if (o.target != null) ref = `<line x1="${L}" x2="${W - R}" y1="${y(o.target)}" y2="${y(o.target)}" stroke="var(--accent)" stroke-dasharray="4 4" stroke-width="1.5"/><text x="${W - R}" y="${y(o.target) - 5}" text-anchor="end" style="fill:var(--accent-ink);font-weight:600">${esc(o.targetLabel || "Target")}</text>`;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || "chart")}"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".32"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>${g}${ref}<path class="ar" d="${fill}" fill="url(#${id})"/><path class="ln" pathLength="1" d="${line}" fill="none" stroke="${col}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 6px 8px var(--brand-glow))"/><circle cx="${x(pts.length - 1)}" cy="${y(last.value)}" r="5" fill="${col}" stroke="var(--surface)" stroke-width="2.5"/>${dots}</svg>`;
  }

  // Grouped / stacked bars. cats: labels, series: [{name,color,values}], opts: {stacked, money}
  function bars(cats, series, o = {}) {
    const W = o.width || 640, H = o.height || 220, L = 46, R = 8, T = 12, B = 26;
    const tot = cats.map((_, i) => o.stacked ? series.reduce((s, se) => s + se.values[i], 0) : Math.max(...series.map(se => se.values[i])));
    const max = niceMax(Math.max(...tot)); const y = v => T + (H - T - B) * (1 - v / max);
    const fmt = o.fmt || (v => v);
    let g = "";
    for (let i = 0; i <= 4; i++) { const v = max * i / 4; g += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`; }
    const band = (W - L - R) / cats.length, inner = band * .62;
    cats.forEach((c, i) => {
      const x0 = L + band * i + (band - inner) / 2;
      if (o.stacked) {
        let acc = 0;
        series.forEach(se => { const v = se.values[i]; const h = y(acc) - y(acc + v); g += `<rect x="${x0}" y="${y(acc + v)}" width="${inner}" height="${Math.max(0, h)}" class="bar" fill="${se.color}" rx="5" data-tip="${esc(c)} · ${esc(se.name)}: ${fmt(v, true)}"/>`; acc += v; });
      } else {
        const bw = inner / series.length;
        series.forEach((se, k) => { const v = se.values[i]; g += `<rect x="${x0 + k * bw + 1}" y="${y(v)}" class="bar" width="${bw - 2}" height="${y(0) - y(v)}" fill="${se.color}" rx="5" data-tip="${esc(c)} · ${esc(se.name)}: ${fmt(v, true)}"/>`; });
      }
      g += `<text x="${L + band * i + band / 2}" y="${H - 6}" text-anchor="middle">${esc(c)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || "bar chart")}">${g}</svg>`;
  }

  // Donut ring with % in the middle
  function ring(pct, o = {}) {
    const S = o.size || 120, sw = o.stroke || 12, r = (S - sw) / 2, c = 2 * Math.PI * r;
    const col = o.color || (pct >= 85 ? "var(--good)" : pct >= 75 ? "var(--warn)" : "var(--bad)");
    return `<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" role="img" aria-label="${pct}%"><circle cx="${S / 2}" cy="${S / 2}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="${sw}"/><circle cx="${S / 2}" cy="${S / 2}" r="${r}" fill="none" class="rg" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c * pct / 100} ${c}" transform="rotate(-90 ${S / 2} ${S / 2})"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" style="font-family:var(--f-display);font-weight:700;font-size:${S / 4.6}px;fill:var(--ink)">${pct}%</text>${o.sub ? `<text x="50%" y="${S / 2 + S / 6}" text-anchor="middle" style="font-size:${S / 12}px;fill:var(--ink-3)">${esc(o.sub)}</text>` : ""}</svg>`;
  }

  function spark(vals, col = "var(--brand)") {
    const W = 96, H = 34, mn = Math.min(...vals), mx = Math.max(...vals);
    const x = i => i * W / (vals.length - 1), y = v => 3 + (H - 6) * (1 - (v - mn) / ((mx - mn) || 1));
    const d = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="ln" pathLength="1" d="${d}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${W}" cy="${y(vals[vals.length - 1])}" r="3" fill="${col}"/></svg>`;
  }

  // Horizontal bars list: rows [{label, value, max, color}]
  function hbars(rows, o = {}) {
    const max = o.max || Math.max(...rows.map(r => r.value));
    return `<div style="display:grid;gap:10px">${rows.map(r => `<div style="display:grid;grid-template-columns:${o.labelW || "92px"} 1fr 48px;gap:10px;align-items:center;font-size:12.5px"><span style="color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.label)}</span><div class="meter" style="height:10px" data-tip="${esc(r.label)}: ${r.value}${o.suffix || ""}"><i style="width:${r.value / max * 100}%;background:${r.color || "var(--brand)"}"></i></div><b class="num" style="text-align:right">${r.value}${o.suffix || ""}</b></div>`).join("")}</div>`;
  }

  window.Charts = { area, bars, ring, spark, hbars };
})();
