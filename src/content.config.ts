import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/; // 小写拼音 + 连字符
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// glob loader 的 YAML 解析会把 2026-09-21 标量变成 Date，这里统一归一化为字符串
const dateString = z.preprocess(
  (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v),
  z.string().regex(DATE),
);

/** 全类型共用字段 */
const baseFields = {
  title: z.string().min(4).max(60), // H1，等于用户搜索原句
  slug: z.string().regex(SLUG, 'slug 必须是小写拼音+连字符'),
  aliases: z.array(z.string()).default([]), // 同义词，用于内链匹配
  summary: z.string().min(20).max(120), // 首段直答，进 meta description
  tags: z.array(z.string()).default([]),
  grade: z.number().int().min(1).max(12).optional(), // 1-9 义务教育（六三制）+ 10-12 高中
  term: z.enum(['上', '下']).optional(),
  concepts: z.array(z.string()).default([]), // 关联概念名，命中 concepts.yaml 自动内链
  // ↓ 注意区分：prerequisites 是「结论的适用前提/边界」，priorConcepts 是「学习前置概念」
  prerequisites: z
    .array(z.string())
    .min(1), // ★ 适用前提/边界，至少 1 条；只能写前提，不得写结论
  priorConcepts: z.array(z.string()).default([]), // 前置概念名（知识图谱与「前置缺失」提示）
  curriculum: z.array(z.string()).default([]), // 课标取值「领域·主题」，字典见 taxonomy.yaml
  pitfalls: z.array(z.string()).min(1), // ★ 高频误解，至少 1 条
  examples: z.object({
    positive: z.array(z.string()).min(1), // ★ 正例
    negative: z.array(z.string()).min(1), // ★ 反例，至少 1 个
  }),
  faq: z
    .array(z.object({ q: z.string(), a: z.string() }))
    .min(3)
    .max(5),
  related: z.array(z.string()).default([]),
  evidence: z.array(z.string()).default([]), // 依据（教材条目必须含审定年份）+ 课标条目
  author: z.string(),
  reviewer: z.string(),
  status: z.enum(['draft', 'review', 'published']).default('draft'),
  updated: dateString,
  reviewedAt: dateString.optional(), // 最近一次内容复核日期（可选；导出到契约 reviewedAt）
};

/** story 类型专用字段 */
const storyFields = {
  persons: z.array(z.string()).min(1),
  era: z.string(),
  claim_type: z.enum(['史实', '传说', '有争议']), // 页面总体定性；段落级标注用 <ClaimTag>
  timeline: z
    .array(
      z.object({
        year: z.number(),
        event: z.string(),
        claim: z.enum(['史实', '传说', '有争议']).optional(), // 逐条定性
      }),
    )
    .default([]),
  sources: z.array(z.string()).min(1), // ★ 史料出处，必填（尽量含版本/页码）
};

// 泛型保留各集合 extra 字段（textbook / story / timeline 等）的输出类型
function schema<T extends z.ZodRawShape>(extra: T) {
  return z.object({ ...baseFields, ...extra });
}

/** def/theorem/formula 可选引用一个 story 作为内嵌「背后的故事」模块 */
const withStoryRef = { story: z.string().optional() };

export const collections = {
  def: defineCollection({
    loader: glob({ base: './src/content/def', pattern: '**/*.mdx' }),
    schema: schema(withStoryRef),
  }),
  theorem: defineCollection({
    loader: glob({ base: './src/content/theorem', pattern: '**/*.mdx' }),
    schema: schema(withStoryRef),
  }),
  formula: defineCollection({
    loader: glob({ base: './src/content/formula', pattern: '**/*.mdx' }),
    schema: schema(withStoryRef),
  }),
  textbook: defineCollection({
    loader: glob({ base: './src/content/textbook', pattern: '**/*.mdx' }),
    schema: schema({
      textbook: z
        .array(z.object({ version: z.string(), unit: z.string() }))
        .min(1),
      curriculum: z.array(z.string()).min(1), // ★ textbook 页课标条目必填
    }),
  }),
  story: defineCollection({
    loader: glob({ base: './src/content/story', pattern: '**/*.mdx' }),
    schema: schema(storyFields),
  }),

  /** 使用指南：按角色（学生/家长/教师/开发者）撰写的本站使用攻略 */
  guide: defineCollection({
    loader: glob({ base: './src/content/guide', pattern: '**/*.mdx' }),
    schema: schema({
      audience: z.string().min(1), // 目标角色，如 学生 / 家长 / 教师 / 开发者
    }),
  }),

  /** 经典例题母题：多解法串讲，构建知识网络 */
  problem: defineCollection({
    loader: glob({ base: './src/content/problem', pattern: '**/*.mdx' }),
    schema: schema({
      source: z.string().min(1), // 题源（如 2026 清华强基）
      problem: z.string().min(1), // 题干（LaTeX 用 $...$）
      mapLabel: z.string().optional(), // 知识地图中心节点的短标签（默认用 problem）
      answer: z.string().min(1), // 结论（LaTeX 用 $...$）
      solutions: z
        .array(
          z.object({
            name: z.string().min(1), // 解法名
            stage: z.enum(['小学', '初中', '高中', '大学']),
            tools: z.array(z.string()).min(1), // 核心工具/知识点
            idea: z.array(z.string()).min(1), // 体现的数学思想名（可反链 idea 页）
            body: z.string().min(1), // 推导过程（MDX 源码）
            insight: z.string().min(1), // 一句点睛
          }),
        )
        .min(2),
      model: z.array(z.string()).default([]), // 数学模型名（反链 model 页）
      applications: z.array(z.string()).default([]), // 生活应用页 slug
      variants: z
        .array(z.object({ stem: z.string(), hint: z.string().optional() }))
        .default([]),
    }),
  }),

  /** 数学思想方法 */
  idea: defineCollection({
    loader: glob({ base: './src/content/idea', pattern: '**/*.mdx' }),
    schema: schema({
      essence: z.string().min(1), // 本质一句话
      manifestation: z.array(z.string()).min(1), // 常见表现形式
      problems: z.array(z.string()).default([]), // 反链母题 slug
    }),
  }),

  /** 数学模型 */
  model: defineCollection({
    loader: glob({ base: './src/content/model', pattern: '**/*.mdx' }),
    schema: schema({
      structure: z.string().min(1), // 结构描述
      standard_form: z.string().min(1), // 标准形（LaTeX 用 $...$）
      solve_strategy: z.array(z.string()).min(1), // 求解策略
      problems: z.array(z.string()).default([]), // 反链母题 slug
    }),
  }),

  /** 生活中的数学应用 */
  application: defineCollection({
    loader: glob({ base: './src/content/application', pattern: '**/*.mdx' }),
    schema: schema({
      scenario: z.string().min(1), // 生活场景
      math_connection: z.string().min(1), // 数学关联
      problems: z.array(z.string()).default([]), // 反链母题 slug
    }),
  }),
};
