#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
为 src/data/concepts.yaml 的每条 prereq（先修）边补充强度 strength。

背景
----
现有 concepts.yaml 的 prereq 是「本概念 → 前置概念名」的无类型有向边。
参考 cn-math-taxonomy 的做法，给每条边标注强度：
  hard：不会前置基本无法学本概念（硬门槛）
  soft：会前置对学本概念明显有帮助（类比 / 简化 / 背景），但不是门槛

改造原则（最小侵入、向后兼容）
------------------------------
1. 不改动原有 `prereq: [A, B]` 行——GradeNetwork.astro 等消费方按「名字数组」读取，
   保持该字段类型不变即零破坏。
2. 紧跟在 prereq 行后插入一行 `prereq_strength: {A: hard, B: hard}`（名字 → 强度）。
3. 空 prereq（[]）不插入，避免噪声；消费方读不到该字段时按 hard 处理。
4. 幂等：条目内已有 prereq_strength 则跳过，可反复运行。
5. 默认 dry-run：只打印将要写入的 diff；加 --write 才落盘，可用 --backup 留 .bak。

用法
----
  python3 scripts/add-prereq-strength.py             # 预览 diff（不写盘）
  python3 scripts/add-prereq-strength.py --check     # 仅校验对齐 / 悬空引用，不写盘
  python3 scripts/add-prereq-strength.py --write     # 写入
  python3 scripts/add-prereq-strength.py --write --backup   # 写入前生成 .bak
