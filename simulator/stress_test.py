#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ai-fire-50 · 压力测试引擎（零依赖，纯 Python 标准库）

三个测试：
  1. 断薪冲击测试：明天就没工资了，活钱能硬撑几个月？（不算割肉锁死资产）
  2. 空窗缺口表：从计划停工年龄到领养老金，每年真实的现金缺口有多大？
  3. 蒙特卡洛：5,000 条路径跑到 endAge，看不破产率、中位余额，
     并可叠加「停工当年起连跌三年（-30%/-15%/-10%）」的极端情景。

用法：
  python3 stress_test.py examples/xiongzifeng-41-2kids/profile.json
  python3 stress_test.py examples/xiongzifeng-41-2kids/profile.json --crash
  python3 stress_test.py examples/xiongzifeng-41-2kids/profile.json --sims 2000 --end-age 95
"""

import argparse
import json
import math
import random
import sys

# ---------------------------------------------------------------- 现金流函数

def working_annual_flow(p, age):
    """上班时某一年扣掉开销和保费后，能进活钱（定投+余钱）的净现金流。"""
    t = (1 + p["inflation"]) ** (age - p["age"])
    premium = p["annualPremium"] if age < p["premiumUntilAge"] else 0.0
    return p["annualIncomeNet"] * t - p["annualLivingCost"] * t - premium


def stopped_annual_outflow(p, age):
    """不上班某一年（以当前名义金额）的刚性现金流出。"""
    out = p["annualLivingCostAfterStop"] * (1 + p["inflation"]) ** (age - p["stopAge"])
    if age < p["premiumUntilAge"]:
        out += p["annualPremium"]
    if age < p["pensionAge"]:
        out += p["socialInsuranceAnnual"]
    return out


def stopped_annual_inflow(p, age):
    """不上班某一年开始能领到的现金（保单减保 + 养老金，随通胀调整）。"""
    inc = 0.0
    if age >= p["policyWithdrawStartAge"]:
        inc += p["policyWithdrawMonthly"] * 12 * (1 + p["inflation"]) ** (age - p["policyWithdrawStartAge"])
    if age >= p["pensionAge"]:
        inc += p["pensionMonthly"] * 12 * (1 + p["inflation"]) ** (age - p["pensionAge"])
    return inc


# ---------------------------------------------------------------- 1. 断薪冲击

def shock_test(p):
    """现在立刻断薪：活钱能撑几个月、算上 3.5% 老账户又能撑几个月。"""
    # 断薪发生在计划停工之前：养娃开销按当下（未降档）算，保费和社保照掏
    outflow = p["annualLivingCost"]
    if p["age"] < p["premiumUntilAge"]:
        outflow += p["annualPremium"]
    if p["age"] < p["pensionAge"]:
        outflow += p["socialInsuranceAnnual"]
    # 断薪发生在计划停工之前，减保还没开始，只能吃活钱
    inflow_now = stopped_annual_inflow(p, p["age"])
    net_month = (outflow - inflow_now) / 12.0
    liquid = p["liquidAssets"]
    universal = p["universalAccount"]
    if net_month <= 0:
        return {"outflow_year": outflow, "net_month": net_month,
                "months_liquid": math.inf, "months_total": math.inf}
    months_liquid = liquid / net_month
    # 第二道防线：3.5% 老账户一起烧完的月数（利息在烧，近似按线性算，偏保守）
    months_total = (liquid + universal) / net_month
    return {
        "outflow_year": outflow,
        "net_month": net_month,
        "months_liquid": months_liquid,
        "months_total": months_total,
    }


# ---------------------------------------------------------------- 2. 空窗缺口表

def gap_table(p):
    rows = []
    for age in range(p["stopAge"], p["pensionAge"] + 1):
        out = stopped_annual_outflow(p, age)
        inc = stopped_annual_inflow(p, age)
        rows.append({
            "age": age,
            "outflow": out,
            "inflow": inc,
            "gap": out - inc,
        })
    return rows


# ---------------------------------------------------------------- 3. 蒙特卡洛

def simulate_path(p, rng, crash=False):
    """
    返回 (是否不破产, 终值)。
    资产桶：
      - liquid：股票/基金活钱，按随机收益涨跌，负数缺口从这里出
      - universal：3.5% 老账户，liquid 不够时顶上
      - 保单锁死现价不计入可动用资产（只体现在减保月领里）
    """
    liquid = float(p["liquidAssets"])
    universal = float(p["universalAccount"])
    locked = float(p["policyCashValueLocked"])
    mean, vol = p["returnMean"], p["returnVol"]
    end_age = p["endAge"]
    stop_age = p["stopAge"]

    for age in range(p["age"], end_age):
        year = age - p["age"]
        r = rng.gauss(mean, vol)
        if crash and age == stop_age:
            r = -0.30
        elif crash and age == stop_age + 1:
            r = -0.15
        elif crash and age == stop_age + 2:
            r = -0.10
        liquid *= (1 + r)
        universal *= (1 + p["universalRate"])
        locked *= (1 + p["universalRate"])  # 仅作展示，不参与提款

        if age < stop_age:
            # 上班：定投 + 余钱都进活钱桶（annualInvest 已含在净现金流里）
            liquid += working_annual_flow(p, age)
        else:
            gap = stopped_annual_outflow(p, age) - stopped_annual_inflow(p, age)
            if gap > 0:
                pay = min(liquid, gap)
                liquid -= pay
                gap -= pay
                if gap > 0:
                    pay2 = min(universal, gap)
                    universal -= pay2
                    gap -= pay2
                    if gap > 0:
                        return False, 0.0

    return True, liquid + universal + locked


def monte_carlo(p, crash=False, seed=42):
    rng = random.Random(seed)
    ok = 0
    ends = []
    for _ in range(p["sims"]):
        good, end_v = simulate_path(p, rng, crash=crash)
        if good:
            ok += 1
            ends.append(end_v)
    ends.sort()

    def pct(q):
        if not ends:
            return 0.0
        idx = min(len(ends) - 1, max(0, int(round(q * (len(ends) - 1)))))
        return ends[idx]

    return {
        "success_rate": ok / p["sims"] * 100.0,
        "p10": pct(0.10),
        "p50": pct(0.50),
        "p90": pct(0.90),
    }


# ---------------------------------------------------------------- 输出

def wan(x):
    return f"{x / 10000:.1f}万"


def main():
    ap = argparse.ArgumentParser(description="ai-fire-50 压力测试引擎")
    ap.add_argument("profile", help="家庭账本基线 JSON")
    ap.add_argument("--crash", action="store_true", help="叠加停工当年起连跌三年（-30%%/-15%%/-10%%）")
    ap.add_argument("--sims", type=int, default=None, help="覆盖模拟次数")
    ap.add_argument("--end-age", type=int, default=None, help="覆盖模拟终止年龄")
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    with open(args.profile, "r", encoding="utf-8") as f:
        p = json.load(f)
    if args.sims:
        p["sims"] = args.sims
    if args.end_age:
        p["endAge"] = args.end_age

    print("=" * 66)
    print(p.get("name", args.profile))
    print(f"年龄 {p['age']} → 计划停工 {p['stopAge']} → 领养老金 {p['pensionAge']}，模拟到 {p['endAge']} 岁")
    print("=" * 66)

    print("\n【1】明天断薪：活钱能硬撑多久？")
    s = shock_test(p)
    print(f"  断薪后年度刚性流出：{wan(s['outflow_year'])}（照常养娃 + 保费 + 自缴社保）")
    print(f"  月净流出：{s['net_month']:,.0f} 元")
    print(f"  只靠活钱（{wan(p['liquidAssets'])}）：撑 {s['months_liquid']:.1f} 个月")
    print(f"  再算上 3.5% 老账户（{wan(p['universalAccount'])}）：撑 {s['months_total']:.1f} 个月")

    print("\n【2】空窗缺口：从停工到领养老金，每年缺口多少？")
    print(f"  {'年龄':>4}{'流出':>12}{'流入':>12}{'缺口':>12}")
    total_gap = 0.0
    for row in gap_table(p):
        total_gap += max(0.0, row["gap"])
        print(f"  {row['age']:>4}{wan(row['outflow']):>12}{wan(row['inflow']):>12}{wan(row['gap']):>12}")
    print(f"  空窗期累计缺口合计：{wan(total_gap)}")

    print("\n【3】蒙特卡洛：%s" % ("停工撞上三年大跌（-30%/-15%/-10%）" if args.crash else "常规随机市场"))
    m = monte_carlo(p, crash=args.crash, seed=args.seed)
    print(f"  模拟 {p['sims']:,} 条路径，不破产率：{m['success_rate']:.1f}%")
    print(f"  {p['endAge']} 岁末余额：P10 {wan(m['p10'])} / P50 {wan(m['p50'])} / P90 {wan(m['p90'])}")

    print("\n提示：结果不是预言，是用来戳破『平均年化直线复利』幻觉的压力表。")
    print("      改你自己的 profile.json，重跑几遍，看哪几个数字一改就翻车。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
