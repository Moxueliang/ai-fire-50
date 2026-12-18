(function (global) {
  "use strict";

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    function g(name, fallback) {
      var v = cs.getPropertyValue(name);
      return v && v.trim() ? v.trim() : fallback;
    }
    return {
      bg: g("--bg-elevated", "#FFFFFF"),
      subtle: g("--bg-subtle", "#F3EFE7"),
      ink: g("--ink", "#242320"),
      ink2: g("--ink-2", "#4A4741"),
      muted: g("--muted", "#6E6A63"),
      line: g("--line", "#E5DFD3"),
      accent: g("--accent", "#B85C3A"),
      sage: g("--sage", "#2F6F55"),
      warn: g("--warn", "#A6651A"),
      danger: g("--danger", "#B43A3A")
    };
  }

  function setupCanvas(canvas, cssHeight) {
    var rect = canvas.parentElement.getBoundingClientRect();
    var w = Math.max(260, Math.floor(rect.width));
    var h = cssHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  function fmtWanShort(v) {
    var w = v / 10000;
    if (Math.abs(w) >= 1000) return (w / 100).toFixed(1) + "百万";
    if (Math.abs(w) >= 100) return w.toFixed(0) + "万";
    return w.toFixed(1) + "万";
  }

  function niceMax(v) {
    if (!isFinite(v) || v <= 0) return 100000;
    var exp = Math.pow(10, Math.floor(Math.log10(v)));
    var f = v / exp;
    var nf = f <= 1.2 ? 1.2 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 3 ? 3 : f <= 5 ? 5 : f <= 8 ? 8 : 10;
    return nf * exp;
  }

  // ---------------------------------------------------------------- 1. Fan Chart (P10 / P50 / P90)
  function drawFanChart(canvas, mcNormal, mcCrash, p, mode) {
    if (!canvas || !mcNormal || !mcNormal.trajectory) return;
    var c = readColors();
    var dim = setupCanvas(canvas, 320);
    var ctx = dim.ctx, w = dim.w, h = dim.h;
    var key = mode === "real" ? "real" : "nominal";

    var tN = mcNormal.trajectory;
    var tC = mcCrash && mcCrash.trajectory ? mcCrash.trajectory : null;
    var ages = tN.ages;
    var nP10 = tN[key].p10, nP50 = tN[key].p50, nP90 = tN[key].p90;
    var cP50 = tC ? tC[key].p50 : null;
    var cP10 = tC ? tC[key].p10 : null;

    var maxVal = 0;
    for (var i = 0; i < ages.length; i++) {
      if (nP90[i] > maxVal) maxVal = nP90[i];
      if (cP50 && cP50[i] > maxVal) maxVal = cP50[i];
    }
    maxVal = niceMax(maxVal * 1.06);

    var pad = { top: 24, right: 18, bottom: 38, left: w < 440 ? 52 : 66 };
    var pw = w - pad.left - pad.right;
    var ph = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    function xAt(idx) {
      if (ages.length <= 1) return pad.left;
      return pad.left + (idx / (ages.length - 1)) * pw;
    }
    function yAt(val) {
      return pad.top + ph - (Math.max(0, val) / maxVal) * ph;
    }

    // Horizontal grid & Y labels
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    var steps = 4;
    for (var s = 0; s <= steps; s++) {
      var gv = (maxVal * s) / steps;
      var gy = yAt(gv);
      ctx.strokeStyle = c.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(w - pad.right, gy);
      ctx.stroke();

      ctx.fillStyle = c.muted;
      ctx.fillText(fmtWanShort(gv), pad.left - 8, gy);
    }

    // Milestone vertical markers (stopAge & pensionAge)
    function drawMarker(targetAge, label, color) {
      var idx = ages.indexOf(targetAge);
      if (idx === -1) return;
      var mx = xAt(idx);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(mx, pad.top);
      ctx.lineTo(mx, pad.top + ph);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.font = "600 11px -apple-system, 'PingFang SC', sans-serif";
      ctx.textAlign = idx > ages.length * 0.78 ? "right" : "left";
      ctx.textBaseline = "top";
      ctx.fillText(label, idx > ages.length * 0.78 ? mx - 5 : mx + 5, pad.top + 3);
      ctx.restore();
    }
    drawMarker(p.stopAge, "停工 " + p.stopAge + "岁", c.accent);
    drawMarker(p.pensionAge, "养老金 " + p.pensionAge + "岁", c.sage);

    // P10 - P90 shaded fan area (normal)
    ctx.save();
    ctx.beginPath();
    for (var j = 0; j < ages.length; j++) {
      var px = xAt(j), py = yAt(nP90[j]);
      if (j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (var k = ages.length - 1; k >= 0; k--) {
      ctx.lineTo(xAt(k), yAt(nP10[k]));
    }
    ctx.closePath();
    ctx.fillStyle = c.sage;
    ctx.globalAlpha = 0.14;
    ctx.fill();
    ctx.restore();

    function strokeSeries(arr, color, width, dash) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      for (var m = 0; m < arr.length; m++) {
        var sx = xAt(m), sy = yAt(arr[m]);
        if (m === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Normal P10 & P90 thin bounds
    strokeSeries(nP90, c.sage, 1, [2, 3]);
    strokeSeries(nP10, c.sage, 1.2, [2, 3]);
    // Normal P50 main solid line
    strokeSeries(nP50, c.sage, 2.6, null);

    // Crash P50 & P10 lines
    if (cP50) strokeSeries(cP50, c.accent, 2.3, [6, 4]);
    if (cP10) strokeSeries(cP10, c.danger, 1.6, [3, 3]);

    // X-axis labels
    ctx.fillStyle = c.muted;
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    var tickCount = Math.min(ages.length, w < 440 ? 5 : 8);
    var step = Math.max(1, Math.floor((ages.length - 1) / Math.max(1, tickCount - 1)));
    for (var xi = 0; xi < ages.length; xi += step) {
      ctx.fillText(ages[xi] + "岁", xAt(xi), pad.top + ph + 10);
    }
    if ((ages.length - 1) % step !== 0) {
      ctx.fillText(ages[ages.length - 1] + "岁", xAt(ages.length - 1), pad.top + ph + 10);
    }
  }

  // ---------------------------------------------------------------- 2. Gap Cashflow Bar Chart
  function drawGapChart(canvas, gapData) {
    if (!canvas || !gapData || !gapData.rows || !gapData.rows.length) return;
    var c = readColors();
    var dim = setupCanvas(canvas, 280);
    var ctx = dim.ctx, w = dim.w, h = dim.h;
    var rows = gapData.rows;

    var maxVal = 0;
    rows.forEach(function (r) {
      if (r.outflow > maxVal) maxVal = r.outflow;
      if (r.inflow > maxVal) maxVal = r.inflow;
    });
    maxVal = niceMax(maxVal * 1.12);

    var pad = { top: 26, right: 16, bottom: 38, left: w < 440 ? 48 : 58 };
    var pw = w - pad.left - pad.right;
    var ph = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    function yAt(v) {
      return pad.top + ph - (Math.max(0, v) / maxVal) * ph;
    }

    // Grid
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (var s = 0; s <= 4; s++) {
      var gv = (maxVal * s) / 4;
      var gy = yAt(gv);
      ctx.strokeStyle = c.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(w - pad.right, gy);
      ctx.stroke();
      ctx.fillStyle = c.muted;
      ctx.fillText((gv / 10000).toFixed(0) + "万", pad.left - 7, gy);
    }

    var groupW = pw / rows.length;
    var barGap = Math.max(2, Math.min(4, groupW * 0.08));
    var barW = Math.max(4, Math.min(20, (groupW - barGap * 3) / 2));
    var peakAge = gapData.peak_row && gapData.peak_row.gap > 0 ? gapData.peak_row.age : null;

    rows.forEach(function (r, idx) {
      var cx = pad.left + groupW * idx + groupW / 2;
      var isPeak = peakAge !== null && r.age === peakAge;

      if (isPeak) {
        ctx.save();
        ctx.fillStyle = c.danger;
        ctx.globalAlpha = 0.09;
        ctx.fillRect(pad.left + groupW * idx + 1, pad.top, groupW - 2, ph);
        ctx.restore();
      }

      // Outflow bar (left)
      var outH = (r.outflow / maxVal) * ph;
      ctx.fillStyle = isPeak ? c.danger : c.accent;
      ctx.fillRect(cx - barW - barGap / 2, pad.top + ph - outH, barW, outH);

      // Inflow bar (right)
      var inH = (r.inflow / maxVal) * ph;
      ctx.fillStyle = c.sage;
      ctx.fillRect(cx + barGap / 2, pad.top + ph - inH, barW, inH);

      // Peak label
      if (isPeak) {
        ctx.fillStyle = c.danger;
        ctx.font = "600 10.5px -apple-system, 'PingFang SC', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("峰值缺口 " + (r.gap / 10000).toFixed(1) + "万", Math.min(w - 48, Math.max(pad.left + 40, cx)), pad.top + ph - outH - 4);
      }

      // X label (thin out if cramped on mobile)
      var showLabel = rows.length <= 10 || idx % (w < 440 ? 3 : 2) === 0 || idx === rows.length - 1 || isPeak;
      if (showLabel) {
        ctx.fillStyle = isPeak ? c.danger : c.muted;
        ctx.font = (isPeak ? "700 " : "") + "11px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(String(r.age), cx, pad.top + ph + 10);
      }
    });
  }

  // ---------------------------------------------------------------- 3. Baseline vs Crash Comparison Bars
  function drawComparisonChart(canvas, mcNormal, mcCrash, mode) {
    if (!canvas || !mcNormal || !mcCrash) return;
    var c = readColors();
    var dim = setupCanvas(canvas, 210);
    var ctx = dim.ctx, w = dim.w, h = dim.h;
    var isReal = mode === "real";

    var p50N = isReal ? mcNormal.real_p50 : mcNormal.p50;
    var p50C = isReal ? mcCrash.real_p50 : mcCrash.p50;
    var p10N = isReal ? mcNormal.real_p10 : mcNormal.p10;
    var p10C = isReal ? mcCrash.real_p10 : mcCrash.p10;
    var maxBal = Math.max(100000, p50N, p50C, p10N, p10C) * 1.15;

    var items = [
      { label: "不破产率", vN: mcNormal.success_rate, vC: mcCrash.success_rate, max: 100, fmt: function (v) { return v.toFixed(1) + "%"; } },
      { label: "终值 P50", vN: p50N, vC: p50C, max: maxBal, fmt: fmtWanShort },
      { label: "最惨 10% (P10)", vN: p10N, vC: p10C, max: maxBal, fmt: fmtWanShort }
    ];

    ctx.clearRect(0, 0, w, h);
    var padL = w < 420 ? 96 : 118;
    var padR = 72;
    var barArea = Math.max(80, w - padL - padR);
    var rowH = (h - 24) / items.length;

    items.forEach(function (it, i) {
      var top = 12 + i * rowH;
      ctx.fillStyle = c.ink;
      ctx.font = "600 12.5px -apple-system, 'PingFang SC', sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(it.label, 4, top + rowH * 0.44);

      var bh = 13;
      var y1 = top + rowH * 0.22;
      var y2 = y1 + bh + 6;

      // Track background
      ctx.fillStyle = c.subtle;
      ctx.fillRect(padL, y1, barArea, bh);
      ctx.fillRect(padL, y2, barArea, bh);

      // Normal bar
      var w1 = Math.max(2, Math.min(barArea, (it.vN / it.max) * barArea));
      ctx.fillStyle = c.sage;
      ctx.fillRect(padL, y1, w1, bh);

      // Crash bar
      var w2 = Math.max(2, Math.min(barArea, (it.vC / it.max) * barArea));
      ctx.fillStyle = c.accent;
      ctx.fillRect(padL, y2, w2, bh);

      // Labels
      ctx.font = "600 11.5px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = c.sage;
      ctx.fillText(it.fmt(it.vN), padL + barArea + 8, y1 + bh / 2);
      ctx.fillStyle = c.accent;
      ctx.fillText(it.fmt(it.vC), padL + barArea + 8, y2 + bh / 2);
    });
  }

  global.AiFireCharts = {
    drawFanChart: drawFanChart,
    drawGapChart: drawGapChart,
    drawComparisonChart: drawComparisonChart
  };
})(window);
