import { describe, expect, it } from 'vitest';
import {
  CUSTOM_TEXT_LIMIT,
  createCustomCard,
  customToCard,
  escapeReviewText,
} from '../custom';

const NOW = 1_730_000_000_000;

describe('escapeReviewText', () => {
  it('转义 HTML 五个危险字符', () => {
    expect(escapeReviewText('<a href="x">&\'</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;',
    );
  });

  it('先转义再换行：换行变 <br>，但插入的标签不会被二次转义', () => {
    expect(escapeReviewText('第一行\n第二行')).toBe('第一行<br>第二行');
    expect(escapeReviewText('a\r\nb\rc')).toBe('a<br>b<br>c');
  });

  it('用户写的标签只会以字面形式出现', () => {
    const html = escapeReviewText('<img src=x onerror=alert(1)>');
    expect(html).not.toContain('<img');
    expect(html).toBe('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('数学符号 $...$ 原样保留（M1 自录卡不渲染公式）', () => {
    expect(escapeReviewText('由 $-2x>6$ 得 $x<-3$')).toBe('由 $-2x&gt;6$ 得 $x&lt;-3$');
  });
});

describe('createCustomCard', () => {
  it('题面与答案去首尾空白', () => {
    const rec = createCustomCard({ front: '  什么是有理数  ', back: ' 整数与分数  ', grade: 7, now: NOW });
    expect(rec.front).toBe('什么是有理数');
    expect(rec.back).toBe('整数与分数');
    expect(rec.grade).toBe(7);
    expect(rec.createdAt).toBe(NOW);
  });

  it('空题面/空答案一律拒绝', () => {
    expect(() => createCustomCard({ front: '   ', back: 'b', grade: 7, now: NOW })).toThrow('题面不能为空');
    expect(() => createCustomCard({ front: 'a', back: '', grade: 7, now: NOW })).toThrow('答案不能为空');
  });

  it('超长直接报错而不是截断（截断会静默吃掉学生写的内容）', () => {
    const long = '一'.repeat(CUSTOM_TEXT_LIMIT + 1);
    expect(() => createCustomCard({ front: long, back: 'b', grade: 7, now: NOW })).toThrow(
      `题面最长 ${CUSTOM_TEXT_LIMIT} 字`,
    );
    expect(() => createCustomCard({ front: 'a', back: long, grade: 7, now: NOW })).toThrow(
      `答案最长 ${CUSTOM_TEXT_LIMIT} 字`,
    );
  });

  it('同一毫秒内连点两次不会撞 id', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 200; i++) {
      ids.add(createCustomCard({ front: 'a', back: 'b', grade: 7, now: NOW }).id);
    }
    expect(ids.size).toBe(200);
  });
});

describe('customToCard', () => {
  const rec = createCustomCard({ front: '什么是<b>有理数</b>', back: '整数和分数', grade: 8, now: NOW });
  const card = customToCard(rec, 3);

  it('id/cardKey/slug 三者一致，且 slug 不可能撞上 pack 的条目 slug', () => {
    expect(card.id).toBe(rec.id);
    expect(card.cardKey).toBe(rec.id);
    expect(card.slug).toBe(rec.id);
    expect(card.id.startsWith('custom-')).toBe(true);
  });

  it('type 为 custom，章序为负数（排在整本教材之前）', () => {
    expect(card.type).toBe('custom');
    expect(card.sortKey).toEqual([8, -2, 3]);
  });

  it('frontHtml 是转义后的文本，背面同样处理', () => {
    expect(card.frontHtml).toBe('什么是&lt;b&gt;有理数&lt;/b&gt;');
    expect(card.backHtml).toBe('整数和分数');
  });
});
