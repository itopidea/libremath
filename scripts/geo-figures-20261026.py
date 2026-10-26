#!/usr/bin/env python3
"""批量补齐 / 重绘 LibreMath 的 GeoFigure 配图（2026-10-26）。

- 45 张由 www.geofigure.cn 批量 API 生成（SVG，单批 ≤50）
- 1 张直尺为手写 SVG（number_line 模板画不出 18px 数字与厘米刻度）
- 覆盖前备份到 /tmp/geo-backup-20261026/
- 生成后逐张核对预期文字，失败项不覆盖旧图

用法：
    python3 scripts/geo-figures-20261026.py            # 全部
    python3 scripts/geo-figures-20261026.py yuan-tu    # 指定 slug（可多个）
"""

from __future__ import annotations

import json
import pathlib
import re
import shutil
import sys
import urllib.request

ROOT = pathlib.Path("/home/itopidea/文档/libremath")
SVG_DIR = ROOT / "public" / "geo" / "models"
BACKUP_DIR = pathlib.Path("/tmp/geo-backup-20261026")
API = "https://www.geofigure.cn/api/v1/render/batch"


def load_key() -> str:
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if line.startswith("GEOFIGURE_API_KEY="):
            return line.split("=", 1)[1].strip()
    raise SystemExit("缺少 GEOFIGURE_API_KEY")


# ---------------------------------------------------------------- 组合图辅助

def pt(eid: str, x: float, y: float, label: str, off=None, hide=False) -> dict:
    el = {
        "id": eid,
        "type": "point",
        "params": {"r": 0.15},
        "labels": {"vertex_labels": {"point": label}},
        "placement": {"dx": x, "dy": y},
    }
    if off is not None:
        el["labels"]["vertex_label_offsets"] = {"point": off}
    if hide:
        el["hide_dot"] = True
    return el


def lk(eid: str, a: str, b: str, extra=None) -> dict:
    d = {"id": eid, "type": "link", "from": a + "__point", "to": b + "__point"}
    if extra:
        d.update(extra)
    return d


def cap(at: str, text: str, dx=0, dy=-6, fill="#111827", size=12, anchor="middle") -> dict:
    return {"type": "caption", "at": at, "text": text, "dx": dx, "dy": dy,
            "fill": fill, "size": size, "anchor": anchor}


# ---------------------------------------------------------------- 模板标注辅助

def edge_label(edge, text, **kw) -> dict:
    d = {"type": "edge_label", "edge": edge, "text": text}
    d.update(kw)
    return d


def tick(edge, count=1, size=0.3) -> dict:
    return {"type": "tick_mark", "edge": edge, "count": count, "size": size}


def right_angle(at, between, size=0.4) -> dict:
    return {"type": "right_angle_mark", "at": at, "between": between, "size": size}


def angle_arc(at, between, r=1.0, label="", count=1) -> dict:
    return {"type": "angle_arc", "at": at, "between": between,
            "r": r, "label": label, "count": count}


def tlabel(at, text, dx=0, dy=-6, fill="#111827", size=12) -> dict:
    return {"type": "label", "at": at, "text": text, "dx": dx, "dy": dy,
            "fill": fill, "size": size}


def template(kind: str, params: dict, labels=None, annotations=None) -> dict:
    tpl = {"type": kind, "params": params}
    if labels is not None:
        tpl["labels"] = labels
    if annotations is not None:
        tpl["annotations"] = annotations
    return {"schema_version": 1, "mode": "template", "template": tpl}


def comp(elements, annotations) -> dict:
    return {"schema_version": 1, "mode": "composition",
            "composition": {"elements": elements, "annotations": annotations}}


QUAD_LABELS = {"vertex_labels": {"vertex_bl": "A", "vertex_br": "B",
                                 "vertex_tr": "C", "vertex_tl": "D"}}
RHOMBUS_LABELS = {"vertex_labels": {"vertex_left": "A", "vertex_top": "B",
                                    "vertex_right": "C", "vertex_bottom": "D"}}
CUBE_LABELS = {"vertex_labels": {"A": "A", "B": "B", "C": "C", "D": "D",
                                 "E": "A₁", "F": "B₁", "G": "C₁", "H": "D₁"}}

# ---------------------------------------------------------------- 45 张 API 规格

SPECS: dict[str, dict] = {}
EXPECTED: dict[str, list[str]] = {}


def add(slug: str, title: str, figure: dict, expect: list[str], validate=False, post=None) -> None:
    SPECS[slug] = {"title": title, "figure": figure, "validate": validate, "post": post}
    EXPECTED[slug] = expect


# 1 长方形（3 个显式直角 + 模板自动补第 4 个）
add("chang-fang-xing-tu", "长方形：长 a、宽 b", template(
    "rect", {"w": 8, "h": 5}, QUAD_LABELS,
    [edge_label(["vertex_bl", "vertex_br"], "长 a", dy=20),
     edge_label(["vertex_br", "vertex_tr"], "宽 b", dx=14),
     right_angle("vertex_br", ["vertex_bl", "vertex_tr"]),
     right_angle("vertex_tr", ["vertex_br", "vertex_tl"]),
     right_angle("vertex_tl", ["vertex_tr", "vertex_bl"])],
), ["A", "B", "C", "D", "长 a", "宽 b"], validate=True)

# 2 正方形（四边等长刻度）
add("zheng-fang-xing-tu", "正方形：边长 a", template(
    "square", {"side": 6}, QUAD_LABELS,
    [edge_label(["vertex_bl", "vertex_br"], "边长 a", dy=22),
     tick(["vertex_bl", "vertex_br"]), tick(["vertex_br", "vertex_tr"]),
     tick(["vertex_tr", "vertex_tl"]), tick(["vertex_tl", "vertex_bl"]),
     right_angle("vertex_br", ["vertex_bl", "vertex_tr"]),
     right_angle("vertex_tr", ["vertex_br", "vertex_tl"]),
     right_angle("vertex_tl", ["vertex_tr", "vertex_bl"])],
), ["A", "B", "C", "D", "边长 a"], validate=True)

