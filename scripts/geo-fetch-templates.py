#!/usr/bin/env python3
"""
scripts/geo-fetch-templates.py — 从 GeoFigure API 批量预渲染模板图，缓存到 public/geo/models/

映射：本地 slug → (模板 type, params)。调 POST /api/v1/render/batch（E2，单次 ≤50 图、
只占一次限流配额），把 results[i].svg 落盘为 public/geo/models/<slug>.svg。
之后 MDX 里用 <GeoFigure slug="<slug>" caption="..." /> 引用（与模型图同一组件）。

用法：python3 scripts/geo-fetch-templates.py            # 渲染 MAPPING 中全部条目
      python3 scripts/geo-fetch-templates.py slug1 ...  # 只渲染指定条目
API Key 从项目根 .env 的 GEOFIGURE_API_KEY 读取。
"""
import json
import sys
import urllib.request
from pathlib import Path

ROOT = Path("/home/itopidea/文档/libremath")
SVG_DIR = ROOT / "public/geo/models"
API = "https://www.geofigure.cn/api/v1/render/batch"

# 本地 slug → (模板 type, params)。模板与参数口径见 /api/v1/templates。
MAPPING = {
    # —— D4 图形变换族（方格纸，原图与像同框对照）——
    "ping-yi-wang-ge": (
        "translation",
        {"shape": "triangle", "size": 3, "dx": 4, "dy": 1,
         "grid": "on", "show_vector": "on", "show_link": "on", "show_labels": "on"},
    ),
    "xuan-zhuan-wang-ge": (
        "rotation",
        {"shape": "triangle", "size": 3, "degrees": 90, "center_at": "vertex",
         "grid": "on", "show_center": "on", "show_angle": "on", "show_link": "on", "show_labels": "on"},
    ),
    "zhou-dui-chen-wang-ge": (
        "reflection",
        {"shape": "triangle", "size": 3, "axis": "vertical", "gap": 2,
         "grid": "on", "show_axis": "on", "show_link": "on", "show_labels": "on"},
    ),
    "zhong-xin-dui-chen-wang-ge": (
        "rotation",
        {"shape": "triangle", "size": 3, "degrees": 180, "center_at": "outside",
         "grid": "on", "show_center": "on", "show_angle": "on", "show_link": "on", "show_labels": "on"},
    ),
    # —— D5 解析几何族（自动带坐标系）——
    "tuo-yuan-biao-zhun": (
        "ellipse",
        {"a": 3, "b": 2,
         "show_focus": "on", "show_directrix": "on", "show_ecc": "on", "grid": "on"},
    ),
    "shuang-qu-xian-biao-zhun": (
        "hyperbola",
        {"a": 3, "b": 2, "focus_axis": "x",
         "show_asymptote": "on", "show_focus": "on", "show_directrix": "on", "show_ecc": "on", "grid": "on"},
    ),
    # pao-wu-xian-biao-zhun 已改为手绘静态 SVG：接口输出把离心率 e=1 标成「e=31」，勿重新渲染覆盖。
    # —— D2 统计图表族（chart 模板，整幅 mode=template）——
    "dan-shi-zhe-xian-shi-li": (
        "line_chart",
        {"values": [20, 22, 25, 23, 19], "labels": ["周一", "周二", "周三", "周四", "周五"],
         "title": "一周最高气温", "show_values": "on", "show_dots": "on"},
    ),
    "tong-ji-tu-xuan-ze-tiao-xing": (
        "bar_chart",
        {"values": [12, 9, 15, 7], "labels": ["故事书", "科技书", "漫画", "文学"],
         "title": "图书角各类图书本数", "show_values": "on"},
    ),
    "dan-shi-tiao-xing-tong-ji-tu": (
        "bar_chart",
        {"values": [10, 14, 8, 6], "labels": ["跳绳", "足球", "篮球", "游泳"],
         "title": "四(1)班最喜欢的运动", "show_values": "on"},
    ),
    "ping-jun-shu-yi-duo-bu-shao": (
        "bar_chart",
        {"values": [14, 12, 11, 15], "labels": ["小华", "小明", "小红", "小刚"],
         "title": "4人收集瓶子个数", "show_values": "on"},
    ),
    "shan-xing-tong-ji-tu": (
        "pie_chart",
        {"values": [40, 30, 20, 10], "labels": ["步行", "公交", "自行车", "家长接送"],
         "title": "某班学生上学方式调查", "show_percent": "on"},
    ),
    "pin-shu-fen-bu-zhi-fang-tu": (
        "histogram",
        {"values": [3, 6, 10, 12, 7, 2], "bin_start": 145, "bin_width": 5,
         "y_axis": "frequency", "title": "某班学生身高频数分布", "show_values": "on"},
    ),
    "jing-ye-tu": (
        "stem_leaf",
        {"values": [12, 15, 24, 25, 31, 33, 36, 37, 42, 47],
         "stem_unit": 10, "title": "某队员10场比赛得分"},
    ),
    # 实验：line_chart 嵌套数组（多系列），schema 未声明，渲染失败则弃用
    "fu-shi-zhe-xian-shi-li": (
        "line_chart",
        {"values": [[5, 8, 12, 16, 21, 26], [3, 6, 10, 14, 18, 22]],
         "labels": ["一月", "二月", "三月", "四月", "五月", "六月"],
         "title": "甲乙两市月平均气温", "show_values": "off", "show_dots": "on"},
    ),
    # —— D1 三视图/展开图族（第三批）——
    "zheng-fang-ti-san-shi-tu": (
        "cube_three_view", {"side": 7},
    ),
    "chang-fang-ti-san-shi-tu": (
        "cuboid_three_view", {"a": 8, "b": 5, "c": 6},
    ),
    "yuan-zhu-san-shi-tu": (
        "cylinder_three_view", {"r": 4, "h": 8},
    ),
    "yuan-zhui-san-shi-tu": (
        "cone_three_view", {"r": 4, "h": 8},
    ),
    "san-leng-zhu-san-shi-tu": (
        "triangular_prism_three_view", {"a": 8, "b": 5, "c": 8},
    ),
    "si-leng-zhui-san-shi-tu": (
        "quadrilateral_pyramid_three_view", {"a": 8, "b": 5, "c": 8},
    ),
    "zheng-fang-ti-zhan-kai-tu": (
        "cube_net", {"side": 7, "net_variant": "n1"},
    ),
    "zheng-fang-ti-zhan-kai-tu-tian": (
        "cube_net", {"side": 7, "net_variant": "n5"},
    ),
    "chang-fang-ti-zhan-kai-tu": (
        "cuboid_net", {"a": 8, "b": 5, "c": 6},
    ),
    "yuan-zhu-zhan-kai-tu": (
        "cylinder_net", {"r": 4, "h": 8},
    ),
    "yuan-zhui-zhan-kai-tu": (
        "cone_net", {"r": 4, "h": 8},
    ),
    # —— D3 概率族 + 单位圆/向量（第四批）——
    "zhi-liang-mei-ying-bi-biao": (
        "outcome_table",
        {"group_labels": ["正", "反"], "group_counts": [1, 1], "replace": "on",
         "show_prob": "on", "title": "掷两枚硬币"},
    ),
    "mo-qiu-shu-zhuang-tu-fang-hui": (
        "tree_diagram",
        {"group_labels": ["红", "白"], "group_counts": [2, 1], "stages": "2",
         "replace": "on", "show_prob": "on", "show_path": "on", "title": "有放回摸两次"},
    ),
    "mo-qiu-shu-zhuang-tu-bu-fang-hui": (
        "tree_diagram",
        {"group_labels": ["红", "白"], "group_counts": [2, 1], "stages": "2",
         "replace": "off", "show_prob": "on", "show_path": "on", "title": "不放回摸两次"},
    ),
    # 注意：tree_diagram 总球数须 ≤4（3红2白会丢球，已实测），勿超
    "liang-hong-liang-bai-shu-zhuang-tu": (
        "tree_diagram",
        {"group_labels": ["红", "白"], "group_counts": [2, 2], "stages": "2",
         "replace": "off", "show_prob": "on", "show_path": "on", "title": "不放回抽两次"},
    ),
    "xiang-liang-jia-fa-ping-xing-si-bian-xing": (
        "vector",
        {"op": "add_parallelogram", "ax": 3, "ay": 2, "bx": -1, "by": 3,
         "show_components": "on", "grid": "on"},
    ),
    "xiang-liang-jian-fa": (
        "vector",
        {"op": "subtract", "ax": 3, "ay": 2, "bx": -1, "by": 3,
         "show_components": "on", "grid": "on"},
    ),
    "xiang-liang-jia-fa-san-jiao-xing": (
        "vector",
        {"op": "add_triangle", "ax": 3, "ay": 2, "bx": -1, "by": 3,
         "show_components": "on", "grid": "on"},
    ),
    "dan-wei-yuan-er-xiang-xian": (
        "unit_circle",
        {"deg": 120, "show_sin": "on", "show_cos": "on", "show_tan": "off", "grid": "on"},
    ),
    "dan-wei-yuan-san-jiao-han-shu-xian": (
        "unit_circle",
        {"deg": 50, "show_sin": "on", "show_cos": "on", "show_tan": "on", "grid": "on"},
    ),
    # —— D6 平行线族（第五批）——
    "san-xian-ba-jiao-tu": (
        "parallel_transversal",
        {"length": 12, "gap": 4, "slope": 0.9, "cross_ratio": 0.5},
    ),
    "ping-xing-xian-tu": (
        "parallel_lines",
        {"length": 12, "gap": 6},
    ),
    # —— D7 立体几何实体族（第六批）——
    "san-leng-zhu-shi-ti": (
        "triangular_prism", {"a": 8, "b": 5, "c": 8},
    ),
    "si-leng-zhui-shi-ti": (
        "quadrilateral_pyramid", {"a": 8, "b": 5, "c": 8},
    ),
    "zheng-fang-ti-shi-ti": (
        "cube", {"side": 7},
    ),
    "yuan-zhu-shi-ti": (
        "cylinder", {"r": 4, "h": 8},
    ),
    "yuan-zhui-shi-ti": (
        "cone", {"r": 4, "h": 8},
    ),
    # —— 认知审查试点：平面图形族（2026-10-18）——
    "ping-xing-si-bian-xing-tu": (
        "parallelogram", {"base": 8, "height": 5, "skew": 0.25},
    ),
    "ti-xing-tu": (
        "trapezoid", {"bottom": 9, "top": 5, "height": 5, "offset": 0},
    ),
    "yuan-tu": (
        "circle", {"r": 5},
    ),
    "shan-xing-tu": (
        "sector", {"r": 5, "deg": 90},
    ),
    "chang-fang-xing-tu": (
        "rect", {"w": 8, "h": 5},
    ),
    "zheng-fang-xing-tu": (
        "square", {"side": 6},
    ),
    # —— 批次 A：1–2 年级核心课时（2026-10-18）——
    "san-jiao-xing-tu": (
        "triangle", {"base": 8, "height": 6, "offset": 0.4},
    ),
    "ten-frame-3-2": (
        "ten_frame", {"filled": 3, "added": 2, "mode": "normal"},
    ),
    "ten-frame-6-3": (
        "ten_frame", {"filled": 6, "added": 3, "mode": "make_ten"},
    ),
    "ten-frame-8-5": (
        "ten_frame", {"filled": 8, "added": 5, "mode": "make_ten"},
    ),
    "base-ten-13": (
        "base_ten_blocks", {"tens": 1, "ones": 3, "mode": "add"},
    ),
    "base-ten-13-subtract": (
        "base_ten_blocks", {"tens": 1, "ones": 3, "mode": "subtract"},
    ),
    "base-ten-46": (
        "base_ten_blocks", {"tens": 4, "ones": 6, "mode": "add"},
    ),
    "base-ten-36-subtract": (
        "base_ten_blocks", {"tens": 3, "ones": 6, "mode": "subtract"},
    ),
    "number-line-20": (
        "number_line", {"min": 0, "max": 20, "marks": [5, 10, 15, 20]},
    ),
    "number-line-50": (
        "number_line",
        {"min": 0, "max": 50, "marks": [20, 30, 40, 50],
         "jumps": [{"from": 20, "to": 40, "label": "+20"}]},
    ),
    "number-line-cm": (
        "number_line", {"min": 0, "max": 20, "marks": [1, 5, 10, 15, 20]},
    ),
    "bar-model-5-3": (
        "bar_model", {"segments": [5, 3], "labels": ["甲", "乙"], "compare": "on"},
    ),
    "bar-model-div3": (
        "bar_model", {"segments": [4, 4, 4], "labels": ["第1份", "第2份", "第3份"]},
    ),
    "bar-model-remainder": (
        "bar_model", {"segments": [3, 3, 3, 2], "labels": ["1份", "1份", "1份", "余2"]},
    ),
    "area-3x4": (
        "area_model", {"rows": 3, "cols": 4, "shaded": 12, "split": "on"},
    ),
    "area-7x8": (
        "area_model", {"rows": 7, "cols": 8, "shaded": 56, "split": "on"},
    ),
    "bar-chart-classify": (
        "bar_chart",
        {"values": [5, 3, 2], "labels": ["红", "黄", "蓝"], "show_values": "on"},
    ),
    "ten-frame-8-2": (
        "ten_frame", {"filled": 8, "added": 2, "mode": "make_ten"},
    ),
    "ten-frame-9-5": (
        "ten_frame", {"filled": 9, "added": 5, "mode": "make_ten"},
    ),
    "base-ten-52-subtract": (
        "base_ten_blocks", {"tens": 5, "ones": 2, "mode": "subtract"},
    ),
    "bar-model-45-30": (
        "bar_model", {"segments": [45, 30], "labels": ["45", "30"]},
    ),
    "bar-model-15-9": (
        "bar_model", {"segments": [15, 9], "labels": ["甲", "乙"], "compare": "on"},
    ),
    "bar-model-13-4": (
        "bar_model",
        {"segments": [4, 4, 4, 1], "labels": ["1 个", "1 个", "1 个", "余 1"]},
    ),
    "bar-chart-3-3-2": (
        "bar_chart",
        {"values": [3, 3, 2], "labels": ["红", "黄", "蓝"], "show_values": "on"},
    ),
    "ruler-cm-10": (
        "number_line", {"min": 0, "max": 10, "marks": []},
    ),
    # —— 批次 A3：二下倍的认识、万以内数的组成（2026-10-18）——
    "bar-model-3x4": (
        "bar_model", {"segments": [4, 4, 4], "labels": ["4", "4", "4"]},
    ),
    "bar-model-325": (
        "bar_model",
        {"segments": [300, 20, 5], "labels": ["3 个百", "2 个十", "5 个一"]},
    ),
    # —— 批次 B1：三年级数与运算、分数初步、面积（2026-10-18）——
    # fraction-bar-compare-2-4-3-4、fraction-bar-add-1-4-2-4 已改为手绘静态 SVG：
    # 接口同分母也不输出色块（见 docs/geofigure-capability-requests.md §12.1），勿重新渲染覆盖。
    "area-4x6": (
        "area_model", {"rows": 4, "cols": 6, "shaded": 24, "split": "on"},
    ),
    "area-10x10": (
        "area_model", {"rows": 10, "cols": 10, "shaded": 100, "split": "on"},
    ),
    "area-1x10-3": (
        "area_model", {"rows": 1, "cols": 10, "shaded": 3, "split": "off"},
    ),
    "area-3x5": (
        "area_model", {"rows": 3, "cols": 5, "shaded": 15, "split": "on"},
    ),
    "bar-model-12x4": (
        "bar_model",
        {"segments": [40, 8], "labels": ["10×4=40", "2×4=8"]},
    ),
    "bar-model-24-3": (
        "bar_model",
        {"segments": [8, 8, 8], "labels": ["8 元", "8 元", "8 元"]},
    ),
    "bar-model-60-div3": (
        "bar_model",
        {"segments": [20, 20, 20], "labels": ["20", "20", "20"]},
    ),
    "bar-model-47-6": (
        "bar_model",
        {"segments": [42, 5], "labels": ["6×7=42", "余 5"]},
    ),
    "bar-model-23x14": (
        "bar_model",
        {"segments": [230, 92], "labels": ["23×10", "23×4"]},
    ),
    # —— 批次 B2：四年级小数、角、统计、运算定律（2026-10-18）——
    # 竖式（vertical-*.svg）为手绘静态 SVG，模板 vertical_arithmetic 尚未上线，勿在此登记。
    "area-10x10-30": (
        "area_model", {"rows": 10, "cols": 10, "shaded": 30, "split": "on"},
    ),
    "bar-model-distribute-4-6": (
        "bar_model",
        {"segments": [100, 150], "labels": ["4×25=100", "6×25=150"]},
    ),
    # —— 批次 C：5–6 年级分数、比例、圆柱圆锥（2026-10-18）——
    # 分数条 / 分数面积图 / 分数除法为手绘静态 SVG（fraction_bar 接口缺陷，见 §12.1）。
    "bar-model-3-2": (
        "bar_model",
        {"segments": [3, 2], "labels": ["3 份", "2 份"]},
    ),
    # —— 批次 D：7–9 年级函数、统计、圆（2026-10-18）——
    "function-linear-2x1": (
        "function_plot",
        {"kind": "linear", "a": 2, "b": 1, "x_min": -3, "x_max": 4,
         "show_key_points": "on", "grid": "on"},
    ),
    # 反比例图象为手绘静态 SVG：function_plot inverse 在 x→0 处自动缩放导致曲线被压成竖线。
    "function-quadratic-x2": (
        "function_plot",
        {"kind": "quadratic", "a": 1, "b": 0, "c": 0, "x_min": -3, "x_max": 3,
         "show_key_points": "on", "grid": "on"},
    ),
    "circle-line-separate": (
        "circle_line_position", {"r": 5, "d": 9, "mode": "separate", "grid": "off"},
    ),
    "circle-line-tangent": (
        "circle_line_position", {"r": 5, "d": 5, "mode": "tangent", "grid": "off"},
    ),
    "circle-line-intersect": (
        "circle_line_position", {"r": 5, "d": 3, "mode": "intersect", "grid": "off"},
    ),
    # —— 批次 E：10–12 年级三角、圆锥曲线、向量（2026-10-18）——
    "xiang-liang-tou-ying": (
        "vector",
        {"op": "projection", "ax": 3, "ay": 2, "bx": 4, "by": 0,
         "show_components": "on", "grid": "on"},
    ),
    "xiang-liang-jia-jiao": (
        "vector",
        {"op": "angle", "ax": 3, "ay": 2, "bx": 1, "by": 3,
         "show_angle": "on", "grid": "on"},
    ),
    # 已实测弃用（2026-10-18）：fraction_bar compare 不支持异分母（静默只画一条）；
    # number_line 小数刻度被取整；balance_equation 底部固定「等式性质」文字与等量代换冲突；
    # bar_model compare 强制显示「总量/相差」且可出负差值。缺口已登记 docs/geofigure-capability-requests.md
    # —— 批次 F：GeoFigure 2026-10-22 新版能力（P0 修复 + 函数/统计/集合/小学学具/几何/位置）——
    # 参数均按新版 /api/v1/templates 口径实测；vertical-23x14 已有手绘静态图，不在此重渲染。
    "exp-two-curves": (
        "function_plot",
        {"kind": "expression",
         "curves": [{"expression": "2^x", "domain": [-2, 2], "label": "y=2^x"},
                    {"expression": "(1/2)^x", "domain": [-2, 2], "label": "y=(1/2)^x"}],
         "x_min": -3, "x_max": 3, "y_min": -1, "y_max": 5, "points": [0],
         "show_key_points": "off"},
    ),
    "log-single": (
        "function_plot",
        {"kind": "expression",
         "curves": [{"expression": "log(x)/log(2)", "domain": [0.05, 8], "label": "y=log₂x"}],
         "x_min": 0, "x_max": 8, "y_min": -2, "y_max": 4, "points": [1]},
    ),
    "quadratic-roots": (
        "function_plot",
        {"kind": "quadratic", "a": 1, "b": -2, "c": -3,
         "x_min": -4, "x_max": 4, "y_min": -5, "y_max": 6,
         "points": [-1, 3], "show_key_points": "on", "grid": "on"},
    ),
    "normal-1sigma": (
        "normal_curve",
        {"mu": 0, "sigma": 1, "shade": [-1, 1], "show_3sigma": "on"},
    ),
    "regression-fit": (
        "scatter_plot",
        {"points": [{"x": 1, "y": 2.1}, {"x": 2, "y": 3.9}, {"x": 3, "y": 6.2},
                    {"x": 4, "y": 7.8}, {"x": 5, "y": 10.1}],
         "fit": "on", "show_equation": "on", "show_r2": "on", "residuals": "on"},
    ),
    "box-plot-1to7": (
        "box_plot", {"values": [1, 2, 3, 4, 5, 6, 7], "show_outliers": "on"},
    ),
    "venn-2-intersection": (
        "venn_diagram",
        {"sets": 2, "labels": ["A", "B"], "highlight": ["ab"],
         "elements": [{"region": "a", "text": "1"}, {"region": "ab", "text": "2"},
                      {"region": "b", "text": "3"}], "show_counts": "off"},
    ),
    "counting-outfits": (
        "counting_diagram",
        {"layers": [{"name": "上衣", "options": ["红", "蓝", "白"]},
                    {"name": "裤子", "options": ["长", "短"]}]},
    ),
    "fraction-compare-1-4-3-4": (
        "fraction_bar",
        {"denominator": 4, "numerators": [1, 3], "mode": "compare"},
    ),
    "fraction-add-1-2-1-3": (
        "fraction_bar",
        {"denominator": 2, "numerators": [1], "denominator2": 3, "mode": "add"},
    ),
    "ratio-3-2-25": (
        "ratio_double_line",
        {"ratio_a": 3, "ratio_b": 2, "total": 25, "labels": ["甲", "乙"]},
    ),
    "fraction-word-2-3-12": (
        "fraction_word_problem",
        {"numerator": 2, "denominator": 3, "known_value": 12,
         "unknown": "whole", "unit_label": "元"},
    ),
    "protractor-60": ("protractor", {"angle": 60}),
    "place-value-1234567890": (
        "place_value_chart",
        {"number": "1234567890", "highlight": 0, "show_reading": "on"},
    ),
    "money-change-38-50": (
        "money_model",
        {"denominations": [20, 20, 10], "counts": [1, 1, 1],
         "mode": "change", "price": 38, "paid": 50},
    ),
    "clock-8-30": (
        "clock_face",
        {"hour": 8, "minute": 30, "second": 0, "show_second": "off",
         "digital": "on", "format": "12"},
    ),
    "compass-perp": (
        "compass_construction",
        {"mode": "perpendicular_bisector", "step": 3, "size": 8},
    ),
    "cube-stack-321210101": (
        "cube_stack_view",
        {"heights": [3, 2, 1, 2, 1, 0, 1, 0, 1], "cols": 3,
         "view": "all", "show_counts": "on"},
    ),
    "vector3d-abc": (
        "vector3d",
        {"points": [{"name": "A", "x": 2, "y": 0, "z": 0, "label": "A"},
                    {"name": "B", "x": 0, "y": 2, "z": 0, "label": "B"},
                    {"name": "C", "x": 0, "y": 0, "z": 2, "label": "C"}],
         "vectors": [{"from": "O", "to": "A", "label": "a"},
                     {"from": "O", "to": "B", "label": "b"},
                     {"from": "O", "to": "C", "label": "c"}], "plane": "off"},
    ),
    "coord-point-3-4": (
        "coordinate-system",
        {"x_min": 0, "x_max": 8, "y_min": 0, "y_max": 6, "tick_step": 1,
         "points": [{"x": 3, "y": 4, "label": "(3,4)"}], "grid": "on"},
    ),
    "coord-bearing-30-5": (
        "coordinate-system",
        {"x_min": -2, "x_max": 6, "y_min": -2, "y_max": 6, "tick_step": 1,
         "rays": [{"angle": 30, "distance": 5, "label": "北偏东30°，5 km"}],
         "observer": "O", "compass": "on", "distance_unit": "km", "grid": "on"},
    ),
    "coord-route-school-park-bookstore": (
        "coordinate-system",
        {"x_min": 0, "x_max": 7, "y_min": 0, "y_max": 6, "tick_step": 1,
         "points": [{"x": 0, "y": 0, "label": "学校"},
                    {"x": 3, "y": 4, "label": "公园"},
                    {"x": 6, "y": 2, "label": "书店"}],
         "connect": "line", "connect_arrow": "on", "grid": "on"},
    ),
    # —— 2026-11-08 低年级概念页补页（数量关系 / 人民币 / 表内乘法）——
    "bar-model-9-14": (
        "bar_model",
        {"segments": [14, 9], "labels": ["小明", "小红"],
         "compare": "on", "unit": "枚"},
    ),
    "bar-model-15-9-trees": (
        "bar_model",
        {"segments": [15, 9], "labels": ["苹果树", "梨树"],
         "compare": "on", "unit": "棵"},
    ),
    "rmb-denominations": (
        "money_model",
        {"denominations": [100, 50, 20, 10, 5, 1, 0.5, 0.1],
         "counts": [1, 1, 1, 1, 1, 1, 1, 1], "mode": "count"},
    ),
    "number-line-kou-jue-5": (
        "number_line",
        {"min": 0, "max": 30, "tick_step": 5,
         "marks": [5, 10, 15, 20, 25],
         "mark_labels": ["一五得五", "二五一十", "三五十五", "四五二十", "五五二十五"]},
    ),
    "number-line-kou-jue-7": (
        "number_line",
        {"min": 0, "max": 50, "tick_step": 7,
         "marks": [7, 14, 21, 28, 35, 42, 49],
         "mark_labels": ["一七得七", "二七十四", "三七二十一", "四七二十八",
                          "五七三十五", "六七四十二", "七七四十九"]},
    ),
    "number-line-kou-jue-9": (
        "number_line",
        {"min": 0, "max": 50, "tick_step": 9,
         "marks": [9, 18, 27, 36, 45],
         "mark_labels": ["一九得九", "二九十八", "三九二十七", "四九三十六",
                          "五九四十五"]},
    ),
    # —— 2026-11-08 三上混合运算概念页补页 ——
    "bar-model-8x3-plus-5": (
        "bar_model",
        {"segments": [8, 8, 8, 5],
         "labels": ["彩笔", "彩笔", "彩笔", "本子"], "unit": "元"},
    ),
    "number-line-20-8-3": (
        "number_line",
        {"min": 0, "max": 25, "tick_step": 5, "marks": [12, 15, 20],
         "jumps": [{"from": 20, "to": 12, "label": "-8"},
                   {"from": 12, "to": 15, "label": "+3"}]},
    ),
    "bar-model-two-sets-30": (
        "bar_model",
        {"segments": [24, 6, 24, 6],
         "labels": ["本子", "笔", "本子", "笔"], "unit": "元"},
    ),
    "bar-model-24-div-4": (
        "bar_model",
        {"segments": [4, 4, 4, 4, 4, 4],
         "labels": ["桌1", "桌2", "桌3", "桌4", "桌5", "桌6"], "unit": "人"},
    ),
    # —— 2026-11-08 二下《时间在哪里》概念页补页 ——
    "clock-8-15": (
        "clock_face",
        {"hour": 8, "minute": 15, "second": 0, "show_second": "off",
         "digital": "on", "format": "12"},
    ),
    "clock-8-05": (
        "clock_face",
        {"hour": 8, "minute": 5, "second": 0, "show_second": "off",
         "digital": "on", "format": "12"},
    ),
    # —— 2026-11-08 一上《5以内数加与减》概念页补页 ——
    "bar-model-2-3-total-5": (
        "bar_model",
        {"segments": [2, 3], "labels": ["一部分", "另一部分"],
         "show_total": "on", "total_label": "5", "unit": "个"},
    ),
    "number-line-5-2": (
        "number_line",
        {"min": 0, "max": 5, "tick_step": 1,
         "jumps": [{"from": 5, "to": 3, "label": "-2"}]},
    ),
    # —— 2026-11-08 三上《数字编码》+ 三下《整数除法（一）》概念页补页 ——
    "bar-model-student-id-9": (
        "bar_model",
        {"segments": [4, 2, 2, 1],
         "labels": ["入学年份", "班级", "序号", "性别"],
         "show_total": "on", "total_label": "9", "unit": "位"},
    ),
    "bar-model-postal-6": (
        "bar_model",
        {"segments": [2, 1, 1, 2],
         "labels": ["省", "邮区", "县", "投递局"],
         "show_total": "on", "total_label": "6", "unit": "位"},
    ),
    "bar-model-id-18": (
        "bar_model",
        {"segments": [6, 8, 3, 1],
         "labels": ["地址码", "出生日期", "顺序码", "校验码"],
         "show_total": "on", "total_label": "18", "unit": "位"},
    ),
    "bar-model-52-div-4": (
        "bar_model",
        {"segments": [13, 13, 13, 13],
         "labels": ["第1份", "第2份", "第3份", "第4份"],
         "show_total": "on", "total_label": "52", "unit": "根"},
    ),
    "bar-model-13-div-4": (
        "bar_model",
        {"segments": [3, 3, 3, 3, 1],
         "labels": ["第1份", "第2份", "第3份", "第4份", "余下"],
         "show_total": "on", "total_label": "13", "unit": "个"},
    ),
    # —— 2026-11-09 高中《函数的应用》概念页补页 ——
    # growth-exp-poly-log 已改为手绘静态 SVG：接口在 y_max>5 时横轴范围失控
    # （请求 x∈[0,4] 却渲染 -14..18，曲线挤成窄带；y_max≤5 又装不下 2^4=16），勿重新渲染覆盖。
    # —— 2026-12-09 人教版七上《有理数》教材同步页配图 ——
    "shu-zhou-san-yao-su": (
        "number_line",
        {"min": -4, "max": 4, "tick_step": 1,
         "marks": [-3, -1.5, 2]},
    ),
    "fu-shu-bi-jiao-da-xiao": (
        "number_line",
        {"min": -5, "max": 3, "tick_step": 1,
         "marks": [-4, -2, 1]},
    ),
}


