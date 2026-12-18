#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ai-fire-50 站点守门校验脚本（纯 Python 3 标准库）

五项自动化校验：
  1. 站内相对链接、锚点、静态资源完整性与零外部 CDN 依赖检查；
  2. assets/library-data.js 与 doc/ 全部真实 Markdown 文件 100% 一致性检查；
  3. simulator/engine.js（经 Node 执行）与 simulator/stress_test.py 数值与同种子可复现性核对；
  4. 隐私与合规红线关键词扫描（防止私人家庭底账或荐股/荐基内容泄漏至公开站点）；
  5. 图片与品牌视觉资产完整性及体积守门检查（HTML img/source/og:image/twitter:image + README.md 本地引用）。

用法：
  python3 scripts/check_site.py
"""

import importlib.util
import json
import math
import os
import re
import shutil
import subprocess
import sys
from html.parser import HTMLParser
from urllib.parse import urlsplit

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML_PAGES = [
    "index.html",
    "simulator/index.html",
    "questions.html",
    "library.html",
]
PUBLIC_WEB_FILES = [
    "index.html",
    "simulator/index.html",
    "simulator/engine.js",
    "simulator/charts.js",
    "questions.html",
    "library.html",
    "assets/site.css",
    "assets/site.js",
    "assets/favicon.svg",
    "assets/logo.svg",
]

PAGES_ORIGIN = "https://moxueliang.github.io/ai-fire-50/"
MAX_WEBP_BYTES = 400 * 1024
MAX_RASTER_BYTES = 600 * 1024

# Private family-party/FIRE-50 details & compliance redlines forbidden in public site code
PRIVACY_PATTERNS = [
    (r"1985-12-08", "私人出生日期"),
    (r"海峰", "家人姓名"),
    (r"体育西", "私人居住地址"),
    (r"南宁.{0,6}房|佛山.{0,6}公寓", "私人房产细节"),
    (r"华夏金管家|陆家嘴增额寿|中汇增额寿", "具体保司保单明细"),
    (r"293,?753|160,?683|417,?560|908,?947", "私人精确保单现价"),
    (r"1r_RLVolz8wPOa6_b8KLN8VtLBwDXmU4kaWUzZffB9Ws", "私人 Google Docs ID"),
    (r"部门.{0,8}解散|二次赔偿", "私人雇主变动信息"),
    (r"009051|159696", "具体基金代码（公开网页禁止具体标的推荐/调仓）"),
    (r"承诺年化|稳赚不赔|推荐买入", "违规收益承诺或荐股表述"),
]


class PageInspector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.links = []  # (tag, attr, value)
        self.external_assets = []
        self.has_title = False
        self.in_title = False
        self.title_text = ""
        self.metas = {}
        self.has_favicon = False

    def handle_starttag(self, tag, attrs):
        ad = dict(attrs)
        if "id" in ad and ad["id"]:
            self.ids.add(ad["id"])
        if tag == "title":
            self.in_title = True
        if tag == "meta":
            name = ad.get("name") or ad.get("property")
            if name and "content" in ad:
                self.metas[name] = ad["content"]
        if tag == "link":
            rel = (ad.get("rel") or "").lower()
            href = ad.get("href") or ""
            if "icon" in rel and href:
                self.has_favicon = True
            if href:
                self.links.append((tag, "href", href))
                if "stylesheet" in rel and re.match(r"^https?://", href):
                    self.external_assets.append(href)
        if tag == "script":
            src = ad.get("src") or ""
            if src:
                self.links.append((tag, "src", src))
                if re.match(r"^https?://", src):
                    self.external_assets.append(src)
        if tag in ("a", "img"):
            attr = "href" if tag == "a" else "src"
            val = ad.get(attr) or ""
            if val:
                self.links.append((tag, attr, val))
        if tag == "source":
            srcset = ad.get("srcset") or ""
            if srcset:
                for entry in srcset.split(","):
                    url_part = entry.strip().split()[0] if entry.strip() else ""
                    if url_part:
                        self.links.append((tag, "srcset", url_part))

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
            if self.title_text.strip():
                self.has_title = True

    def handle_data(self, data):
        if self.in_title:
            self.title_text += data


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def check_links_and_assets():
    errors = []
    parsed = {}

    for rel in HTML_PAGES:
        abs_p = os.path.join(ROOT, rel)
        if not os.path.exists(abs_p):
            errors.append(f"缺少页面文件：{rel}")
            continue
        p = PageInspector()
        with open(abs_p, "r", encoding="utf-8") as fh:
            p.feed(fh.read())
        parsed[rel] = p

        if not p.has_title:
            errors.append(f"{rel} 缺少 <title>")
        for meta_key in ("description", "og:title", "color-scheme"):
            if meta_key not in p.metas:
                errors.append(f"{rel} 缺少 <meta {meta_key}>")
        if not p.has_favicon:
            errors.append(f"{rel} 缺少 favicon 声明")
        if p.external_assets:
            errors.append(f"{rel} 存在外部 CDN 依赖：{p.external_assets}")

    # Validate local relative links & anchors
    for rel, p in parsed.items():
        base_dir = os.path.dirname(os.path.join(ROOT, rel))
        for tag, attr, raw in p.links:
            if raw.startswith(("http://", "https://", "mailto:", "javascript:", "data:")):
                continue
            sp = urlsplit(raw)
            path_part = sp.path
            frag = sp.fragment

            if not path_part:
                target_rel = rel
                target_abs = os.path.join(ROOT, rel)
            else:
                target_abs = os.path.normpath(os.path.join(base_dir, path_part))
                if os.path.isdir(target_abs):
                    target_abs = os.path.join(target_abs, "index.html")
                if not os.path.exists(target_abs):
                    errors.append(f"{rel} 中的 {tag}[{attr}]=\"{raw}\" 指向不存在的文件")
                    continue
                target_rel = os.path.relpath(target_abs, ROOT).replace(os.sep, "/")

            if frag and target_rel in parsed:
                if frag not in parsed[target_rel].ids:
                    errors.append(f"{rel} 中的锚点 \"{raw}\" 在 {target_rel} 中未找到 id=\"{frag}\"")

    return errors


def check_library_sync():
    errors = []
    builder = load_module("build_library_data", os.path.join(ROOT, "scripts", "build_library_data.py"))
    docs = builder.collect_docs()
    if len(docs) != 70:
        errors.append(f"doc/ 下 Markdown 数量应为 70，实测 {len(docs)}")

    expected_js = builder.render_js(docs)
    lib_path = os.path.join(ROOT, "assets", "library-data.js")
    if not os.path.exists(lib_path):
        errors.append("缺少 assets/library-data.js")
        return errors

    with open(lib_path, "r", encoding="utf-8") as fh:
        actual_js = fh.read()
    if actual_js != expected_js:
        errors.append("assets/library-data.js 与 doc/**/*.md 不同步，请重跑 python3 scripts/build_library_data.py")

    for d in docs:
        abs_doc = os.path.join(ROOT, d["path"])
        if not os.path.exists(abs_doc):
            errors.append(f"library-data.js 引用了不存在的文档：{d['path']}")
        if not d["title"] or not d["summary"] or not d["category"]:
            errors.append(f"文档元数据不完整：{d['path']}")

    return errors


def check_engine_parity():
    errors = []
    profile_path = os.path.join(ROOT, "examples", "xiongzifeng-41-2kids", "profile.json")
    with open(profile_path, "r", encoding="utf-8") as fh:
        profile = json.load(fh)

    st = load_module("stress_test", os.path.join(ROOT, "simulator", "stress_test.py"))
    py_shock = st.shock_test(profile)
    py_gaps = st.gap_table(profile)
    py_total_gap = sum(max(0.0, r["gap"]) for r in py_gaps)
    py_mc_norm = st.monte_carlo(profile, crash=False, seed=42)
    py_mc_crash = st.monte_carlo(profile, crash=True, seed=42)

    node_bin = shutil.which("node")
    if not node_bin:
        errors.append("未找到 node 可执行文件，无法执行 simulator/engine.js 数值校验")
        return errors

    js_probe = r"""