# 3 圆：O 用 label 放在中心点左上方，避免压点
add("yuan-tu", "圆：圆心 O、半径 r、直径 d=2r", template(
    "circle", {"r": 5},
    {"vertex_labels": {"center": "", "right": "A", "left": "B"}},
    [{"type": "dot", "at": "center", "r": 0.12},
     {"type": "aux_segment", "from": "left", "to": "right", "dash": False, "label": ""},
     edge_label(["center", "right"], "r", dy=-10),
     edge_label(["left", "right"], "d = 2r", dy=22),
     tlabel("center", "O", -14, -8)],
), ["O", "A", "B", "r", "d = 2r"], validate=True)

# 4 扇形 90°
add("shan-xing-tu", "圆心角 90° 的扇形", template(
    "sector", {"r": 5, "deg": 90},
    {"vertex_labels": {"center": "O", "point_1": "A", "point_2": "B"}},
    [angle_arc("center", ["point_1", "point_2"], r=1.4, label="90°"),
     edge_label(["center", "point_1"], "r", dx=-20, dy=12)],
), ["O", "A", "B", "90°", "r"], validate=True)

# 5 三角形面积：底 10、高 6（自绘虚线高，避开模板默认高度数字）
add("san-jiao-xing-de-mian-ji-tu", "三角形面积：底 10、高 6", comp(
    [pt("el_a", 3, 6, "A"), pt("el_b", 0, 0, "B"), pt("el_c", 10, 0, "C"),
     pt("el_d", 3, 0, "", hide=True), pt("el_m", 5, 0, "", hide=True),
     lk("el_ab", "el_a", "el_b"), lk("el_bc", "el_b", "el_c"), lk("el_ca", "el_c", "el_a"),
     lk("el_ad", "el_a", "el_d", {"style": "dashed"})],
    [right_angle("el_d__point", ["el_a__point", "el_c__point"], size=0.3),
     cap("el_d__point", "高 6", 12, -30, "#dc2626"),
     cap("el_m__point", "底 10", 0, 26)],
), ["A", "B", "C", "高 6", "底 10"])

# 6 三角形面积：底 6、高 4
add("ping-mian-tu-xing-mian-ji-tu", "三角形面积：底 6、高 4", comp(
    [pt("el_a", 2, 4, "A"), pt("el_b", 0, 0, "B"), pt("el_c", 6, 0, "C"),
     pt("el_d", 2, 0, "", hide=True), pt("el_m", 3, 0, "", hide=True),
     lk("el_ab", "el_a", "el_b"), lk("el_bc", "el_b", "el_c"), lk("el_ca", "el_c", "el_a"),
     lk("el_ad", "el_a", "el_d", {"style": "dashed"})],
    [right_angle("el_d__point", ["el_a__point", "el_c__point"], size=0.25),
     cap("el_d__point", "高 4", 12, -26, "#dc2626"),
     cap("el_m__point", "底 6", 0, 24)],
), ["A", "B", "C", "高 4", "底 6"])

# 7 平行四边形通用：底 a、高 h
add("ping-xing-si-bian-xing-tu", "平行四边形：底 a、高 h", template(
    "parallelogram", {"base": 8, "height": 5, "skew": 0.25}, QUAD_LABELS,
    [{"type": "altitude", "from": "vertex_tl",
      "to": "foot(vertex_tl,vertex_bl、vertex_br)", "label": "", "foot_label": "H"},
     tlabel("foot(vertex_tl,vertex_bl、vertex_br)", "高 h", 20, -42, "#dc2626"),
     edge_label(["vertex_bl", "vertex_br"], "底 a", dy=28)],
), ["A", "B", "C", "D", "H", "高 h", "底 a"], validate=True)

# 8 平行四边形 6-4-5（五上多边形面积）
add("beishida-wushang-duo-bian-xing-de-mian-ji-tu", "平行四边形：底 6、高 4、斜边 5", template(
    "parallelogram", {"base": 6, "height": 4, "skew": 0.5}, QUAD_LABELS,
    [{"type": "altitude", "from": "vertex_tl",
      "to": "foot(vertex_tl,vertex_bl、vertex_br)", "label": "", "foot_label": "H"},
     tlabel("foot(vertex_tl,vertex_bl、vertex_br)", "高 4", 20, -42, "#dc2626"),
     edge_label(["vertex_bl", "vertex_br"], "底 6", dy=28),
     edge_label(["vertex_tl", "vertex_bl"], "斜边 5", dx=-28, dy=-6)],
), ["A", "B", "C", "D", "H", "高 4", "底 6", "斜边 5"], validate=True)

# 9 平行四边形剪拼成长方形（虚线原长方形 + 实线平行四边形 + 平移箭头）
add("ping-xing-si-bian-xing-de-mian-ji-tu", "平行四边形剪拼成长方形", comp(
    [pt("el_ra", 0, 0, "", hide=True), pt("el_rb", 8, 0, "", hide=True),
     pt("el_rc", 8, 5, "", hide=True), pt("el_rd", 0, 5, "", hide=True),
     lk("el_rab", "el_ra", "el_rb", {"style": "dashed"}),
     lk("el_rbc", "el_rb", "el_rc", {"style": "dashed"}),
     lk("el_rcd", "el_rc", "el_rd", {"style": "dashed"}),
     lk("el_rda", "el_rd", "el_ra", {"style": "dashed"}),
     pt("el_pa", 0, 0, "", hide=True), pt("el_pb", 8, 0, "", hide=True),
     pt("el_pc", 6, 5, "", hide=True), pt("el_pd", -2, 5, "", hide=True),
     lk("el_pab", "el_pa", "el_pb",
        {"labels": {"edge_labels": {"seg": "8 厘米"}}}),
     lk("el_pbc", "el_pb", "el_pc"), lk("el_pcd", "el_pc", "el_pd"),
     lk("el_pda", "el_pd", "el_pa"),
     pt("el_pmid", 7, 2.5, "", hide=True),
     pt("el_rt", 4, 5, "", hide=True)],
    [cap("el_rt__point", "拼成的长方形", 0, -14, "#6b7280", 11),
     cap("el_pmid__point", "5 厘米", -8, 0, "#dc2626", 12, "end")],
), ["拼成的长方形", "8 厘米", "5 厘米"])

