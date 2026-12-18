(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AiFireEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var REQUIRED_NUMERIC_FIELDS = [
    "age",
    "stopAge",
    "pensionAge",
    "annualIncomeNet",
    "annualLivingCost",
    "annualLivingCostAfterStop",
    "annualPremium",
    "premiumUntilAge",
    "liquidAssets",
    "universalAccount",
    "universalRate",
    "policyCashValueLocked",
    "policyWithdrawMonthly",
    "policyWithdrawStartAge",
    "pensionMonthly",
    "socialInsuranceAnnual",
    "returnMean",
    "returnVol",
    "inflation",
    "endAge",
    "sims"
  ];

  // ---------------------------------------------------------------- Presets
  var PRESETS = {
    founder: {
      id: "founder",
      label: "发起人脱敏样本（41 岁 · 俩娃 · 3.5% 期交）",
      badge: "对齐 examples/profile.json",
      desc: "与仓库 examples/xiongzifeng-41-2kids/profile.json 逐字段完全一致：41→50→63 岁，年到手 26 万、现花 10 万、期交保费 8 万交至 55 岁，活钱 22 万 + 3.5% 老账户 16 万 + 锁死现价 34 万。",
      profile: {
        _note: "发起人样本（脱敏）：41 岁程序员、俩娃、房贷月供 1000、三份期交增额寿 8 万/年交到 55 岁。所有数字都来自真实账本，可按自己的情况改。",
        name: "xiongzifeng-41-2kids",
        age: 41,
        stopAge: 50,
        pensionAge: 63,
        annualIncomeNet: 260000,
        annualLivingCost: 100000,
        annualLivingCostAfterStop: 84000,
        annualPremium: 80000,
        premiumUntilAge: 55,
        liquidAssets: 220000,
        universalAccount: 160000,
        universalRate: 0.035,
        policyCashValueLocked: 340000,
        policyWithdrawMonthly: 5700,
        policyWithdrawStartAge: 50,
        pensionMonthly: 3000,
        socialInsuranceAnnual: 12000,
        returnMean: 0.07,
        returnVol: 0.18,
        inflation: 0.025,
        endAge: 90,
        sims: 5000
      }
    },
    low_rate_2026: {
      id: "low_rate_2026",
      label: "2026 无 3.5% 老保单新入场（回应 Q4）",
      badge: "1 字头利率 / 2.0% 锁息",
      desc: "针对没有 2016–2023 年 3.5% 老保单红利的新入场者：35 岁起步，2.0% 锁息防守底座，无老保单减保，靠高储蓄率与宽基/红利增长池对抗 50→63 岁 13 年空窗。",
      profile: {
        _note: "2026 低利率新入场对照样本（通用模型，非个人账本）：无 3.5% 老保单，防守仓按 2.0% 计，模拟 Q4 场景。",
        name: "low-rate-2026-newcomer",
        age: 35,
        stopAge: 50,
        pensionAge: 63,
        annualIncomeNet: 240000,
        annualLivingCost: 96000,
        annualLivingCostAfterStop: 78000,
        annualPremium: 0,
        premiumUntilAge: 50,
        liquidAssets: 250000,
        universalAccount: 150000,
        universalRate: 0.02,
        policyCashValueLocked: 0,
        policyWithdrawMonthly: 0,
        policyWithdrawStartAge: 50,
        pensionMonthly: 3200,
        socialInsuranceAnnual: 14000,
        returnMean: 0.065,
        returnVol: 0.18,
        inflation: 0.025,
        endAge: 90,
        sims: 5000
      }
    },
    small_city_coast: {
      id: "small_city_coast",
      label: "小城低支出 / Coast FIRE（回应 Q6）",
      badge: "低支出高储蓄率",
      desc: "回应 Q6「没有 16 万可攒怎么办」：36 岁、到手 11 万、年花 4.8 万（储蓄率 56%）、停工后月花 3,500 元，无大额期交保费负担，观察低成本生活如何压缩退休门槛。",
      profile: {
        _note: "小城低支出对照样本（通用模型，非个人账本）：测试中等收入配合低固定支出下的 52 岁停工边界。",
        name: "small-city-low-cost",
        age: 36,
        stopAge: 52,
        pensionAge: 63,
        annualIncomeNet: 110000,
        annualLivingCost: 48000,
        annualLivingCostAfterStop: 42000,
        annualPremium: 0,
        premiumUntilAge: 52,
        liquidAssets: 160000,
        universalAccount: 80000,
        universalRate: 0.018,
        policyCashValueLocked: 0,
        policyWithdrawMonthly: 0,
        policyWithdrawStartAge: 52,
        pensionMonthly: 2400,
        socialInsuranceAnnual: 10000,
        returnMean: 0.065,
        returnVol: 0.18,
        inflation: 0.025,
        endAge: 90,
        sims: 5000
      }
    },
    blank: {
      id: "blank",
      label: "清空 · 填我自己的账本",
      badge: "从零自定义",
      desc: "将收支与存量资产归零，保留基础利率与模拟默认参数，方便填入你自己的家庭底数并导出 profile.json。",
      profile: {
        _note: "我的个人家庭账本基线（请仅保存在本地 my-plan/profile.json，勿提交至公开仓库）。",
        name: "my-fire-50-plan",
        age: 38,
        stopAge: 50,
        pensionAge: 63,
        annualIncomeNet: 0,
        annualLivingCost: 0,
        annualLivingCostAfterStop: 0,
        annualPremium: 0,
        premiumUntilAge: 55,
        liquidAssets: 0,
        universalAccount: 0,
        universalRate: 0.02,
        policyCashValueLocked: 0,
        policyWithdrawMonthly: 0,
        policyWithdrawStartAge: 50,
        pensionMonthly: 0,
        socialInsuranceAnnual: 12000,
        returnMean: 0.07,
        returnVol: 0.18,
        inflation: 0.025,
        endAge: 90,
        sims: 5000
      }
    }
  };

  // ---------------------------------------------------------------- Deterministic PRNG
  function createMulberry32(seed) {
    var a = (Number(seed) >>> 0) || 42;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createGauss(rng) {
    var spare = null;
    return function (mean, vol) {
      var z;
      if (spare !== null) {
        z = spare;
        spare = null;
      } else {
        var u = 0;
        var v = 0;
        while (u <= 1e-12) u = rng();
        while (v <= 1e-12) v = rng();
        var mag = Math.sqrt(-2.0 * Math.log(u));
        z = mag * Math.cos(2.0 * Math.PI * v);
        spare = mag * Math.sin(2.0 * Math.PI * v);
      }
      return mean + z * vol;
    };
  }

  // ---------------------------------------------------------------- Cashflow (mirrors simulator/stress_test.py v0.1)
  function workingAnnualFlow(p, age) {
    var t = Math.pow(1 + p.inflation, age - p.age);
    var premium = age < p.premiumUntilAge ? p.annualPremium : 0.0;
    return p.annualIncomeNet * t - p.annualLivingCost * t - premium;
  }

  function stoppedAnnualOutflow(p, age) {
    var out = p.annualLivingCostAfterStop * Math.pow(1 + p.inflation, age - p.stopAge);
    if (age < p.premiumUntilAge) {
      out += p.annualPremium;
    }
    if (age < p.pensionAge) {
      out += p.socialInsuranceAnnual;
    }
    return out;
  }

  function stoppedAnnualInflow(p, age) {
    var inc = 0.0;
    if (age >= p.policyWithdrawStartAge) {
      inc += p.policyWithdrawMonthly * 12 * Math.pow(1 + p.inflation, age - p.policyWithdrawStartAge);
    }
    if (age >= p.pensionAge) {
      inc += p.pensionMonthly * 12 * Math.pow(1 + p.inflation, age - p.pensionAge);
    }
    return inc;
  }

  // ---------------------------------------------------------------- 1. Shock test
  function shockTest(p) {
    var outflow = p.annualLivingCost;
    if (p.age < p.premiumUntilAge) {
      outflow += p.annualPremium;
    }
    if (p.age < p.pensionAge) {
      outflow += p.socialInsuranceAnnual;
    }
    var inflowNow = stoppedAnnualInflow(p, p.age);
    var netMonth = (outflow - inflowNow) / 12.0;
    var liquid = p.liquidAssets;
    var universal = p.universalAccount;
    if (netMonth <= 0) {
      return {
        outflow_year: outflow,
        net_month: netMonth,
        months_liquid: Infinity,
        months_total: Infinity
      };
    }
    return {
      outflow_year: outflow,
      net_month: netMonth,
      months_liquid: liquid / netMonth,
      months_total: (liquid + universal) / netMonth
    };
  }

  // ---------------------------------------------------------------- 2. Gap table
  function gapTable(p) {
    var rows = [];
    var totalGap = 0.0;
    var peakRow = null;
    for (var age = p.stopAge; age <= p.pensionAge; age++) {
      var out = stoppedAnnualOutflow(p, age);
      var inc = stoppedAnnualInflow(p, age);
      var gap = out - inc;
      if (gap > 0) totalGap += gap;
      var row = { age: age, outflow: out, inflow: inc, gap: gap };
      rows.push(row);
      if (!peakRow || row.gap > peakRow.gap) {
        peakRow = row;
      }
    }
    return {
      rows: rows,
      total_gap: totalGap,
      peak_row: peakRow
    };
  }

  // ---------------------------------------------------------------- 3. Monte Carlo
  function percentileSorted(arr, q) {
    if (!arr.length) return 0.0;
    var idx = Math.min(arr.length - 1, Math.max(0, Math.round(q * (arr.length - 1))));
    return arr[idx];
  }

  function simulatePath(p, gaussFn, crash, trackSeries) {
    var liquid = Number(p.liquidAssets);
    var universal = Number(p.universalAccount);
    var locked = Number(p.policyCashValueLocked);
    var mean = p.returnMean;
    var vol = p.returnVol;
    var endAge = p.endAge;
    var stopAge = p.stopAge;
    var years = endAge - p.age;
    var series = trackSeries ? new Array(years + 1) : null;
    if (trackSeries) {
      series[0] = liquid + universal + locked;
    }

    for (var age = p.age; age < endAge; age++) {
      var stepIdx = age - p.age + 1;
      var r = gaussFn(mean, vol);
      if (crash && age === stopAge) {
        r = -0.30;
      } else if (crash && age === stopAge + 1) {
        r = -0.15;
      } else if (crash && age === stopAge + 2) {
        r = -0.10;
      }

      liquid *= 1 + r;
      universal *= 1 + p.universalRate;
      locked *= 1 + p.universalRate;

      if (age < stopAge) {
        liquid += workingAnnualFlow(p, age);
      } else {
        var gap = stoppedAnnualOutflow(p, age) - stoppedAnnualInflow(p, age);
        if (gap > 0) {
          var pay = Math.min(liquid, gap);
          liquid -= pay;
          gap -= pay;
          if (gap > 0) {
            var pay2 = Math.min(universal, gap);
            universal -= pay2;
            gap -= pay2;
            if (gap > 0) {
              if (trackSeries) {
                for (var k = stepIdx; k <= years; k++) series[k] = 0.0;
              }
              return { ok: false, end: 0.0, series: series };
            }
          }
        }
      }

      if (trackSeries) {
        series[stepIdx] = Math.max(0.0, liquid + universal + locked);
      }
    }

    return { ok: true, end: liquid + universal + locked, series: series };
  }

  function monteCarlo(p, opts) {
    var options = opts || {};
    var crash = Boolean(options.crash);
    var seed = options.seed !== undefined ? Number(options.seed) : 42;
    var trackSeries = Boolean(options.trackSeries);
    var sims = Math.max(100, Math.min(50000, Math.round(Number(p.sims) || 5000)));
    var rng = createMulberry32(seed);
    var gaussFn = createGauss(rng);

    var ok = 0;
    var ends = [];
    var years = p.endAge - p.age;
    var buckets = null;
    if (trackSeries) {
      buckets = new Array(years + 1);
      for (var t = 0; t <= years; t++) buckets[t] = new Array(sims);
    }

    for (var i = 0; i < sims; i++) {
      var res = simulatePath(p, gaussFn, crash, trackSeries);
      if (res.ok) {
        ok += 1;
        ends.push(res.end);
      }
      if (trackSeries) {
        for (var y = 0; y <= years; y++) {
          buckets[y][i] = res.series[y];
        }
      }
    }

    ends.sort(function (a, b) { return a - b; });
    var deflator = Math.pow(1 + p.inflation, Math.max(0, p.endAge - p.age));
    var p10 = percentileSorted(ends, 0.10);
    var p50 = percentileSorted(ends, 0.50);
    var p90 = percentileSorted(ends, 0.90);

    var trajectory = null;
    if (trackSeries) {
      var ages = [];
      var nomP10 = [], nomP50 = [], nomP90 = [];
      var realP10 = [], realP50 = [], realP90 = [];
      for (var step = 0; step <= years; step++) {
        var arr = buckets[step];
        arr.sort(function (a, b) { return a - b; });
        var q10 = percentileSorted(arr, 0.10);
        var q50 = percentileSorted(arr, 0.50);
        var q90 = percentileSorted(arr, 0.90);
        var d = Math.pow(1 + p.inflation, step);
        ages.push(p.age + step);
        nomP10.push(q10);
        nomP50.push(q50);
        nomP90.push(q90);
        realP10.push(q10 / d);
        realP50.push(q50 / d);
        realP90.push(q90 / d);
      }
      trajectory = {
        ages: ages,
        nominal: { p10: nomP10, p50: nomP50, p90: nomP90 },
        real: { p10: realP10, p50: realP50, p90: realP90 }
      };
    }

    return {
      sims: sims,
      seed: seed,
      crash: crash,
      success_rate: (ok / sims) * 100.0,
      deflator: deflator,
      p10: p10,
      p50: p50,
      p90: p90,
      real_p10: p10 / deflator,
      real_p50: p50 / deflator,
      real_p90: p90 / deflator,
      trajectory: trajectory
    };
  }

  // ---------------------------------------------------------------- 4. 2D Sensitivity Matrix
  function sensitivityMatrix(p, opts) {
    var options = opts || {};
    var crash = options.crash !== undefined ? Boolean(options.crash) : true;
    var seed = options.seed !== undefined ? Number(options.seed) : 42;
    var simsPerCell = Math.max(400, Math.min(2000, Math.round(options.simsPerCell || 1000)));
    var meanCandidates = options.means || [0.05, 0.06, 0.07, 0.08];
    var stopOffsets = options.stopOffsets || [-3, 0, 3];

    var stopAges = [];
    stopOffsets.forEach(function (off) {
      var candidate = Math.round(p.stopAge + off);
      if (candidate >= p.age && candidate < p.endAge && stopAges.indexOf(candidate) === -1) {
        stopAges.push(candidate);
      }
    });
    if (stopAges.indexOf(p.stopAge) === -1) stopAges.push(p.stopAge);
    stopAges.sort(function (a, b) { return a - b; });

    var rows = meanCandidates.map(function (mu) {
      var cells = stopAges.map(function (sAge) {
        var copy = Object.assign({}, p, {
          returnMean: mu,
          stopAge: sAge,
          sims: simsPerCell
        });
        var res = monteCarlo(copy, { crash: crash, seed: seed, trackSeries: false });
        return {
          returnMean: mu,
          stopAge: sAge,
          isBase: Math.abs(mu - p.returnMean) < 1e-6 && sAge === p.stopAge,
          success_rate: res.success_rate,
          p50: res.p50,
          real_p50: res.real_p50
        };
      });
      return { returnMean: mu, cells: cells };
    });

    return {
      crash: crash,
      simsPerCell: simsPerCell,
      stopAges: stopAges,
      rows: rows
    };
  }

  // ---------------------------------------------------------------- Validation for profile.json import/export
  function validateProfile(raw) {
    var errors = [];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { ok: false, errors: ["JSON 根节点必须是一个对象。"], profile: null };
    }
    var out = {};
    if (typeof raw._note === "string") out._note = raw._note;
    out.name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "custom-profile";

    REQUIRED_NUMERIC_FIELDS.forEach(function (k) {
      var v = raw[k];
      if (v === undefined || v === null || v === "") {
        errors.push("缺少必需字段：" + k);
        return;
      }
      var num = Number(v);
      if (!isFinite(num)) {
        errors.push("字段 " + k + " 必须是有效数字。");
        return;
      }
      out[k] = num;
    });

    if (!errors.length) {
      if (out.age < 18 || out.age > 95) errors.push("当前年龄 age 应在 18–95 之间。");
      if (out.stopAge < out.age) errors.push("计划停工年龄 stopAge 不能小于当前年龄 age。");
      if (out.endAge <= out.age || out.endAge > 120) errors.push("模拟终止年龄 endAge 需大于当前年龄且不超过 120。");
      if (out.pensionAge < out.age) errors.push("领养老金年龄 pensionAge 不能小于当前年龄。");
      if (out.sims < 100 || out.sims > 50000) errors.push("模拟路径数 sims 应在 100–50,000 之间。");
      if (out.returnVol < 0 || out.returnVol > 1) errors.push("股票年波动率 returnVol 应在 0–1 之间（小数形式，如 0.18）。");
      if (out.inflation < -0.05 || out.inflation > 0.25) errors.push("通胀率 inflation 应在 -0.05–0.25 之间（小数形式，如 0.025）。");
    }

    return {
      ok: errors.length === 0,
      errors: errors,
      profile: errors.length === 0 ? out : null
    };
  }

  return {
    REQUIRED_NUMERIC_FIELDS: REQUIRED_NUMERIC_FIELDS,
    PRESETS: PRESETS,
    createMulberry32: createMulberry32,
    createGauss: createGauss,
    workingAnnualFlow: workingAnnualFlow,
    stoppedAnnualOutflow: stoppedAnnualOutflow,
    stoppedAnnualInflow: stoppedAnnualInflow,
    shockTest: shockTest,
    gapTable: gapTable,
    simulatePath: simulatePath,
    monteCarlo: monteCarlo,
    sensitivityMatrix: sensitivityMatrix,
    validateProfile: validateProfile
  };
});
