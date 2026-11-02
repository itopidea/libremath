// 小学两版本（人教版 / 北师大版，均 2024 审定）跨版本对应章映射表
// 与初中表同口径：组内 = 同一知识点；同版本成员互不登记；写回由 scripts/apply-counterparts.mjs 完成。
//
// 硬约束：北师大小学在总账里只有 9 册（1 上 1 下 2 上 2 下 3 上 3 下 4 上 5 上 6 上），
// 缺 4 下 / 5 下 / 6 下。人教这三册的单元（四则运算、小数除法、分数的意义和性质、
// 长方体和正方体、比例、负数、百分数（二）、圆柱与圆锥、观察物体（三）等）在总账内
// 没有对应对象，一律留空，等北师大下册建册后再补，不跨学期硬凑。
//
// 章名与概念对照见 /tmp/lm-primary.txt（由 textbook-map.yaml 导出）。
//
// 登记口径：只登记「主知识点一致」的对应章。仅局部重合的不登记，例如
// 人教 4 上《平行四边形和梯形》里的「平行与垂直」在北师大 4 上《线与角》教，
// 但两章主体不同，登记后会误导换版本的学生按整章复习。
//
// 按 concepts.yaml 别名归一后仍有 10 对概念交集为 0，已逐条复核，成因是两版本
// 的概念登记口径不同，不是挂错，保留：
//   1. 册末复习 3 对（人教「复习与关联」↔北师大「总复习」）——复习章的 concepts 是
//      本册抽样，两册抽样必然不同，位置才是对应关系；
//   2. 人教《数据的收集与整理》↔北师大《调查与记录》《数据的整理与表示》——人教只登
//      了伞概念「数据的收集与整理」，北师大登的是「数据的简单整理」「统计表」；
//   3. 人教《线和角》↔北师大《线与角》《认识图形》——人教拆成「线段」「射线」「直线」
//      三个概念页，北师大用合并页「线段、直线、射线」；「角的认识」与「角的初步认识」
//      同理；
//   4. 人教《加法模型和乘法模型》↔北师大《乘除法的应用（二）》《运用数量关系解决问题》
//      ——人教的 6 个概念全部是「常见的数量关系」的别名，北师大用「单价、数量、总价」
//      「总量与分量」「速度、时间、路程」三个独立页；
//   5. 人教《除数是一位数的除法》↔北师大《整数除法（一）》——人教该章未登记与章名同名
//      的概念「除数是一位数的除法」；《图形的面积》↔《动手做》同理（「长方形面积」与
//      「长方形与正方形的面积公式」是两个页面）。
//      上述 2—5 暴露的是 concepts.yaml 的近义重复页与人教章概念登记过薄，已作为
//      独立缺口写进 docs/content-gap-audit-20261102.md，不在本次 counterparts 任务里改。