# 10 梯形通用
add("ti-xing-tu", "梯形：上底 a、下底 b、高 h", template(
    "trapezoid", {"bottom": 8, "top": 5, "height": 4, "offset": 0}, QUAD_LABELS,
    [{"type": "altitude", "from": "vertex_tl",
      "to": "foot(vertex_tl,vertex_bl、vertex_br)", "label": "", "foot_label": "H"},
     tlabel("foot(vertex_tl,vertex_bl、vertex_br)", "高 h", 20, -38, "#dc2626"),
     edge_label(["vertex_tl", "vertex_tr"], "上底 a", dy=-14),
     edge_label(["vertex_bl", "vertex_br"], "下底 b", dy=24)],
), ["A", "B", "C", "D", "H", "上底 a", "下底 b", "高 h"], validate=True)

# 11 梯形面积：4 / 6 / 5
add("ti-xing-de-mian-ji-tu", "梯形面积：上底 4、下底 6、高 5", template(
    "trapezoid", {"bottom": 6, "top": 4, "height": 5, "offset": 0}, QUAD_LABELS,
    [{"type": "altitude", "from": "vertex_tl",
      "to": "foot(vertex_tl,vertex_bl、vertex_br)", "label": "", "foot_label": "H"},
     tlabel("foot(vertex_tl,vertex_bl、vertex_br)", "高 5", 20, -38, "#dc2626"),
     edge_label(["vertex_tl", "vertex_tr"], "上底 4", dy=-14),
     edge_label(["vertex_bl", "vertex_br"], "下底 6", dy=18)],
), ["A", "B", "C", "D", "H", "上底 4", "下底 6", "高 5"], validate=True)

# 12 平行四边形邻角 α / β
add("beishida-baxia-ping-xing-si-bian-xing-tu", "平行四边形：邻角 α 与 β、底 a、高 h", template(
    "parallelogram", {"base": 8, "height": 5, "skew": 0.25}, QUAD_LABELS,
    [{"type": "altitude", "from": "vertex_tl",
      "to": "foot(vertex_tl,vertex_bl、vertex_br)", "label": "", "foot_label": "H"},
     tlabel("foot(vertex_tl,vertex_bl、vertex_br)", "高 h", 20, -38, "#dc2626"),
     edge_label(["vertex_bl", "vertex_br"], "底 a", dy=30),
     angle_arc("vertex_bl", ["vertex_br", "vertex_tl"], r=0.9, label="α"),
     angle_arc("vertex_br", ["vertex_bl", "vertex_tr"], r=0.9, label="β")],
), ["A", "B", "C", "D", "H", "高 h", "底 a", "α", "β"], validate=True)

# 13 平行四边形性质：对边相等、对角相等
add("zhejiao-baxia-ping-xing-si-bian-xing-tu", "平行四边形的性质：对边相等、对角相等", template(
    "parallelogram", {"base": 8, "height": 5, "skew": 0.25}, QUAD_LABELS,
    [tick(["vertex_bl", "vertex_br"], 1), tick(["vertex_tr", "vertex_tl"], 1),
     tick(["vertex_br", "vertex_tr"], 2), tick(["vertex_tl", "vertex_bl"], 2),
     angle_arc("vertex_bl", ["vertex_br", "vertex_tl"], r=1.0, label="α"),
     angle_arc("vertex_tr", ["vertex_tl", "vertex_br"], r=1.0, label="α")],
), ["A", "B", "C", "D", "α"], validate=True)

# 14 正方形（特殊平行四边形）
add("zhejiao-baxia-te-shu-ping-xing-si-bian-xing-tu", "正方形：四边相等、四角都是直角", template(
    "square", {"side": 6}, QUAD_LABELS,
    [edge_label(["vertex_bl", "vertex_br"], "边长 a", dy=22),
     tick(["vertex_bl", "vertex_br"]), tick(["vertex_br", "vertex_tr"]),
     tick(["vertex_tr", "vertex_tl"]), tick(["vertex_tl", "vertex_bl"]),
     right_angle("vertex_br", ["vertex_bl", "vertex_tr"]),
     right_angle("vertex_tr", ["vertex_br", "vertex_tl"]),
     right_angle("vertex_tl", ["vertex_tr", "vertex_bl"])],
), ["A", "B", "C", "D", "边长 a"], validate=True)

# 15 菱形的角：对角相等（左右单弧、上下双弧）
add("suke-baxia-si-bian-xing-tu", "菱形的角：对角相等", template(
    "rhombus", {"d1": 8, "d2": 6}, RHOMBUS_LABELS,
    [angle_arc("vertex_left", ["vertex_top", "vertex_bottom"], r=1.0),
     angle_arc("vertex_right", ["vertex_top", "vertex_bottom"], r=1.0),
     angle_arc("vertex_top", ["vertex_left", "vertex_right"], r=1.0, count=2),
     angle_arc("vertex_bottom", ["vertex_left", "vertex_right"], r=1.0, count=2)],
), ["A", "B", "C", "D"], validate=True)

# 16 菱形对角线：AC=8、BD=6、O、直角
add("beishida-jiushang-te-shu-ping-xing-si-bian-xing-tu", "菱形：对角线互相垂直，AC=8、BD=6", template(
    "rhombus", {"d1": 8, "d2": 6}, RHOMBUS_LABELS,
    [{"type": "aux_segment", "from": "vertex_left", "to": "vertex_right",
      "dash": False, "label": ""},
     {"type": "aux_segment", "from": "vertex_top", "to": "vertex_bottom",
      "dash": False, "label": ""},
     {"type": "dot", "at": "intersection(AC,BD)", "r": 0.1},
     tlabel("intersection(AC,BD)", "O", -14, 20),
     edge_label(["vertex_left", "vertex_right"], "AC = 8", t=0.72, dy=-14),
     edge_label(["vertex_top", "vertex_bottom"], "BD = 6", t=0.67, dx=26),
     right_angle("intersection(AC,BD)", ["vertex_left", "vertex_top"], size=0.28),
     edge_label(["vertex_top", "vertex_right"], "5", t=0.26, dx=10, dy=-8)],
), ["A", "B", "C", "D", "O", "AC = 8", "BD = 6", "5"], validate=True)

