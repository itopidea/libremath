// 初中四版本（人教/北师大/苏科/浙教）跨版本对应章映射表
// 组内 = 同一知识点；写回时每个成员的 counterparts = 组内其他版本的章（同版本成员互相排除）
// 判定依据：章名语义 + concepts 交集 + curriculum 领域（数据见 /tmp/lm-concepts.txt）
export const EDITION_OF = (slug) => slug.split('-')[0];

export const GROUPS = [
  // ===== 数与代数 · 数与式 =====
  // 人教/浙教把「有理数」拆成意义与运算两章，北师大/苏科合成一章 → 拆两组，避免意义章链到运算章
  ['renjiao-qishang-you-li-shu', 'beishida-qishang-you-li-shu-ji-qi-yun-suan',
   'suke-qishang-you-li-shu', 'zhejiao-qishang-you-li-shu'],

  ['renjiao-qishang-you-li-shu-de-yun-suan', 'beishida-qishang-you-li-shu-ji-qi-yun-suan',
   'suke-qishang-you-li-shu', 'zhejiao-qishang-you-li-shu-de-yun-suan'],

  ['renjiao-qishang-dai-shu-shi', 'renjiao-qishang-zheng-shi-de-jia-jian',
   'beishida-qishang-zheng-shi-ji-qi-jia-jian', 'suke-qishang-dai-shu-shi',
   'zhejiao-qishang-dai-shu-shi'],

  ['renjiao-bashang-zhengshi-chengfa', 'beishida-qixia-zheng-shi-de-cheng-chu',
   'suke-qixia-mi-de-yun-suan', 'suke-qixia-zheng-shi-cheng-fa',
   'zhejiao-qixia-zheng-shi-de-cheng-chu'],

  ['renjiao-bashang-yin-shi-fen-jie', 'beishida-baxia-yin-shi-fen-jie',
   'suke-baxia-yin-shi-fen-jie', 'zhejiao-qixia-yin-shi-fen-jie'],

  ['renjiao-bashang-fen-shi', 'beishida-baxia-fen-shi-yu-fen-shi-fang-cheng',
   'suke-baxia-fen-shi', 'zhejiao-qixia-fen-shi'],

  ['renjiao-baxia-er-ci-gen-shi', 'suke-baxia-er-ci-gen-shi',
   'zhejiao-baxia-er-ci-gen-shi', 'beishida-bashang-shi-shu'],

  ['renjiao-qixia-shishu', 'beishida-bashang-shi-shu',
   'suke-bashang-shi-shu-chu-bu-ren-shi', 'zhejiao-qishang-shi-shu'],

  // ===== 数与代数 · 方程与不等式 =====
  ['renjiao-qishang-yi-yuan-yi-ci-fang-cheng', 'beishida-qishang-yi-yuan-yi-ci-fang-cheng',
   'suke-qishang-yi-yuan-yi-ci-fang-cheng', 'zhejiao-qishang-yi-yuan-yi-ci-fang-cheng'],

  ['renjiao-qixia-er-yuan-yi-ci-fang-cheng-zu', 'beishida-bashang-er-yuan-yi-ci-fang-cheng-zu',
   'suke-qixia-er-yuan-yi-ci-fang-cheng-zu', 'zhejiao-qixia-er-yuan-yi-ci-fang-cheng-zu'],

  ['renjiao-qixia-bu-deng-shi-yu-bu-deng-shi-zu', 'beishida-baxia-bu-deng-shi-yu-bu-deng-shi-zu',
   'suke-qixia-yi-yuan-yi-ci-bu-deng-shi', 'zhejiao-bashang-yi-yuan-yi-ci-bu-deng-shi'],

  ['renjiao-jiushang-yi-yuan-er-ci-fang-cheng', 'beishida-jiushang-yi-yuan-er-ci-fang-cheng',
   'suke-jiushang-yi-yuan-er-ci-fang-cheng', 'zhejiao-baxia-yi-yuan-er-ci-fang-cheng'],

  // ===== 数与代数 · 函数 =====
  ['renjiao-baxia-han-shu', 'beishida-qixia-bian-liang-zhi-jian-de-guan-xi'],

  ['renjiao-baxia-yi-ci-han-shu', 'beishida-bashang-yi-ci-han-shu',
   'suke-bashang-yi-ci-han-shu', 'zhejiao-bashang-yi-ci-han-shu'],

  ['renjiao-jiushang-fan-bi-li-han-shu', 'beishida-jiushang-fan-bi-li-han-shu',
   'suke-jiushang-fan-bi-li-han-shu', 'zhejiao-baxia-fan-bi-li-han-shu'],

  ['renjiao-jiushang-er-ci-han-shu', 'beishida-jiuxia-er-ci-han-shu',
   'suke-jiuxia-er-ci-han-shu', 'zhejiao-jiushang-er-ci-han-shu'],

  // ===== 图形与几何 · 图形的性质 =====
  // 图形的认识：北师大/苏科分「立体观察」与「平面图形」两章，人教/浙教各一章覆盖两块 → 拆两组
  ['renjiao-qishang-ji-he-tu-xing-chu-bu', 'beishida-qishang-feng-fu-de-tu-xing-shi-jie',
   'suke-qishang-zou-jin-ji-he-shi-jie', 'zhejiao-qishang-tu-xing-de-chu-bu-zhi-shi'],

  ['renjiao-qishang-ji-he-tu-xing-chu-bu', 'beishida-qishang-ji-ben-ping-mian-tu-xing',
   'suke-qishang-ping-mian-tu-xing-chu-bu-ren-shi', 'zhejiao-qishang-tu-xing-de-chu-bu-zhi-shi'],

  ['renjiao-qixia-xiang-jiao-xian-yu-ping-xing-xian', 'beishida-qixia-xiang-jiao-xian-yu-ping-xing-xian',
   'zhejiao-qixia-xiang-jiao-xian-yu-ping-xing-xian'],

  ['renjiao-bashang-san-jiao-xing', 'beishida-qixia-san-jiao-xing',
   'suke-bashang-san-jiao-xing', 'zhejiao-bashang-san-jiao-xing-de-chu-bu-zhi-shi'],

  ['renjiao-bashang-quan-deng-san-jiao-xing', 'beishida-qixia-san-jiao-xing',
   'suke-bashang-san-jiao-xing', 'zhejiao-bashang-san-jiao-xing-de-chu-bu-zhi-shi'],

  ['beishida-bashang-ming-ti-yu-zheng-ming', 'beishida-baxia-san-jiao-xing-de-zheng-ming',
   'suke-qixia-ding-yi-ming-ti-zheng-ming'],

  ['renjiao-bashang-zhou-dui-chen', 'beishida-qixia-tu-xing-de-zhou-dui-chen',
   'zhejiao-bashang-te-shu-san-jiao-xing', 'suke-qixia-tu-xing-de-bian-huan'],

  ['renjiao-baxia-gou-gu-ding-li', 'beishida-bashang-gou-gu-ding-li',
   'suke-bashang-gou-gu-ding-li', 'zhejiao-bashang-te-shu-san-jiao-xing'],

  // 四边形：人教/苏科一章通吃，北师大/浙教分「平行四边形」与「特殊平行四边形」两章 → 拆两组
  ['renjiao-baxia-si-bian-xing', 'beishida-baxia-ping-xing-si-bian-xing',
   'suke-baxia-si-bian-xing', 'zhejiao-baxia-ping-xing-si-bian-xing'],

  ['renjiao-baxia-si-bian-xing', 'beishida-jiushang-te-shu-ping-xing-si-bian-xing',
   'suke-baxia-si-bian-xing', 'zhejiao-baxia-te-shu-ping-xing-si-bian-xing'],

  ['renjiao-jiushang-yuan', 'beishida-jiuxia-yuan', 'suke-jiushang-yuan',
   'zhejiao-jiushang-yuan-de-ji-ben-xing-zhi'],

  ['renjiao-jiushang-zhi-xian-yu-yuan', 'zhejiao-jiuxia-zhi-xian-yu-yuan-de-wei-zhi-guan-xi'],

  // ===== 图形与几何 · 图形与坐标 / 图形的变化 =====
  ['renjiao-qixia-ping-mian-zhi-jiao-zuo-biao-xi', 'beishida-bashang-wei-zhi-yu-zuo-biao',
   'suke-bashang-ping-mian-zhi-jiao-zuo-biao-xi', 'zhejiao-bashang-tu-xing-yu-zuo-biao'],

  ['renjiao-jiushang-xuan-zhuan', 'beishida-baxia-tu-xing-de-ping-yi-yu-xuan-zhuan',
   'suke-qixia-tu-xing-de-bian-huan'],

  ['renjiao-jiuxia-xiang-si', 'beishida-jiushang-tu-xing-de-xiang-si',
   'suke-jiuxia-tu-xing-de-xiang-si', 'zhejiao-jiushang-xiang-si-san-jiao-xing'],

  ['renjiao-jiuxia-rui-jiao-san-jiao-han-shu', 'beishida-jiuxia-zhi-jiao-san-jiao-xing-de-bian-jiao-guan-xi',
   'suke-jiuxia-rui-jiao-san-jiao-han-shu', 'zhejiao-jiuxia-jie-zhi-jiao-san-jiao-xing'],

  ['renjiao-jiuxia-tou-ying-yu-shi-tu', 'beishida-jiushang-tou-ying-yu-shi-tu',
   'suke-jiuxia-tou-ying-yu-shi-tu', 'zhejiao-jiuxia-tou-ying-yu-san-shi-tu'],

  // ===== 统计与概率 =====
  ['renjiao-qixia-shu-ju-de-shou-ji-zheng-li-yu-miao-shu', 'beishida-qishang-shu-ju-de-shou-ji-yu-zheng-li',
   'suke-baxia-shu-ju-de-shou-ji-zheng-li-miao-shu', 'zhejiao-qixia-shu-ju-yu-tong-ji-tu-biao'],

  ['renjiao-baxia-shu-ju-de-fen-xi', 'beishida-bashang-shu-ju-de-fen-xi',
   'suke-jiushang-shu-ju-de-ji-zhong-qu-shi-he-li-san-cheng-du', 'zhejiao-baxia-shu-ju-fen-xi-chu-bu'],

  ['beishida-qixia-gai-lv-chu-bu', 'suke-baxia-ren-shi-gai-lv'],

  ['renjiao-jiuxia-sui-ji-shi-jian-de-gai-lv', 'beishida-jiushang-gai-lv-de-jin-yi-bu-ren-shi',
   'suke-jiushang-deng-ke-neng-tiao-jian-xia-de-gai-lv', 'zhejiao-jiushang-sui-ji-shi-jian-de-gai-lv'],
];

// 有意留空（无跨版本同知识点章，不硬凑）
export const UNPAIRED = [
  'suke-qishang-shu-xue-yu-wo-men-tong-xing', // 苏科版七下「数学与我们同行」：综合与实践·项目学习，其他版本无对应章
];