def load_key() -> str:
    for line in (ROOT / ".env").read_text().splitlines():
        if line.startswith("GEOFIGURE_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    sys.exit("缺少 .env 的 GEOFIGURE_API_KEY")


def main() -> None:
    slugs = sys.argv[1:] or list(MAPPING)
    unknown = [s for s in slugs if s not in MAPPING]
    if unknown:
        sys.exit(f"未知 slug：{unknown}")

    items = [
        {
            "figure": {
                "schema_version": 1,
                "mode": "template",
                "template": {"type": MAPPING[s][0], "params": MAPPING[s][1]},
            },
            "format": "svg",
        }
        for s in slugs
    ]
    req = urllib.request.Request(
        API,
        data=json.dumps({"items": items}).encode(),
        headers={
            "Content-Type": "application/json",
            "X-API-Key": load_key(),
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        payload = json.load(resp)

    if not payload.get("ok"):
        sys.exit(f"批量渲染失败：{payload}")

    SVG_DIR.mkdir(parents=True, exist_ok=True)
    failed = False
    for slug, result in zip(slugs, payload["results"]):
        if not result.get("ok"):
            print(f"[失败] {slug}: {result.get('error')} {result.get('message')}")
            failed = True
            continue
        out = SVG_DIR / f"{slug}.svg"
        out.write_text(result["svg"], encoding="utf-8")
        print(f"[完成] {out.name}（{out.stat().st_size} 字节）")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