# 17 正方体（一年级，不标字母）
add("zheng-fang-ti-shi-ti", "正方体", template("cube", {"side": 6}), [])

# 18 四棱锥：高 h（参数名 c；几何点键仍是 A–D/S，目录里的 vertex_* 是声明层口径）
add("si-leng-zhui-shi-ti", "四棱锥：高 h", template(
    "quadrilateral_pyramid", {"a": 8, "b": 5, "c": 7},
    {"vertex_labels": {"A": "A", "B": "B", "C": "C", "D": "D", "S": "S"}},
    [{"type": "dot", "at": "midpoint(A,C)", "r": 0.1},
     {"type": "aux_segment", "from": "midpoint(A,C)", "to": "S",
      "dash": True, "label": ""},
     tlabel("midpoint(A,C)", "O", -16, 2),
     tlabel("midpoint(A,C)", "h", -18, -36, "#dc2626")],
), ["A", "B", "C", "D", "S", "O", "h"], validate=True)

# 19 圆柱：r、h
add("yuan-zhu-shi-ti", "圆柱：底面半径 r、高 h", template(
    "cylinder", {"r": 4, "h": 8}, None,
    [{"type": "dot", "at": "midpoint(A,B)", "r": 0.1},
     {"type": "dot", "at": "midpoint(C,D)", "r": 0.1},
     {"type": "aux_segment", "from": "midpoint(A,B)", "to": "midpoint(C,D)",
      "dash": True, "label": ""},
     {"type": "aux_segment", "from": "midpoint(A,B)", "to": "B",
      "dash": False, "label": ""},
     tlabel("midpoint(A,B)", "O", -12, 16),
     tlabel("midpoint(C,D)", "O₁", -14, -8),
     tlabel("midpoint(A,B)", "h", 16, -62, "#dc2626"),
     tlabel("midpoint(A,B)", "r", 22, 12, "#dc2626")],
), ["O", "O₁", "h", "r"], validate=True)

# 20 圆锥：r、h、母线 l
add("yuan-zhui-shi-ti", "圆锥：底面半径 r、高 h、母线 l", template(
    "cone", {"r": 4, "h": 8}, {"vertex_labels": {"S": "S"}},
    [{"type": "dot", "at": "midpoint(A,B)", "r": 0.1},
     {"type": "aux_segment", "from": "midpoint(A,B)", "to": "S",
      "dash": True, "label": ""},
     {"type": "aux_segment", "from": "midpoint(A,B)", "to": "B",
      "dash": False, "label": ""},
     tlabel("midpoint(A,B)", "O", -12, 16),
     tlabel("midpoint(A,B)", "h", 14, -62, "#dc2626"),
     tlabel("midpoint(A,B)", "r", 22, 12, "#dc2626"),
     edge_label(["S", "B"], "母线 l", dx=28, dy=4)],
), ["S", "O", "h", "r", "母线 l"], validate=True)

# 21 直角三角形 6-8-10
add("jie-zhi-jiao-san-jiao-xing-tu", "直角三角形：直角边 6、8，斜边 10", template(
    "right_triangle", {"leg_a": 6, "leg_b": 8, "right_at": "C"},
    {"vertex_labels": {"vertex_a": "A", "vertex_b": "B", "vertex_c": "C"}},
    [edge_label(["vertex_c", "vertex_a"], "6", dy=20),
     edge_label(["vertex_c", "vertex_b"], "8", dx=16),
     edge_label(["vertex_a", "vertex_b"], "10", dx=-14, dy=-8)],
), ["A", "B", "C", "6", "8", "10"], validate=True)


def rtri345_figure() -> dict:
    return template(
        "right_triangle", {"leg_a": 4, "leg_b": 3, "right_at": "C"},
        {"vertex_labels": {"vertex_a": "A", "vertex_b": "B", "vertex_c": "C"}},
        [edge_label(["vertex_c", "vertex_a"], "b = 4", dy=20),
         edge_label(["vertex_c", "vertex_b"], "a = 3", dx=16),
         edge_label(["vertex_a", "vertex_b"], "c = 5", dx=-14, dy=-8),
         angle_arc("vertex_a", ["vertex_b", "vertex_c"], r=0.7, label="")],
    )


# 22-24 锐角三角函数三张同构（∠A 不重复标字母）
for slug, title in [
    ("rui-jiao-san-jiao-han-shu-tu", "直角三角形：∠C=90°，a=3、b=4、c=5"),
    ("suke-jiuxia-rui-jiao-san-jiao-han-shu-tu", "直角三角形：∠C=90°，a=3、b=4、c=5"),
    ("rui-jiao-san-jiao-han-shu-ding-yi-gong-shi-tu", "直角三角形：∠C=90°，a=3、b=4、c=5"),
]:
    add(slug, title, rtri345_figure(), ["A", "B", "C", "a = 3", "b = 4", "c = 5"], validate=True)

# 25 等腰直角三角形 45°
add("te-shu-jiao-de-san-jiao-han-shu-zhi-tu", "等腰直角三角形：45°", template(
    "right_triangle", {"leg_a": 1, "leg_b": 1, "right_at": "C"},
    {"vertex_labels": {"vertex_a": "A", "vertex_b": "B", "vertex_c": "C"}},
    [edge_label(["vertex_c", "vertex_a"], "1", dy=20),
     edge_label(["vertex_c", "vertex_b"], "1", dx=16),
     edge_label(["vertex_a", "vertex_b"], "√2", dx=22, dy=-6),
     angle_arc("vertex_a", ["vertex_b", "vertex_c"], r=0.6, label="45°")],
), ["A", "B", "C", "1", "√2", "45°"], validate=True)

