---
name: mdx-math-safe
description: Author block math safely in libremath MDX — keep $$ on its own line and avoid String.replace $$ traps. Use when batch-editing MDX formulas, writing display equations, or fixing raw-LaTeX rendering. Not for layout, components, or non-math content.
---

# mdx-math-safe

Apply whenever you are:
- Writing or editing display math (`$$`) in any `src/content/**/*.mdx`
- Writing a Node script that patches MDX math across the repo
- Diagnosing a page where block formulas show as raw LaTeX source

Skip for layout, component, or non-math content work.

## Rule 1 — Block math must have `$$` on its own line

`remark-math` only emits a block-level `math` node when the opening `$$` starts a line by itself. Same-line `$$...$$` is parsed as **inline** math (`inlineMath`), so it renders inline and any multi-line content collapses. Units or trailing text after `$$` on the same line also break the block.

Do — `$$` stands alone on its own line:

```
$$
\begin{aligned}
a+b &= c
\end{aligned}
$$
```

For several short display formulas in one example, give each its own block (do not chain same-line `$$` blocks on consecutive lines — they merge into one paragraph and break):

```
$$
S=(a+b)h\div2
$$

$$
h=2S\div(a+b)
$$
```

Don't — this becomes inline math, not a display block:

```
$$S=(a+b)h\div2$$
```

Units after a formula go inside `\text{}` and stay within the block:

```
$$
S \approx 18\ \text{平方厘米}
$$
```

## Rule 2 — Multi-line `aligned` blocks

The opening `$$` must be alone on its line. `$$\begin{aligned}` on one line also breaks — remark-math needs the `$$` delimiter to stand alone, then the environment, then the closing `$$` on its own line:

```
$$
\begin{aligned}
S_{梯形}&=(6+10)\times5\div2=40\\
S_{三角形}&=6\times3\div2=9
\end{aligned}
$$
```

## Rule 3 — Never let `String.replace` touch `$$`

In JavaScript, `String.prototype.replace` treats `$$` in the **replacement** string as an escape for a single `$`. Any script that does:

```js
raw = raw.replace(oldStr, '$$\n\\begin{aligned}...');
```

silently writes a single `$` to the file. remark-math then sees a broken inline-math delimiter, the display block disappears entirely, and the page degrades to raw LaTeX source (because `katex-runtime.mjs` never receives a `math-display` node to convert).

**Safe patterns for batch scripts:**

- `raw.split(old).join(newStr)` — the replacement string is literal; no `$$` escape.
- Line-by-line map — read lines, rewrite whole lines that equal `'$'` to `'$$'`; the value is data, not a replace pattern.
- `fs.writeFileSync(filePath, fullyBuiltString)` of a string assembled without `replace`.

Never use `.replace(pattern, strContainingDollarDollar)` to inject `$$`.

**Quick audit after any batch script** — single-`$` lines must be zero, double-`$$` lines must be even:

```bash
grep -nE '^\$$'   path/to/file.mdx   # must be 0
grep -nE '^\$\$$' path/to/file.mdx   # even count
```

## Verify after changes

1. `node scripts/validate-content.mjs 2>&1 | grep 合计` — must show `0 errors，0 warnings`.
2. `corepack pnpm build` (background, ~90–150 s on 3.6 GB RAM) — `EXIT=0`.
3. Confirm block math rendered as KaTeX, not raw source:
   ```bash
   # raw source leaking = broken; must be 0
   grep -c 'language-math math-display' dist/<page>/index.html
   # rendered display = good; must be > 0 for pages that have $$
   grep -c 'katex-display' dist/<page>/index.html
   ```
   Whole-site sweep:
   ```bash
   grep -rl 'class="language-math math-display"' dist --include=*.html | wc -l   # must be 0
   ```

## Pipeline reference

- `astro.config.mjs` — `markdown.remarkPlugins = [remarkMath]`; `rehypePlugins` includes `katexRuntime`.
- `src/plugins/katex-runtime.mjs` — matches a `pre` whose inner `code` has class `math-display`, replaces the node with `<KatexMath display>`.
- `src/components/KatexMath.astro` — calls `katex.renderToString` at page **render** time (not transform time) to keep build memory low on 3.6 GB RAM.