export const GROUPS = [
  /* ================= 一年级 ================= */
  // 5 以内数的认识与加减法（北师大「生活中的数」覆盖 1~10 认数，与人教两章都有交集，故两组都登记）
  ['renjiao-yishang-wu-yi-nei-shu-de-ren-shi-he-jia-jian-fa',
   'beishida-yishang-sheng-huo-zhong-de-shu',
   'beishida-yishang-wu-yi-nei-shu-jia-yu-jian'],
  // 6~10 各数的认识与 10 以内加减法
  ['renjiao-yishang-liu-zhi-shi-de-ren-shi-he-jia-jian-fa',
   'beishida-yishang-sheng-huo-zhong-de-shu',
   'beishida-yishang-shi-yi-nei-shu-jia-yu-jian'],
  // 入学准备活动（数一数、比多少）
  ['renjiao-yishang-shu-xue-you-xi', 'beishida-yishang-sheng-huo-zhong-de-shu'],
  // 11~20 各数的认识与 20 以内进位加法
  ['renjiao-yishang-shi-yi-zhi-er-shi-de-ren-shi',
   'renjiao-yishang-er-shi-yi-nei-de-jin-wei-jia-fa',
   'beishida-yixia-er-shi-yi-nei-shu-yu-jia-fa'],
  // 20 以内退位减法
  ['renjiao-yixia-er-shi-yi-nei-de-tui-wei-jian-fa',
   'beishida-yixia-er-shi-yi-nei-shu-yu-jian-fa'],
  // 100 以内数的认识
  ['renjiao-yixia-yi-bai-yi-nei-shu-de-ren-shi',
   'beishida-yixia-yi-bai-yi-nei-shu-de-ren-shi'],
  // 100 以内口算加减法
  ['renjiao-yixia-yi-bai-yi-nei-de-kou-suan-jia-jian-fa',
   'beishida-yixia-yi-bai-yi-nei-shu-jia-yu-jian-yi'],
  // 100 以内笔算加减法（北师大拆 2 上 / 2 下两章）
  ['renjiao-yixia-yi-bai-yi-nei-de-bi-suan-jia-jian-fa',
   'beishida-ershang-yi-bai-yi-nei-shu-jia-yu-jian-er',
   'beishida-erxia-yi-bai-yi-nei-shu-jia-yu-jian-san'],
  // 立体图形的认识（北师大分三册反复出现）
  ['renjiao-yishang-ren-shi-li-ti-tu-xing',
   'beishida-yishang-you-qu-de-li-ti-tu-xing',
   'beishida-yixia-tu-xing-da-bian-shen-yi',
   'beishida-erxia-tu-xing-da-bian-shen-er'],
  // 平面图形的认识与拼组
  ['renjiao-yixia-ren-shi-ping-mian-tu-xing',
   'beishida-yixia-tu-xing-da-bian-shen-yi',
   'beishida-yixia-you-qu-de-ping-mian-tu-xing-yi',
   'beishida-erxia-you-qu-de-ping-mian-tu-xing-er'],
  // 分类与整理
  ['renjiao-ershang-fen-lei-yu-zheng-li',
   'beishida-yishang-zheng-li-yu-fen-lei',
   'beishida-erxia-fen-lei'],

  /* ================= 二年级 ================= */
  // 乘法的初步认识与 2~6 的口诀（人教一章 = 北师大两章）
  ['renjiao-ershang-biao-nei-cheng-fa-yi',
   'beishida-ershang-shu-yi-shu-yu-cheng-fa',
   'beishida-ershang-cheng-fa-kou-jue-yi'],
  // 平均分的初步认识与表内除法
  ['renjiao-ershang-biao-nei-chu-fa-yi', 'beishida-ershang-fen-yi-fen-yu-chu-fa'],
  // 7~9 的乘法口诀与用口诀求商
  ['renjiao-ershang-biao-nei-cheng-chu-fa-er',
   'beishida-ershang-cheng-fa-kou-jue-er',
   'beishida-ershang-cheng-chu-fa-de-ying-yong-yi'],
  // 倍的认识（数量间的乘除关系）
  ['renjiao-erxia-shu-liang-jian-de-cheng-chu-guan-xi',
   'beishida-ershang-cheng-chu-fa-de-ying-yong-yi'],
  // 厘米、米与长度测量
  ['renjiao-ershang-li-mi-he-mi', 'beishida-ershang-ce-liang-yi'],
  // 有余数的除法
  ['renjiao-erxia-you-yu-shu-de-chu-fa', 'beishida-erxia-chu-fa-de-ying-yong'],
  // 万以内数的认识
  ['renjiao-erxia-wan-yi-nei-shu-de-ren-shi', 'beishida-erxia-sheng-huo-zhong-de-da-shu'],
  // 万以内的加法和减法（北师大拆 2 下 / 3 上两章）
  ['renjiao-erxia-wan-yi-nei-de-jia-fa-he-jian-fa',
   'beishida-erxia-da-shu-jia-yu-jian-yi',
   'beishida-sanshang-da-shu-jia-yu-jian-er'],

  /* ================= 三年级 ================= */
  // 混合运算
  ['renjiao-sanshang-hun-he-yun-suan', 'beishida-sanshang-hun-he-yun-suan'],
  // 毫米、分米、千米与吨
  ['renjiao-sanshang-hao-mi-fen-mi-he-qian-mi', 'beishida-sanshang-ce-liang-er',
   'renjiao-sanshang-cao-chong-cheng-xiang-de-gu-shi'],
  // 多位数乘两位数（人教 4 上一章整合，北师大拆 3 下「整数乘法（一）」+ 4 上「整数乘法（二）」）
  ['renjiao-sishang-san-wei-shu-cheng-liang-wei-shu',
   'beishida-sanxia-zheng-shu-cheng-fa-yi',
   'beishida-sishang-zheng-shu-cheng-fa-er'],
  // 除数是一位数的除法
  ['renjiao-sanxia-chu-shu-shi-yi-wei-shu-de-chu-fa', 'beishida-sanxia-zheng-shu-chu-fa-yi'],
  // 长方形、正方形与周长
  ['renjiao-sanxia-chang-fang-xing-he-zheng-fang-xing', 'beishida-sanxia-zhou-chang',
   'beishida-sanshang-ren-shi-tu-xing'],
  // 面积与面积单位
  ['renjiao-sanxia-tu-xing-de-mian-ji', 'beishida-sanxia-dong-shou-zuo'],
  // 小数的初步认识
  ['renjiao-sanxia-xiao-shu-de-chu-bu-ren-shi', 'beishida-sanshang-ren-shi-xiao-shu'],
  // 轴对称与平移
  ['renjiao-sixia-tu-xing-de-yun-dong-er', 'renjiao-sanxia-sheng-huo-zhong-de-yun-dong-xian-xiang',
   'beishida-ershang-tu-xing-de-yun-dong-yi', 'beishida-sanxia-tu-xing-de-yun-dong-er'],
  // 旋转
  ['renjiao-wuxia-tu-xing-de-yun-dong-san', 'renjiao-sanxia-sheng-huo-zhong-de-yun-dong-xian-xiang',
   'beishida-sanxia-tu-xing-de-yun-dong-er'],
  // 线段、直线、射线与角（人教拆 3 上「线和角」+ 4 上「角的度量」，北师大 4 上「线与角」统合）
  ['renjiao-sanshang-xian-he-jiao', 'renjiao-sishang-jiao-de-du-liang',
   'beishida-sishang-xian-yu-jiao', 'beishida-sanshang-ren-shi-tu-xing'],
  // 观察物体（从不同方向看）
  ['renjiao-sanshang-guan-cha-wu-ti', 'renjiao-sixia-guan-cha-wu-ti-er',
   'beishida-sanshang-wo-men-sheng-huo-de-kong-jian-yi',
   'beishida-sishang-wo-men-sheng-huo-de-kong-jian-er'],
  // 根据视图摆几何体与三视图还原
  ['renjiao-wuxia-guan-cha-wu-ti-san',
   'beishida-sanshang-wo-men-sheng-huo-de-kong-jian-yi',
   'beishida-sishang-wo-men-sheng-huo-de-kong-jian-er',
   'beishida-liushang-guan-cha-wu-ti-er'],
  // 数据的收集与整理、调查与记录
  ['renjiao-sanxia-shu-ju-de-shou-ji-yu-zheng-li', 'beishida-sanshang-diao-cha-yu-ji-lu',
   'beishida-sanxia-shu-ju-de-zheng-li-yu-biao-shi'],

  /* ================= 四年级 ================= */
  // 亿以内数的认识
  ['renjiao-sishang-da-shu-de-ren-shi', 'beishida-sishang-ren-shi-geng-da-de-shu'],
  // 常见的数量关系（加法模型/乘法模型 ↔ 单价数量总价、速度时间路程）
  ['renjiao-sishang-jia-fa-mo-xing-he-cheng-fa-mo-xing',
   'beishida-sishang-yun-yong-shu-liang-guan-xi-jie-jue-wen-ti',
   'beishida-sanshang-cheng-chu-fa-de-ying-yong-er'],
  // 运算定律与运算律
  ['renjiao-sixia-yun-suan-ding-lv', 'beishida-sishang-yun-suan-lv'],
  // 小数的意义和性质与小数加减法（人教 4 下两章 = 北师大 5 上一章）
  ['renjiao-sixia-xiao-shu-de-yi-yi-he-xing-zhi',
   'renjiao-sixia-xiao-shu-de-jia-fa-he-jian-fa',
   'beishida-wushang-xiao-shu-de-zai-ren-shi-he-jia-jian-fa'],
  // 三角形的特性、分类与内角和
  ['renjiao-sixia-san-jiao-xing', 'beishida-wushang-san-jiao-xing-de-zai-ren-shi'],
  // 条形统计图与平均数
  ['renjiao-sishang-tiao-xing-tong-ji-tu', 'beishida-sishang-shu-ju-de-biao-shi-he-fen-xi-yi',
   'renjiao-sixia-ping-jun-shu-yu-tiao-xing-tong-ji-tu'],

  /* ================= 五年级 ================= */
  // 小数乘法
  ['renjiao-wushang-xiao-shu-cheng-fa', 'beishida-wushang-xiao-shu-cheng-fa'],
  // 用字母表示数与简易方程
  ['renjiao-wushang-jian-yi-fang-cheng', 'beishida-wushang-yong-zi-mu-biao-shi-yi',
   'beishida-liushang-yong-zi-mu-biao-shi-er'],
  // 多边形的面积
  ['renjiao-wushang-duo-bian-xing-de-mian-ji', 'beishida-wushang-duo-bian-xing-de-mian-ji'],
  // 用数对表示位置
  ['renjiao-wushang-wei-zhi', 'beishida-wushang-tu-xing-de-wei-zhi-yu-yun-dong-yi',
   'beishida-liushang-que-ding-wei-zhi'],
  // 因数与倍数
  ['renjiao-wuxia-yin-shu-yu-bei-shu', 'beishida-wushang-bei-shu-yu-yin-shu'],
  // 可能性
  ['renjiao-wushang-ke-neng-xing', 'beishida-wushang-ke-neng-xing'],
  // 折线统计图
  ['renjiao-wuxia-zhe-xian-tong-ji-tu', 'beishida-liushang-shu-ju-de-biao-shi-he-fen-xi-san'],

  /* ================= 六年级 ================= */
  // 分数乘法与分数应用
  ['renjiao-liushang-fen-shu-cheng-fa', 'beishida-liushang-fen-shu-de-ying-yong'],
  // 分数除法
  ['renjiao-liushang-fen-shu-chu-fa', 'beishida-liushang-fen-shu-chu-fa',
   'beishida-liushang-fen-shu-de-ying-yong'],
  // 圆
  ['renjiao-liushang-yuan', 'beishida-liushang-yuan'],
  // 比
  ['renjiao-liushang-bi', 'beishida-liushang-bi-de-ren-shi'],
  // 百分数
  ['renjiao-liushang-bai-fen-shu-yi', 'beishida-liushang-bai-fen-shu-de-ren-shi-yu-ying-yong-yi'],
  // 用方向和距离确定位置、描述路线图
  ['renjiao-liushang-wei-zhi-yu-fang-xiang-er', 'beishida-liushang-que-ding-wei-zhi'],

  /* ========== 册内复习章：仅在同册次两版本都建时才配（不跨学期硬凑） ========== */
  ['renjiao-yishang-fu-xi-yu-guan-lian', 'beishida-yishang-zong-fu-xi'],
  ['renjiao-yixia-fu-xi-yu-guan-lian', 'beishida-yixia-zong-fu-xi'],
  ['renjiao-ershang-fu-xi-yu-guan-lian', 'beishida-ershang-zong-fu-xi'],
  ['renjiao-erxia-fu-xi-yu-guan-lian', 'beishida-erxia-zong-fu-xi'],
  ['renjiao-sanshang-fu-xi-yu-guan-lian', 'beishida-sanshang-zong-fu-xi'],
  ['renjiao-sanxia-fu-xi-yu-guan-lian', 'beishida-sanxia-zong-fu-xi'],
  ['renjiao-sishang-fu-xi-yu-guan-lian', 'beishida-sishang-zong-fu-xi'],
  ['renjiao-liushang-fu-xi-yu-guan-lian', 'beishida-liushang-zong-fu-xi'],
];