# 26 角平分线定理（AB=10、AC=6、BD=7.5、DC=4.5）
add("jiao-ping-fen-xian-ding-li", "角平分线定理：AD 平分 ∠BAC", comp(
    [pt("el_a", 8.6667, 4.989, "A"), pt("el_b", 0, 0, "B"),
     pt("el_c", 12, 0, "C"), pt("el_d", 7.5, 0, "D", [10, -6]),
     lk("el_ab", "el_a", "el_b", {"labels": {"edge_labels": {"seg": "10"}}}),
     lk("el_ac", "el_a", "el_c", {"labels": {"edge_labels": {"seg": "6"}}}),
     lk("el_bd", "el_b", "el_d", {"labels": {"edge_labels": {"seg": "7.5"}}}),
     lk("el_dc", "el_d", "el_c", {"labels": {"edge_labels": {"seg": "4.5"}}}),
     lk("el_ad", "el_a", "el_d", {"style": "dashed"})],
    [angle_arc("el_a__point", ["el_b__point", "el_d__point"], r=0.8, label="α"),
     angle_arc("el_a__point", ["el_d__point", "el_c__point"], r=0.8, label="α")],
), ["A", "B", "C", "D", "10", "6", "7.5", "4.5", "α", "α"], validate=True)

# 27 三角形重心（三条中线 + 中点刻度）
add("san-jiao-xing-zhong-xin", "三角形的重心：三条中线交于一点", comp(
    [pt("el_a", 0, 6, "A"), pt("el_b", -5, 0, "B"), pt("el_c", 5, 0, "C"),
     pt("el_d", 0, 0, "D", [0, 16]), pt("el_e", 2.5, 3, "E"),
     pt("el_f", -2.5, 3, "F"), pt("el_g", 0, 2, "G", [8, -8]),
     lk("el_ab", "el_a", "el_b"), lk("el_bc", "el_b", "el_c"),
     lk("el_ca", "el_c", "el_a"),
     lk("el_ad", "el_a", "el_d"), lk("el_be", "el_b", "el_e"),
     lk("el_cf", "el_c", "el_f"),
     lk("el_hbd", "el_b", "el_d", {"style": "none"}),
     lk("el_hdc", "el_d", "el_c", {"style": "none"}),
     lk("el_hce", "el_c", "el_e", {"style": "none"}),
     lk("el_hea", "el_e", "el_a", {"style": "none"}),
     lk("el_haf", "el_a", "el_f", {"style": "none"}),
     lk("el_hfb", "el_f", "el_b", {"style": "none"})],
    [tick("el_hbd__seg", 1, 0.45), tick("el_hdc__seg", 1, 0.45),
     tick("el_hce__seg", 2, 0.45), tick("el_hea__seg", 2, 0.45),
     tick("el_haf__seg", 3, 0.45), tick("el_hfb__seg", 3, 0.45)],
), ["A", "B", "C", "D", "E", "F", "G"], validate=True)

# 28 相似三角形：对应高之比等于相似比
add("xiang-si-san-jiao-xing-de-xing-zhi", "相似三角形：对应高之比等于相似比", comp(
    [pt("el_a", 2, 6, "A"), pt("el_b", 0, 0, "B", [-14, 6]), pt("el_c", 8, 0, "C"),
     pt("el_d", 2, 0, "", hide=True), pt("el_m", 4, 0, "", hide=True),
     pt("el_a2", 12, 3, "A′"), pt("el_b2", 11, 0, "B′", [-14, 6]),
     pt("el_c2", 15, 0, "C′"), pt("el_d2", 12, 0, "", hide=True),
     pt("el_m2", 13, 0, "", hide=True),
     lk("el_ab", "el_a", "el_b"), lk("el_bc", "el_b", "el_c"),
     lk("el_ca", "el_c", "el_a"),
     lk("el_a2b2", "el_a2", "el_b2"), lk("el_b2c2", "el_b2", "el_c2"),
     lk("el_c2a2", "el_c2", "el_a2"),
     lk("el_ad", "el_a", "el_d", {"style": "dashed"}),
     lk("el_a2d2", "el_a2", "el_d2", {"style": "dashed"})],
    [right_angle("el_d__point", ["el_a__point", "el_c__point"], size=0.25),
     right_angle("el_d2__point", ["el_a2__point", "el_c2__point"], size=0.25),
     cap("el_d__point", "h", -20, -34, "#dc2626"),
     cap("el_d2__point", "h′", -16, -24, "#dc2626"),
     cap("el_m__point", "8", 0, 22),
     cap("el_m2__point", "4", 0, 22)],
), ["A", "B", "C", "A′", "B′", "C′", "h", "h′", "8", "4"])

# 29 全等三角形：对应边、对应角
add("quan-deng-san-jiao-xing-tu", "全等三角形：对应边、对应角相等", comp(
    [pt("el_a", 0, 0, "A", [-5, -9]), pt("el_b", 6, 0, "B"),
     pt("el_c", 2, 4, "C"),
     pt("el_d", 10, 0, "D", [-5, -9]), pt("el_e", 16, 0, "E"),
     pt("el_f", 12, 4, "F"),
     lk("el_ab", "el_a", "el_b"), lk("el_bc", "el_b", "el_c"),
     lk("el_ca", "el_c", "el_a"),
     lk("el_de", "el_d", "el_e"), lk("el_ef", "el_e", "el_f"),
     lk("el_fd", "el_f", "el_d")],
    [tick("el_ab__seg", 1), tick("el_de__seg", 1),
     tick("el_bc__seg", 2), tick("el_ef__seg", 2),
     tick("el_ca__seg", 3), tick("el_fd__seg", 3),
     angle_arc("el_a__point", ["el_b__point", "el_c__point"], r=1.2, label="α"),
     angle_arc("el_d__point", ["el_e__point", "el_f__point"], r=1.2, label="α")],
), ["A", "B", "C", "D", "E", "F", "α", "α"], validate=True)

# 30 平行线 a、b（双刻度表示平行，不用箭头）
add("ping-xing-xian-tu", "同一平面内不相交的两条直线 a、b", comp(
    [pt("el_p1", -6, 3, "", hide=True), pt("el_p2", 6, 3, "", hide=True),
     pt("el_p3", -6, -3, "", hide=True), pt("el_p4", 6, -3, "", hide=True),
     lk("el_top", "el_p1", "el_p2"), lk("el_bot", "el_p3", "el_p4"),
     pt("el_u1", -5.4, 3, "", hide=True), pt("el_u2", -4.2, 3, "", hide=True),
     pt("el_u3", -5.4, -3, "", hide=True), pt("el_u4", -4.2, -3, "", hide=True),
     lk("el_h1", "el_u1", "el_u2", {"style": "none"}),
     lk("el_h2", "el_u3", "el_u4", {"style": "none"})],
    [{"type": "parallel_mark", "edge": "el_h1__seg", "size": 0.35, "count": 1},
     {"type": "parallel_mark", "edge": "el_h2__seg", "size": 0.35, "count": 1},
     cap("el_p2__point", "a", 10, -8, "#111827", 13, "start"),
     cap("el_p4__point", "b", 10, -8, "#111827", 13, "start")],
), ["a", "b"])