"""

from __future__ import annotations

import argparse
import re
import shutil
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
TARGET = REPO / "src" / "data" / "concepts.yaml"

ENTRY_RE = re.compile(r"^- name:")
NAME_RE = re.compile(r"^- name:\s*(.+?)\s*$")
ALIAS_RE = re.compile(r"^\s*aliases:\s*\[(.*)\]\s*$")
PREREQ_RE = re.compile(r"^(\s*)prereq:\s*\[(.*)\]\s*$")
STRENGTH_RE = re.compile(r"^\s*prereq_strength:")

DEFAULT_STRENGTH = "hard"
VALID_STRENGTH = {"hard", "soft"}

# YAML flow 标量中需要加引号的字符（保守起见，含这些字符的键一律双引号包裹）
_NEEDS_QUOTE = set(',{}[]:#&*!|>\'"%@`\n\t')


def yaml_key(name: str) -> str:
    """把一个概念名转成 YAML 流式映射的合法键（必要时加双引号）。"""
    if name == "" or name[0] in "-? " or name[-1] == " " or any(c in _NEEDS_QUOTE for c in name):
        return '"' + name.replace('"', '\\"') + '"'
    return name


def parse_prereq(value: str) -> list[str]:
    """把 `[A, B]` 里的内容拆成名字列表（保持顺序、去空、去重）。"""
    items: list[str] = []
    for raw in value.split(","):
        n = raw.strip()
        if n and n not in items:
            items.append(n)
    return items


def build_strength_line(indent: str, names: list[str], default: str) -> str:
    pairs = ", ".join(f"{yaml_key(n)}: {default}" for n in names)
    return f"{indent}prereq_strength: {{{pairs}}}"


def entry_spans(lines: list[str]) -> list[tuple[int, int]]:
    """返回每个条目的 [start, end) 行号区间（start 为 `- name:` 行）。"""
    starts = [i for i, ln in enumerate(lines) if ENTRY_RE.match(ln)]
    spans: list[tuple[int, int]] = []
    for idx, s in enumerate(starts):
        e = starts[idx + 1] if idx + 1 < len(starts) else len(lines)
        spans.append((s, e))
    return spans


def analyze(lines: list[str]):
    """扫描全文，产出插入计划与若干诊断信息。"""
    inserts: list[tuple[int, str]] = []          # (在第几行之后插入, 插入内容)
    names_seen: dict[str, int] = {}
    alias_to_name: dict[str, str] = {}
    prereq_refs: dict[str, list[str]] = {}
    problems: list[str] = []

    def bump(key: str) -> None:
        names_seen[key] = names_seen.get(key, 0) + 1

    for start, end in entry_spans(lines):
        m = NAME_RE.match(lines[start])
        own_name = m.group(1) if m else None
        if own_name:
            bump(own_name)
            for i in range(start, end):
                am = ALIAS_RE.match(lines[i])
                if am:
                    for a in parse_prereq(am.group(1)):
                        alias_to_name.setdefault(a, own_name)

        prereq_idx = next(
            (i for i in range(start, end) if PREREQ_RE.match(lines[i])), None
        )
        if prereq_idx is None:
            problems.append(f"L{start + 1}: 条目缺 prereq 行（{own_name}）")
            continue

        pm = PREREQ_RE.match(lines[prereq_idx])
        indent = pm.group(1)
        names = parse_prereq(pm.group(2))
        if own_name:
            prereq_refs[own_name] = names

        has_strength = any(STRENGTH_RE.match(lines[i]) for i in range(start, end))
        if has_strength:
            continue  # 幂等：已标注，跳过
        if not names:
            continue  # 空 prereq 不插
        inserts.append((prereq_idx, build_strength_line(indent, names, DEFAULT_STRENGTH)))

    # 引用诊断：区分「别名引用（应规范化为规范名）」与「真悬空（未登记）」
    alias_refs: dict[str, str] = {}
    unknown: set[str] = set()
    for refs in prereq_refs.values():
        for ref in refs:
            if ref in names_seen:
                continue
            if ref in alias_to_name:
                alias_refs[ref] = alias_to_name[ref]
            else:
                unknown.add(ref)
    dups = sorted({n for n, c in names_seen.items() if c > 1})
    return inserts, sorted(alias_refs.items()), sorted(unknown), dups, problems


def render(lines: list[str], inserts: list[tuple[int, str]]) -> list[str]:
    add_after = {i: text for i, text in inserts}
    out: list[str] = []
    for i, ln in enumerate(lines):
        out.append(ln)
        if i in add_after:
            out.append(add_after[i])
    return out


def change_report(lines: list[str], inserts: list[tuple[int, str]]) -> str:
    buf: list[str] = []
    for i, text in inserts:
        buf.append(f"+（在 L{i + 1} 后）{text}")
    return "\n".join(buf)


def main() -> int:
    ap = argparse.ArgumentParser(description="为 concepts.yaml 的 prereq 边补充 strength 字段")
    ap.add_argument("--write", action="store_true", help="落盘写入（默认仅预览）")
    ap.add_argument("--check", action="store_true", help="仅校验，不写盘")
    ap.add_argument("--backup", action="store_true", help="写入前生成 .bak 备份")
    args = ap.parse_args()

    if not TARGET.exists():
        print(f"找不到目标文件：{TARGET}", file=sys.stderr)
        return 1

    text = TARGET.read_text(encoding="utf-8")
    lines = text.splitlines()
    inserts, alias_refs, unknown, dups, problems = analyze(lines)

    print(f"目标：{TARGET.relative_to(REPO)}")
    print(f"待插入 prereq_strength 行：{len(inserts)} 条")

    if args.check or not args.write:
        if problems:
            print("\n[结构问题]")
            for p in problems:
                print("  -", p)
        if dups:
            print(f"\n[重名概念 {len(dups)} 个]（name 键可能歧义，建议先统一口径）")
            for d in dups:
                print(f"  - {d}")
        if alias_refs:
            print(f"\n[别名引用 {len(alias_refs)} 个]（prereq 用了别名，建议改规范名）")
            for ref, canon in alias_refs:
                print(f"  - {ref} → {canon}")
        if unknown:
            print(f"\n[真悬空引用 {len(unknown)} 个]（前置名既非规范名也非别名）")
            for u in unknown:
                print(f"  - {u}")

    if args.check:
        return 0

    if not inserts:
        print("\n无需改动（已全部标注或无可标注项）。")
        return 0

    if not args.write:
        print("\n--- 变更预览（dry-run，加 --write 才落盘）---")
        print(change_report(lines, inserts))
        print("\n提示：如需把部分边改为 soft，运行后手工把对应值 hard 改成 soft 即可。")
        return 0

    if args.backup:
        bak = TARGET.with_suffix(TARGET.suffix + ".bak")
        shutil.copy2(TARGET, bak)
        print(f"已备份：{bak.name}")

    new_text = "\n".join(render(lines, inserts)) + "\n"
    TARGET.write_text(new_text, encoding="utf-8")
    print(f"已写入 {len(inserts)} 行 → {TARGET.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
