// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import geoFigure, { geoFigureRemark } from '@geofigure/astro';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeSlug from 'rehype-slug';
import { sectionCards } from './src/plugins/section-cards.mjs';
import { katexRuntime } from './src/plugins/katex-runtime.mjs';
import { autolink } from './src/plugins/autolink.mjs';
import { fileURLToPath } from 'node:url';

// rehype 顺序：slug（加锚点）→ section-cards（定义段包卡片）→
// katex-runtime（公式节点→运行时组件，避免 transform 期 KaTeX 撑爆构建内存）→ autolink
// NO_KATEX 仅供内存诊断对照，正常构建不设置

export default defineConfig({
  site: 'https://libremath.cn',
  output: 'static',
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.includes('/fuxi'),
    }),
    geoFigure({ injectRemark: false }),
  ],
  markdown: {
    // 已有 remarkPlugins，故 injectRemark: false，geoFigureRemark 以插件本体挂入（见 @geofigure/astro 文档）
    remarkPlugins: [remarkMath, geoFigureRemark],
    // NO_KATEX / NO_AUTOLINK 仅供内存诊断对照，正常构建不设置
    rehypePlugins: [
      rehypeSlug,
      sectionCards,
      ...(process.env.NO_KATEX ? [] : [katexRuntime]),
      ...(process.env.NO_AUTOLINK ? [] : [autolink]),
    ],
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '~': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  },
});