# 31 三线八角：八个角编号
add("san-xian-ba-jiao-tu", "两条直线被第三条直线所截，形成八个角", comp(
    [pt("el_tl", -6, 3, "", hide=True), pt("el_tr", 6, 3, "", hide=True),
     pt("el_bl", -6, -3, "", hide=True), pt("el_br", 6, -3, "", hide=True),
     pt("el_s", -3.5, -5.5, "", hide=True), pt("el_t", 3.5, 5.5, "", hide=True),
     pt("el_tp", 1.909, 3, "", hide=True), pt("el_bp", -1.909, -3, "", hide=True),
     lk("el_l1", "el_tl", "el_tr"), lk("el_l2", "el_bl", "el_br"),
     lk("el_l3", "el_s", "el_t"),
     pt("el_u1", -5.4, 3, "", hide=True), pt("el_u2", -4.2, 3, "", hide=True),
     pt("el_u3", -5.4, -3, "", hide=True), pt("el_u4", -4.2, -3, "", hide=True),
     lk("el_h1", "el_u1", "el_u2", {"style": "none"}),
     lk("el_h2", "el_u3", "el_u4", {"style": "none"})],
    [{"type": "parallel_mark", "edge": "el_h1__seg", "size": 0.35, "count": 1},
     {"type": "parallel_mark", "edge": "el_h2__seg", "size": 0.35, "count": 1},
     cap("el_tp__point", "1", 14, -12), cap("el_tp__point", "2", -16, -12),
     cap("el_tp__point", "3", -16, 16), cap("el_tp__point", "4", 14, 16),
     cap("el_bp__point", "5", 14, -12), cap("el_bp__point", "6", -16, -12),
     cap("el_bp__point", "7", -16, 16), cap("el_bp__point", "8", 14, 16)],
), ["1", "2", "3", "4", "5", "6", "7", "8"])

# 32 半圆：r=4、直径 8；默认角弧由后处理删除
add("yuan-de-zhou-chang-yu-mian-ji-tu", "半圆：半径 4、直径 8", template(
    "sector", {"r": 4, "deg": 180},
    {"vertex_labels": {"center": "O", "point_1": "A", "point_2": "B"}},
    [edge_label(["center", "point_2"], "r = 4", t=0.55, dx=-24, dy=0),
     edge_label(["point_1", "point_2"], "直径 8", t=0.7, dx=34, dy=0)],
), ["O", "A", "B", "r = 4", "直径 8"], validate=True,
    post=lambda svg: re.sub(r'<path class="gf-mark gf-angle-arc"[^>]*/>', "", svg))

# 33 扇形 90°、半径 6
add("ban-yuan-yu-shan-xing-tu", "圆心角 90°、半径 6 的扇形", template(
    "sector", {"r": 6, "deg": 90},
    {"vertex_labels": {"center": "O", "point_1": "A", "point_2": "B"}},
    [angle_arc("center", ["point_1", "point_2"], r=1.68, label="90°"),
     edge_label(["center", "point_1"], "r = 6", dx=-32, dy=14)],
), ["O", "A", "B", "90°", "r = 6"], validate=True)

# 34 长方体 6-4-3
add("beishida-sishang-tu-xing-de-ao-mi-tu", "长方体：长 6、宽 4、高 3", template(
    "cuboid", {"a": 6, "b": 4, "c": 3}, None,
    [edge_label(["A", "B"], "长 6", dy=-8),
     edge_label(["F", "G"], "宽 4", dx=-20, dy=4),
     edge_label(["A", "E"], "高 3", dx=10)],
), ["长 6", "宽 4", "高 3"], validate=True)

# 35 长方体 5-3-2
add("renjiao-wuxia-chang-fang-ti-he-zheng-fang-ti-tu", "长方体：长 5、宽 3、高 2", template(
    "cuboid", {"a": 5, "b": 3, "c": 2}, None,
    [edge_label(["A", "B"], "长 5", dy=-8),
     edge_label(["F", "G"], "宽 3", dx=-22, dy=-2),
     edge_label(["A", "E"], "高 2", dx=10)],
), ["长 5", "宽 3", "高 2"], validate=True)

# 36 棱长 1 cm 的正方体
add("ti-ji-he-ti-ji-dan-wei-tu", "棱长 1 厘米的正方体", template(
    "cube", {"side": 3}, None,
    [edge_label(["A", "B"], "1 cm", dy=20),
     edge_label(["B", "C"], "1 cm", dx=28, dy=-2),
     edge_label(["A", "E"], "1 cm", dx=-24)],
), ["1 cm", "1 cm", "1 cm"], validate=True)

# 37 边长 100 m 的正方形
add("renjiao-sishang-gong-qing-he-ping-fang-qian-mi-tu", "边长 100 米的正方形", template(
    "square", {"side": 6}, None,
    [edge_label(["vertex_bl", "vertex_br"], "100 m", dy=22),
     edge_label(["vertex_br", "vertex_tr"], "100 m", dx=22, dy=0)],
), ["100 m", "100 m"], validate=True)

# 38 不规则图形（湖面）→ 梯形
add("bu-gui-ze-tu-xing-de-mian-ji-tu", "不规则图形（湖面）转化为梯形：上底 20、下底 30、高 15", template(
    "trapezoid", {"bottom": 30, "top": 20, "height": 15, "offset": 0}, None,
    [edge_label(["vertex_tl", "vertex_tr"], "上底 20", dy=-14),
     edge_label(["vertex_bl", "vertex_br"], "下底 30", dy=22),
     {"type": "altitude", "from": "vertex_tl",
      "to": "foot(vertex_tl,vertex_bl、vertex_br)", "label": "", "foot_label": "H"},
     tlabel("foot(vertex_tl,vertex_bl、vertex_br)", "高 15", 34, -62, "#dc2626")],
), ["H", "上底 20", "下底 30", "高 15"], validate=True)

