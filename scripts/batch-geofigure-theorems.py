#!/usr/bin/env python3
"""
scripts/batch-geofigure-theorems.mjs  —  批量为定理页预渲染 GeoFigure 配图

映射：定理 slug → (模型 slug, 图注)。
模型 SVG 已缓存在 public/geo/models/<model>.svg，复制为定理 slug 后
在定理页定义段首条陈述后插入 <GeoFigure slug="定理slug" caption="..." />。
已有 GeoFigure 的页面跳过。
"""
import shutil
import re
from pathlib import Path

ROOT = Path("/home/itopidea/文档/libremath")
THEOREM_DIR = ROOT / "src/content/theorem"
SVG_DIR = ROOT / "public/geo/models"
TODAY = "2026-10-09"

# theorem_slug → (model_slug, caption)
MAPPING = {
    "qie-xian-pan-ding-yu-xing-zhi": (
        "qie-xian-pan-ding",
        "直线 l 过半径 OA 外端 A 且 l⊥OA，则 l 是 ⊙O 的切线；切线垂直于过切点的半径",
    ),
    "san-jiao-xing-nei-qie-yuan": (
        "nei-xin-mo-xing",
        "三角形内切圆的圆心是三条角平分线的交点（内心），到三边距离相等",
    ),
    "que-ding-yuan-de-tiao-jian": (
        "wai-xin-mo-xing",
        "不在同一直线上的三点确定一个圆；圆心是三边垂直平分线的交点（外心）",
    ),
    "ping-xing-si-bian-xing-xing-zhi-yu-pan-ding": (
        "ping-xing-si-bian-xing",
        "平行四边形 ABCD 中：对边平行且相等，对角相等，对角线互相平分",
    ),
    "jiao-ping-fen-xian": (
        "jiao-pingfenxian-si-da",
        "角平分线上的点到角两边的距离相等；到角两边距离相等的点在角平分线上",
    ),
    "jiao-ping-fen-xian-ding-li": (
        "shuang-jiao-pingfen",
        "三角形一内角与一外角平分线的夹角等于第三个内角的一半",
    ),
    "san-jiao-xing-zhong-wei-xian": (
        "shuang-zhong-dian",
        "三角形的中位线平行于第三边，且等于第三边的一半",
    ),
    "xiang-si-san-jiao-xing": (
        "a-zi-moxing",
        "DE∥BC 时 △ADE∽△ABC，形似字母 A；对应边成比例",
    ),
    "xiang-si-san-jiao-xing-de-xing-zhi": (
        "mu-zi-xiang-si",
        "直角三角形斜边上的高分成的两个小三角形都与原三角形相似（母子相似）",
    ),
    "zhi-jiao-san-jiao-xing-xiang-si-pan-ding": (
        "a-zi-moxing",
        "有一组锐角相等的两个直角三角形相似（AA）",
    ),
    "yuan-nei-jie-si-bian-xing": (
        "tuo-le-mi",
        "圆内接四边形对角互补；托勒密定理：对边乘积之和等于对角线乘积",
    ),
    "dui-ding-jiao-xiang-deng": (
        "ba-zi-moxing",
        "两直线相交形成的对顶角相等，交点处形如 8 字",
    ),
    "ping-xing-xian-pan-ding-yu-xing-zhi": (
        "qian-bi-moxing",
        "两平行线之间单个拐点处的角满足：三内角之和为 360°（铅笔头结论）",
    ),
    "xuan-zhuan-de-xing-zhi": (
        "shou-la-shou",
        "旋转前后对应点到旋转中心的距离相等；共顶点等边图形的拉手线相等",
    ),
    "san-jiao-xing-zhong-xin": (
        "sai-wa-ding-li",
        "三角形三条中线交于重心；重心到顶点的距离是到对边中点距离的 2 倍",
    ),
    "ping-xing-xian-fen-xian-duan-cheng-bi-li": (
        "a-zi-moxing",
        "平行于三角形一边的直线截其他两边，所得对应线段成比例",
    ),
}

IMPORT_LINE = "import GeoFigure from '~/components/GeoFigure.astro';\n"

done = []
skipped = []
errors = []

for tslug, (mslug, caption) in MAPPING.items():
    md_path = THEOREM_DIR / f"{tslug}.mdx"
    if not md_path.exists():
        errors.append(f"{tslug}: MDX 不存在")
        continue

    src_svg = SVG_DIR / f"{mslug}.svg"
    dst_svg = SVG_DIR / f"{tslug}.svg"
    if not src_svg.exists():
        errors.append(f"{tslug}: 模型 SVG {mslug}.svg 不存在")
        continue

    text = md_path.read_text(encoding="utf-8")

    # 已有 GeoFigure 标记则跳过
    if "<GeoFigure" in text:
        skipped.append(f"{tslug}: 已有 GeoFigure 标记")
        continue

    # 复制 SVG
    shutil.copy2(src_svg, dst_svg)

    # 1) 在 frontmatter 结束的 --- 后插入 import
    parts = text.split("---", 2)
    if len(parts) < 3:
        errors.append(f"{tslug}: frontmatter 格式异常")
        continue
    body = parts[2]

    # 2) 在定义段找第一条 **xxx**：陈述行，其后插入 GeoFigure
    lines = body.split("\n")
    insert_idx = None
    for i, line in enumerate(lines):
        if re.match(r"^\*\*[^*]+\*\*[：:]", line.strip()):
            insert_idx = i
            break

    if insert_idx is None:
        errors.append(f"{tslug}: 未找到定义段定理陈述行")
        continue

    geo_tag = f'\n<GeoFigure slug="{tslug}" caption="{caption}" />\n'
    lines.insert(insert_idx + 1, geo_tag)

    new_body = "\n".join(lines)

    # 3) 更新 updated 日期
    new_body = re.sub(r"updated:\s*\d{4}-\d{2}-\d{2}", f"updated: {TODAY}", new_body, count=1)

    # 4) 组装：frontmatter + import + 新正文
    new_text = f"---{parts[1]}---\n\n{IMPORT_LINE}{new_body.lstrip(chr(10))}"

    md_path.write_text(new_text, encoding="utf-8")
    done.append(f"{tslug} ← {mslug}")

print(f"成功: {len(done)}")
for d in done:
    print(f"  ✓ {d}")
print(f"跳过: {len(skipped)}")
for s in skipped:
    print(f"  - {s}")
print(f"错误: {len(errors)}")
for e in errors:
    print(f"  ✗ {e}")
