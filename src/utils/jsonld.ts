/**
 * Schema.org JSON-LD 生成（Dev Spec v3 §5.4）。
 * 纯函数；输出内容必须与页面可见文本一致（FAQ 答案直接取 frontmatter）。
 */
import type { CollectionType } from './collections';

const CONTEXT = 'https://schema.org';

export interface JsonLdData {
  title: string;
  summary: string;
  author: string;
  reviewer: string;
  updated: string;
  grade?: number;
  faq: { q: string; a: string }[];
  persons?: string[];
}

export interface JsonLdInput {
  type: CollectionType;
  data: JsonLdData;
  /** 站点绝对地址，如 https://libremath.cn/def/xxx */
  url: string;
  crumbLabel: string;
  crumbUrl: string;
}

function article({ type, data, url }: JsonLdInput) {
  const base = {
    '@context': CONTEXT,
    '@type': 'Article',
    headline: data.title,
    description: data.summary,
    inLanguage: 'zh-CN',
    author: { '@type': 'Person', name: data.author },
    reviewedBy: { '@type': 'Person', name: data.reviewer },
    datePublished: data.updated,
    dateModified: data.updated,
    url,
    mainEntityOfPage: url,
  };
  if (type === 'story' && data.persons?.length) {
    return {
      ...base,
      about: data.persons.map((name) => ({ '@type': 'Person', name })),
    };
  }
  return base;
}

function breadcrumb({ data, url, crumbLabel, crumbUrl }: JsonLdInput) {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '首页', item: new URL('/', url).href },
      { '@type': 'ListItem', position: 2, name: crumbLabel, item: crumbUrl },
      { '@type': 'ListItem', position: 3, name: data.title, item: url },
    ],
  };
}

function faqPage({ data }: JsonLdInput) {
  return {
    '@context': CONTEXT,
    '@type': 'FAQPage',
    mainEntity: data.faq.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

function learningResource({ data, url }: JsonLdInput, kind: 'Theorem' | 'Formula') {
  return {
    '@context': CONTEXT,
    '@type': 'LearningResource',
    name: data.title,
    description: data.summary,
    url,
    learningResourceType: kind,
    ...(data.grade ? { educationalLevel: `grade-${data.grade}` } : {}),
  };
}

function course({ data, url }: JsonLdInput) {
  return {
    '@context': CONTEXT,
    '@type': 'Course',
    name: data.title,
    description: data.summary,
    url,
    courseCode: 'MATH',
    ...(data.grade ? { educationalLevel: `grade-${data.grade}` } : {}),
  };
}

/** 按页面类型组装全部应输出的 JSON-LD 图 */
export function buildJsonLd(input: JsonLdInput): object[] {
  const graphs: object[] = [article(input), breadcrumb(input)];
  if (input.data.faq.length > 0) graphs.push(faqPage(input));
  if (input.type === 'theorem') graphs.push(learningResource(input, 'Theorem'));
  if (input.type === 'formula') graphs.push(learningResource(input, 'Formula'));
  if (input.type === 'textbook') graphs.push(course(input));
  return graphs;
}