# 39 圆柱（一年级，无标注）
add("yuan-zhu-jian-tu", "圆柱", template("cylinder", {"r": 3, "h": 6}), [])

# 40 正方体体对角线 AC₁
add("zheng-fang-ti-ti-dui-jiao-xian-tu", "正方体的体对角线 AC₁", template(
    "cube", {"side": 6},
    {"vertex_labels": {"A": "A", "B": "B", "C": "C", "D": "",
                       "E": "A₁", "F": "B₁", "G": "C₁", "H": "D₁"}},
    [{"type": "aux_segment", "from": "A", "to": "G", "dash": True, "label": ""},
     tlabel("midpoint(A,G)", "AC₁", -16, -14, "#dc2626", 12),
     tlabel("D", "D", -20, 8)],
), ["A", "B", "C", "D", "A₁", "B₁", "C₁", "D₁", "AC₁"], validate=True)

# 41 线段、直线、射线
add("xian-duan-zhi-xian-she-xian-tu", "线段、直线、射线", comp(
    [pt("el_a", 0, 6, "A", [0, 12]), pt("el_b", 8, 6, "B", [0, 12]),
     pt("el_m1", 4, 6, "", hide=True),
     pt("el_l", 0, 0, "", hide=True), pt("el_r", 8, 0, "", hide=True),
     pt("el_m2", 4, 0, "", hide=True),
     pt("el_o", 0, -6, "O", [0, 12]), pt("el_c", 8, -6, "A", [0, 12]),
     pt("el_m3", 4, -6, "", hide=True),
     lk("el_seg", "el_a", "el_b"),
     lk("el_line", "el_l", "el_r", {"arrow": "both"}),
     lk("el_ray", "el_o", "el_c", {"arrow": "end"})],
    [cap("el_m1__point", "线段 AB", 0, -12),
     cap("el_m2__point", "直线 l", 0, -12),
     cap("el_m3__point", "射线 OA", 0, -12)],
), ["A", "B", "O", "A", "线段 AB", "直线 l", "射线 OA"])

# 42 垂线 a、b
add("chui-zhi-xian-tu", "互相垂直的直线 a、b", comp(
    [pt("el_hl", -4, 0, "", hide=True), pt("el_hr", 4, 0, "", hide=True),
     pt("el_vb", 0, -3, "", hide=True), pt("el_vt", 0, 3, "", hide=True),
     pt("el_o", 0, 0, "O", [-16, 18]),
     lk("el_lh", "el_hl", "el_hr", {"arrow": "both"}),
     lk("el_lv", "el_vb", "el_vt", {"arrow": "both"})],
    [right_angle("el_o__point", ["el_hr__point", "el_vt__point"], size=0.4),
     cap("el_hr__point", "a", 10, 18, "#111827", 13, "start"),
     cap("el_vt__point", "b", 12, -4, "#111827", 13, "start")],
), ["O", "a", "b"])

# 43 数位表 3256（万以内）：模板固定带亿级/万级，二年级不适用，改为简洁四位数位表
PLACE_VALUE_SVG = """<svg viewBox="0 0 360 150" width="360" height="150" xmlns="http://www.w3.org/2000/svg" class="gf-figure w-full h-auto" font-family="&quot;Noto Sans SC&quot;,&quot;Source Han Sans SC&quot;,&quot;PingFang SC&quot;,&quot;Microsoft YaHei&quot;,system-ui,sans-serif" role="img" aria-label="3256 的数位顺序表：3 在千位、2 在百位、5 在十位、6 在个位">
  <title>3256 的数位顺序表</title>
  <text x="180" y="24" font-size="14" font-weight="600" fill="#111827" text-anchor="middle">数位顺序表</text>
  <g font-size="12" fill="#6b7280" text-anchor="middle">
    <text x="117" y="48">千位</text><text x="159" y="48">百位</text>
    <text x="201" y="48">十位</text><text x="243" y="48">个位</text>
  </g>
  <rect x="96" y="56" width="168" height="44" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
  <g stroke="#cbd5e1" stroke-width="1.2">
    <line x1="138" y1="56" x2="138" y2="100"/><line x1="180" y1="56" x2="180" y2="100"/>
    <line x1="222" y1="56" x2="222" y2="100"/>
  </g>
  <g font-size="22" fill="#111827" text-anchor="middle" dominant-baseline="central">
    <text x="117" y="78">3</text><text x="159" y="78">2</text>
    <text x="201" y="78">5</text><text x="243" y="78">6</text>
  </g>
  <text x="180" y="120" font-size="13" fill="#111827" text-anchor="middle">读作：三千二百五十六</text>
  <text x="180" y="140" font-size="11" fill="#6b7280" text-anchor="middle">3 个千 + 2 个百 + 5 个十 + 6 个一</text>
</svg>"""

add("place-value-3256", "3256 的数位表", template(
    "place_value_chart", {"number": "3256", "highlight": 0, "show_reading": "on"},
), ["千位", "百位", "十位", "个位", "3", "2", "5", "6"], validate=True,
    post=lambda svg: PLACE_VALUE_SVG)

# 44 十格阵：一个也没有（删掉模板强制输出的 0 + 0 = 0）
add("ten-frame-0", "十格阵：一个也没有", template(
    "ten_frame", {"filled": 0, "added": 0, "mode": "normal"},
), ["十格阵"], validate=True,
    post=lambda svg: re.sub(
        r'<text class="gf-chart-label"[^>]*>0 \+ 0 = 0</text>', "", svg))

# 45 条形统计图
add("bar-chart-tong-ji-biao", "某班同学最喜欢的运动条形统计图", template(
    "bar_chart", {"values": [12, 9, 6, 10], "labels": ["跳绳", "踢球", "画画", "阅读"],
                  "title": "某班同学最喜欢的运动", "show_values": "on"},
), ["某班同学最喜欢的运动", "跳绳", "踢球", "画画", "阅读", "12", "9", "6", "10"],
    validate=True)