const fs = require("fs");
const E = require("./simulator/engine.js");
const p = JSON.parse(fs.readFileSync("./examples/xiongzifeng-41-2kids/profile.json", "utf8"));
const shock = E.shockTest(p);
const gaps = E.gapTable(p);
const mcNorm1 = E.monteCarlo(p, { crash: false, seed: 42, trackSeries: true });
const mcNorm2 = E.monteCarlo(p, { crash: false, seed: 42, trackSeries: false });
const mcCrash = E.monteCarlo(p, { crash: true, seed: 42, trackSeries: true });
const founderPreset = E.PRESETS.founder.profile;
const valOk = E.validateProfile(p).ok;
const valBad = E.validateProfile({ age: 40 }).ok;
console.log(JSON.stringify({
  shock,
  gaps,
  mcNorm1: { success_rate: mcNorm1.success_rate, p10: mcNorm1.p10, p50: mcNorm1.p50, p90: mcNorm1.p90, real_p50: mcNorm1.real_p50, deflator: mcNorm1.deflator, trajLen: mcNorm1.trajectory.ages.length },
  mcNorm2: { success_rate: mcNorm2.success_rate, p10: mcNorm2.p10, p50: mcNorm2.p50, p90: mcNorm2.p90 },
  mcCrash: { success_rate: mcCrash.success_rate, p10: mcCrash.p10, p50: mcCrash.p50, p90: mcCrash.p90 },
  founderPreset,
  valOk,
  valBad
}));
"""
    proc = subprocess.run([node_bin, "-e", js_probe], cwd=ROOT, capture_output=True, text=True)
    if proc.returncode != 0:
        errors.append(f"Node 运行 simulator/engine.js 失败：{proc.stderr.strip()}")
        return errors

    js = json.loads(proc.stdout)

    # 1) Exact parity on shock_test
    for k in ("outflow_year", "net_month", "months_liquid", "months_total"):
        if not math.isclose(py_shock[k], js["shock"][k], rel_tol=1e-9, abs_tol=1e-6):
            errors.append(f"shock_test.{k} 不一致：py={py_shock[k]} vs js={js['shock'][k]}")

    # 2) Exact parity on gap_table
    if len(py_gaps) != len(js["gaps"]["rows"]):
        errors.append(f"gap_table 行数不一致：py={len(py_gaps)} vs js={len(js['gaps']['rows'])}")
    else:
        for r_py, r_js in zip(py_gaps, js["gaps"]["rows"]):
            if r_py["age"] != r_js["age"]:
                errors.append(f"gap_table 年龄不一致：{r_py['age']} vs {r_js['age']}")
            for k in ("outflow", "inflow", "gap"):
                if not math.isclose(r_py[k], r_js[k], rel_tol=1e-9, abs_tol=1e-6):
                    errors.append(f"gap_table[{r_py['age']}].{k} 不一致：py={r_py[k]} vs js={r_js[k]}")
    if not math.isclose(py_total_gap, js["gaps"]["total_gap"], rel_tol=1e-9, abs_tol=1e-6):
        errors.append(f"gap_table total_gap 不一致：py={py_total_gap} vs js={js['gaps']['total_gap']}")

    # 3) Exact determinism with same seed
    for k in ("success_rate", "p10", "p50", "p90"):
        if js["mcNorm1"][k] != js["mcNorm2"][k]:
            errors.append(f"engine.js 同种子不可复现（{k}）：{js['mcNorm1'][k]} vs {js['mcNorm2'][k]}")

    # 4) Statistical alignment on 5000-path Monte Carlo (different PRNG streams: MT19937 vs Mulberry32)
    if abs(py_mc_norm["success_rate"] - js["mcNorm1"]["success_rate"]) > 1.5:
        errors.append(f"常规蒙特卡洛不破产率偏差过大：py={py_mc_norm['success_rate']:.2f}% vs js={js['mcNorm1']['success_rate']:.2f}%")
    if abs(py_mc_crash["success_rate"] - js["mcCrash"]["success_rate"]) > 2.0:
        errors.append(f"大跌蒙特卡洛不破产率偏差过大：py={py_mc_crash['success_rate']:.2f}% vs js={js['mcCrash']['success_rate']:.2f}%")
    if abs(py_mc_norm["p50"] - js["mcNorm1"]["p50"]) / max(1.0, py_mc_norm["p50"]) > 0.05:
        errors.append(f"常规 P50 偏差超过 5%：py={py_mc_norm['p50']:.0f} vs js={js['mcNorm1']['p50']:.0f}")

    # 5) Founder preset parity with examples/xiongzifeng-41-2kids/profile.json
    for k, v in profile.items():
        if k == "_note":
            continue
        if js["founderPreset"].get(k) != v:
            errors.append(f"PRESETS.founder.{k} 与 examples/profile.json 不一致：{js['founderPreset'].get(k)} vs {v}")

    # 6) Validator sanity
    if not js["valOk"] or js["valBad"]:
        errors.append("engine.js validateProfile 校验行为异常")

    return errors


def check_privacy_and_compliance():
    errors = []
    for rel in PUBLIC_WEB_FILES:
        abs_p = os.path.join(ROOT, rel)
        if not os.path.exists(abs_p):
            errors.append(f"缺少公开资源文件：{rel}")
            continue
        with open(abs_p, "r", encoding="utf-8") as fh:
            content = fh.read()
        for pat, desc in PRIVACY_PATTERNS:
            if re.search(pat, content):
                errors.append(f"隐私/合规扫描命中（{desc}）于 {rel}")

    # Ensure my-plan/ is ignored in .gitignore and not tracked
    gi_path = os.path.join(ROOT, ".gitignore")
    if os.path.exists(gi_path):
        with open(gi_path, "r", encoding="utf-8") as fh:
            gi = fh.read()
        if "my-plan/" not in gi:
            errors.append(".gitignore 未包含 my-plan/ 忽略规则")
    tracked = subprocess.run(["git", "ls-files", "my-plan"], cwd=ROOT, capture_output=True, text=True)
    if tracked.stdout.strip():
        errors.append(f"发现被 git 追踪的私有目录文件：{tracked.stdout.strip()}")

    return errors


def _check_image_file_size(abs_path, label, errors):
    if not os.path.exists(abs_path):
        errors.append(f"{label} 指向不存在的图片文件：{os.path.relpath(abs_path, ROOT)}")
        return
    size = os.path.getsize(abs_path)
    if size <= 0:
        errors.append(f"{label} 图片文件为空：{os.path.relpath(abs_path, ROOT)}")
        return
    ext = os.path.splitext(abs_path)[1].lower()
    if ext == ".webp" and size > MAX_WEBP_BYTES:
        errors.append(f"{label} WebP 体积超限（{size/1024:.1f} KB > {MAX_WEBP_BYTES//1024} KB）：{os.path.relpath(abs_path, ROOT)}")
    elif ext in (".jpg", ".jpeg", ".png") and size > MAX_RASTER_BYTES:
        errors.append(f"{label} JPG/PNG 体积超限（{size/1024:.1f} KB > {MAX_RASTER_BYTES//1024} KB）：{os.path.relpath(abs_path, ROOT)}")


def check_image_assets():
    errors = []
    checked_paths = set()

    # 1) HTML <img>, <source srcset>, og:image, twitter:image
    for rel in HTML_PAGES:
        abs_p = os.path.join(ROOT, rel)
        if not os.path.exists(abs_p):
            continue
        p = PageInspector()
        with open(abs_p, "r", encoding="utf-8") as fh:
            p.feed(fh.read())

        base_dir = os.path.dirname(abs_p)
        for tag, attr, raw in p.links:
            if tag not in ("img", "source"):
                continue
            if raw.startswith(("http://", "https://", "data:")):
                errors.append(f"{rel} 中的 {tag}[{attr}]=\"{raw}\" 不应引用外部或内联图片")
                continue
            sp = urlsplit(raw)
            target_abs = os.path.normpath(os.path.join(base_dir, sp.path))
            _check_image_file_size(target_abs, f"{rel} {tag}[{attr}]", errors)
            checked_paths.add(target_abs)

        for meta_key in ("og:image", "twitter:image"):
            val = p.metas.get(meta_key)
            if not val:
                errors.append(f"{rel} 缺少 <meta {meta_key}>")
                continue
            if val.startswith(PAGES_ORIGIN):
                rel_asset = val[len(PAGES_ORIGIN):]
                target_abs = os.path.normpath(os.path.join(ROOT, rel_asset))
                _check_image_file_size(target_abs, f"{rel} meta[{meta_key}]", errors)
                checked_paths.add(target_abs)
            else:
                errors.append(f"{rel} 的 {meta_key} 未指向本站 GitHub Pages 资产：{val}")

        if p.metas.get("twitter:card") != "summary_large_image":
            errors.append(f"{rel} 的 twitter:card 应为 summary_large_image，实测 {p.metas.get('twitter:card')!r}")

    # 2) README.md local image references (Markdown ![alt](path) and HTML <img src="path">)
    readme_abs = os.path.join(ROOT, "README.md")
    if not os.path.exists(readme_abs):
        errors.append("缺少 README.md")
    else:
        with open(readme_abs, "r", encoding="utf-8") as fh:
            readme = fh.read()
        md_imgs = re.findall(r"!\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)", readme)
        html_imgs = re.findall(r"<img\b[^>]*\bsrc=[\"']([^\"']+)[\"']", readme, flags=re.IGNORECASE)
        all_readme_imgs = md_imgs + html_imgs
        if not all_readme_imgs:
            errors.append("README.md 未引用任何本地视觉/品牌图片")
        for raw in all_readme_imgs:
            if raw.startswith(("http://", "https://", "data:")):
                continue
            sp = urlsplit(raw)
            target_abs = os.path.normpath(os.path.join(ROOT, sp.path))
            _check_image_file_size(target_abs, "README.md 图片", errors)
            checked_paths.add(target_abs)

    # 3) Also enforce size limits on every raster/webp file under assets/
    assets_dir = os.path.join(ROOT, "assets")
    for dirpath, _, filenames in os.walk(assets_dir):
        for fn in filenames:
            ext = os.path.splitext(fn)[1].lower()
            if ext in (".webp", ".jpg", ".jpeg", ".png"):
                abs_f = os.path.join(dirpath, fn)
                if abs_f not in checked_paths:
                    _check_image_file_size(abs_f, "assets/ 图片资产", errors)

    return errors


def main():
    checks = [
        ("1. 站内链接、锚点与零外部 CDN 检查", check_links_and_assets),
        ("2. library-data.js 与 doc/ 70 篇 100% 同步检查", check_library_sync),
        ("3. simulator/engine.js 与 stress_test.py 数值与可复现核对", check_engine_parity),
        ("4. 隐私与合规红线扫描", check_privacy_and_compliance),
        ("5. 图片与品牌资产完整性及体积守门检查", check_image_assets),
    ]

    all_ok = True
    for label, fn in checks:
        errs = fn()
        if errs:
            all_ok = False
            print(f"[FAIL] {label}")
            for e in errs:
                print(f"  - {e}")
        else:
            print(f"[PASS] {label}")

    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