# 手写直尺
RULER_SVG = """<svg viewBox="0 0 440 120" width="440" height="120" xmlns="http://www.w3.org/2000/svg" class="gf-figure w-full h-auto" font-family="&quot;Noto Sans SC&quot;,&quot;Source Han Sans SC&quot;,&quot;PingFang SC&quot;,&quot;Microsoft YaHei&quot;,system-ui,sans-serif" role="img" aria-label="一把 0 到 10 厘米的直尺，每一大格是 1 厘米，每一小格是半厘米">
  <title>0 到 10 厘米的直尺</title>
  <rect x="12" y="12" width="416" height="82" rx="6" fill="#fffdf7" stroke="#c9bfa8" stroke-width="1.5"/>
  <rect x="12" y="12" width="416" height="5" rx="2.5" fill="#eee4cc"/>
  <g stroke="#374151" stroke-linecap="round">
    <g stroke-width="1.5">
      <line x1="32" y1="50" x2="32" y2="88"/><line x1="68" y1="50" x2="68" y2="88"/>
      <line x1="104" y1="50" x2="104" y2="88"/><line x1="140" y1="50" x2="140" y2="88"/>
      <line x1="176" y1="50" x2="176" y2="88"/><line x1="212" y1="50" x2="212" y2="88"/>
      <line x1="248" y1="50" x2="248" y2="88"/><line x1="284" y1="50" x2="284" y2="88"/>
      <line x1="320" y1="50" x2="320" y2="88"/><line x1="356" y1="50" x2="356" y2="88"/>
      <line x1="392" y1="50" x2="392" y2="88"/>
    </g>
    <g stroke-width="1">
      <line x1="50" y1="66" x2="50" y2="88"/><line x1="86" y1="66" x2="86" y2="88"/>
      <line x1="122" y1="66" x2="122" y2="88"/><line x1="158" y1="66" x2="158" y2="88"/>
      <line x1="194" y1="66" x2="194" y2="88"/><line x1="230" y1="66" x2="230" y2="88"/>
      <line x1="266" y1="66" x2="266" y2="88"/><line x1="302" y1="66" x2="302" y2="88"/>
      <line x1="338" y1="66" x2="338" y2="88"/><line x1="374" y1="66" x2="374" y2="88"/>
    </g>
  </g>
  <g fill="#374151" font-size="18" text-anchor="middle">
    <text x="32" y="42">0</text><text x="68" y="42">1</text><text x="104" y="42">2</text>
    <text x="140" y="42">3</text><text x="176" y="42">4</text><text x="212" y="42">5</text>
    <text x="248" y="42">6</text><text x="284" y="42">7</text><text x="320" y="42">8</text>
    <text x="356" y="42">9</text><text x="392" y="42">10</text>
  </g>
  <text x="220" y="112" fill="#6b7280" font-size="13" text-anchor="middle">单位：厘米</text>
</svg>
"""
RULER_EXPECT = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "单位：厘米"]


def texts(svg: str) -> list[str]:
    return [re.sub(r"<[^>]+>", "", t) for t in re.findall(r"<text[^>]*>.*?</text>", svg, re.S)]


def main() -> int:
    wanted = sys.argv[1:] or list(SPECS.keys()) + ["ruler-cm-number-line"]
    unknown = [s for s in wanted if s not in SPECS and s != "ruler-cm-number-line"]
    if unknown:
        raise SystemExit("未知 slug：" + ", ".join(unknown))

    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    for slug in wanted:
        src = SVG_DIR / f"{slug}.svg"
        if src.exists():
            dst = BACKUP_DIR / f"{slug}.svg"
            if not dst.exists():
                shutil.copy2(src, dst)
                print(f"备份 {slug} ({src.stat().st_size} B)")

    api_slugs = [s for s in wanted if s in SPECS]
    failures: list[tuple[str, str]] = []
    produced: dict[str, str] = {}

    if api_slugs:
        items = [{
            "id": slug,
            "figure": SPECS[slug]["figure"],
            "format": "svg",
            "validate": SPECS[slug]["validate"],
            "title": SPECS[slug]["title"],
            # 统一留 10px 白边：组合图/立体图的端点字母与刻度常被 bbox 裁掉
            "padding": 10,
        } for slug in api_slugs]
        req = urllib.request.Request(
            API,
            data=json.dumps({"items": items}).encode(),
            headers={"Content-Type": "application/json", "X-API-Key": load_key()},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=180) as resp:
            payload = json.load(resp)
        print("API", payload.get("ok"), payload.get("summary"),
              "schema", payload.get("schema_version"), "engine", payload.get("engine_version"))
        results = payload.get("results", [])
        if len(results) != len(api_slugs):
            raise SystemExit("API 结果数与请求数不一致")
        for slug, res in zip(api_slugs, results):
            if not res.get("ok") or not res.get("svg"):
                failures.append((slug, f"{res.get('error')}: {res.get('message')}"))
                print("失败", slug, res.get("error"), res.get("message"))
                if res.get("issues"):
                    print("     ", json.dumps(res["issues"], ensure_ascii=False)[:900])
                continue
            svg = res["svg"]
            post = SPECS[slug]["post"]
            if post:
                svg = post(svg)
            produced[slug] = svg

    if "ruler-cm-number-line" in wanted:
        produced["ruler-cm-number-line"] = RULER_SVG

    ok = 0
    for slug, svg in produced.items():
        expect = EXPECTED.get(slug, RULER_EXPECT)
        found = texts(svg)
        missing = [t for t in expect if t not in found]
        if missing:
            failures.append((slug, "缺少预期文字：" + "、".join(missing)))
            print("校验失败", slug, "缺少", missing, "实际", found)
            continue
        (SVG_DIR / f"{slug}.svg").write_text(svg, encoding="utf-8")
        ok += 1
        print(f"写入 {slug:52s} {len(svg.encode()):6d} B  texts={found}")

    print(f"\n完成 {ok}/{len(wanted)}；失败 {len(failures)}")
    for slug, msg in failures:
        print(" -", slug, msg)
    return 0 if not failures else 1


if __name__ == "__main__":
    raise SystemExit(main())
