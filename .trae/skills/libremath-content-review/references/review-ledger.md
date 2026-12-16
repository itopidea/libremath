# 全站内容审查台账

> 状态标记：☐ 未开始 ｜ ◐ 进行中 ｜ ☑ 完成·无问题 ｜ ✓ 完成·已修复 ｜ ⚠ 完成·留疑点
> 批次规则：按目录顺序 def → theorem → model → formula → story → idea → application → problem → guide → textbook；每目录按 `ls src/content/<目录>/*.mdx` **字母序**每 15 个文件为一批（最后一批可为余数）。
> 每批完成后：更新状态 + 追加结论摘要（修复处数/疑点数）；逐文件明细填入对应批次小节；拿不准未改动的问题登记「全站疑点汇总」。
> 中断续跑：从第一个非 ☑/✓/⚠ 批次继续，不重复已审批次。

## def（229 文件 → B01~B16）

| 批次 | 文件范围（字母序） | 状态 | 结论摘要 |
| --- | --- | --- | --- |
| B01 | 第 1–15 个 | ✓ | 15 文件：✓10、☑5；修复 17 处（bai-fen-shu 两页绝对化断言/歧义、ban-jing 弦定义矛盾、bian-liang 常量例证、bi-he-bi-li evidence、bi-li-chi raw LaTeX、bu-deng-shi-zu 反例自相矛盾、bu-gui-ze 公式损坏+超纲、chang-fang-ti 单位）；疑点 1（bi-he-bi-li term 单值跨两册） |
| B02 | 第 16–30 个 | ✓ | 15 文件：☑12、✓3（chang-fang-xing 5 处、chu-fa-de-chu-bu-ren-shi 3 处、deng-cha-shu-lie 1 处，均数值/教材编排错误）；疑点 1（deng-bi-shu-lie evidence §1.3-1.4 编号） |
| B03 | 第 31–45 个 | ✓ | 15 文件：✓11、☑4；修复 25 处（deng-liang-dai-huan 5 处含传递性错误、er-ci-han-shu-yu-li-run 限价无解例、fang-cha 缺前提、er-nian-ji-yi-cuo 6 处含学段迁移、evidence 章次补全等） |
| B04 | 第 46–60 个 | ✓ | 15 文件：✓7、复查通过 3、☑5；修复 10 处（fen-shi FAQ 自相矛盾、fen-shu-chu-fa 讲窄、fen-shu-de-chu-bu 虚构四年级、fen-shu-jia-jian 盗用六上别名、fen-shu 反例不匹配等）；related 死链疑点经主控核实为误报 |
| B05 | 第 61–75 个 | ✓ | 15 文件：✓7、复查通过 4、☑4；修复 17 处（三视图自洽 11 处、hui-gui χ² 计算错误、han-shu-gai-nian {0} 对称性、gai-lv 反例矛盾、gong-yin-shu 界等） |
| B06 | 第 76–90 个 | ✓ | 15 文件：✓7、☑8；修复 10 处（ji-he 漏解 m=0、ji-shu-yuan-li 隔板法说反、jia-she-fa 超纲+$div$、jie-zhi-jiao evidence 章次、kong-jian-xiang-liang 自相矛盾、li-fang-gen 表矛盾、口诀等） |
| B07 | 第 91–105 个 | ✓ | 15 文件：✓8、☑7；修复 12 处（li-ti-ji-he 反例自否+三垂线、ping-jun-shu 方差表列错、ping-xing-si-bian-xing 2 处、ping-yi 旋转方向反、pin-lv「频率永远≠概率」事实错等） |
| B08 | 第 106–120 个 | ✓ | 15 文件：✓12、☑3；修复 29 处（qiu-yi-ge-shu raw LaTeX+绝对化、正切助记与表矛盾、三角页 term/章号 28→32、san-jiao-xing-de-te-xing 4 处、san-nian-ji 学段迁移 3 处等） |
| B09 | 第 121–135 个 | ✓ | 15 文件：✓10、复查通过 1（si-ze-yun-suan）、☑4；修复 14 处（san-yuan y=20/7、独立事件反例、高中 grade/term 错位 3 页、shu-xue-qi-wang 中间式损坏、si-bian-xing 外角和限定凸等） |
| B10 | 第 136–150 个 | ✓ | 15 文件：✓8、☑7；修复 18 处（ti-xing 腰长勾股+新版删梯形中位线、tou-ying 章号 29→33、tu-xing-fang-da 删九年级别名、xian-duan 跨学期标注等）；疑点 1（1m³ 站人经验值保留） |
| B11 | 第 151–165 个 | ✓ | 15 文件：✓13、☑2（xiang-jiao-xian、xiang-si-duo-bian-xing）；修复约 30 处（七上一元一次方程章次旧版记忆 2 页第三→第五章；小数除法用能除尽题当有余数例+残句；小数位数按总字长数；错果不可复现 4.69→4.29；错例 frontmatter/正文不一致；标杆插地反例方向反；悬空"典例数值版"补河宽 90m 例；evidence 单元号/term/审定补全） |
| B12 | 第 166–180 个 | ✓ | 15 文件：✓10、☑5；修复 21 处（xin-shang 漏等腰、yi-nian-ji 错果张冠李戴 3 处、yi-yuan-er-ci 章号 21→25 两页 6 处、YAML 双反斜杠、negative 正确命题冒充等）；疑点 1（北师大 evidence 无审定年份） |
| B13 | 第 181–195 个 | ✓ | 15 文件：✓10、☑5；修复 21 处（yi-yuan-yi-ci 章号 3→5、you-hua-ce-lve 称量最坏分支 4 处、yong-ji-suan-qi 失效点选错、yuan-de-fang-cheng 两版解全错重写等）；跨批修复 textbook 六上位置与方向页南偏西角度错误 |
| B14 | 第 196–210 个 | ✓ | 15 文件：✓9、☑6；修复 22 处（zeng-jia-le-bai-fen 5 处、zhe-kou Tab 吞反斜杠 4 处、yuan-zhu* 6 处、zhengshi-chengfa 幂律裸文本、concepts 挂未涉及高学段概念等）；疑点 1（yu-jiao-he-bu-jiao alias 邻补角） |
| B15 | 第 211–225 个 | ✓ | 15 文件：✓8、☑7；修复 13 处（zheng-tai-fen-bu σ²与区间矛盾、zhi-yi-zhi 倍数与表格空白 3 处、zhong-wei-shu 数据个数断言、zheng-shu-jia-fa 3 处等） |
| B16 | 新增 4 个（er-ci-gen-shi-de-yun-suan、fan-bi-li-han-shu-de-tu-xiang-yu-xing-zhi、mi-de-cheng-fang-yu-ji-de-cheng-fang、yong-pin-lv-gu-ji-gai-lv） | ✓ | 4 文件：✓1、☑3；修复 1 处（fan-bi-li 对比表「增减性」行单元格误答图象位置维度，改「同一支上一致，方向由 k 的符号定」）；疑点 1（er-ci-gen-shi faq 乘除并列条件 b 宽严不一）；evidence 章号（幂 16 章、二次根式 19 章、反比例 27 章、概率 34 章）逐字段对 textbook/ 全部相符 |

**def 目录 229 文件（含 B16 新增 4 页）完成（B01–B16），合计修复约 251 处，留疑点 6 个。**

> 注：B01 含 si-ze-yun-suan.mdx，该文件已于 2026-10-10 首审修复 5 处（见 lessons.md），批次内其余文件照常审。

## theorem（55 文件 → T01~T05）

| 批次 | 文件范围 | 状态 | 结论摘要 |
| --- | --- | --- | --- |
| T01 | 第 1–15 个 | ✓ | 15 文件：✓13、☑2；修复 24 处（chui-jing 3 处、huang-jin-fen-ge 斐氏比方向反等 4 处、ke-xi 反例真值≥2、ju-xing 判定自相矛盾、deng-yao-ti-xing HL 误用+循环论证等）；疑点 3（弦心距别名、等腰梯形拓展页、凹多边形外角约定） |
| T02 | 第 16–30 个 | ✓ | 15 文件：✓9、☑6；修复 19 处（qie-xian-pan 典例假命题、quan-deng SSA 近钝远锐写反、san-jiao-nei-qie 切线长 p−c、zhong-xin term 八下→八上、梯形中位线标已删拓展等） |
| T03 | 第 31–45 个 | ✓ | 15 文件：✓6、☑9；修复 14 处（yuan-mi 等角依据引错、yuan-nei-jie negative 混入正确命题、wei-da $Delta$+term、xiang-si 图注误写母子相似等）；疑点 2（yuan-yu-yuan evidence 归属、劣弧角约定） |
| T04 | 第 46–53 个 | ✓ | 8 文件：✓6、☑2；修复 9 处（zheng-duo-bian-xing 循环论证改 SAS、zheng-fang-xing 充分条件陷阱、斜边中线「逆否命题」术语错、zhou-dui-chen 证明循环、典例编号缺失等） |
| T05 | 新增 2 个（gen-de-pan-bie-shi、gou-gu-ding-li-de-ni-ding-li） | ✓ | 2 文件：☑2；无修复。核心复核通过：逆定理用构造法+SSS 证明无循环论证、判别式配方法推导（配方得 (x+b/2a)²=Δ/(4a²)）与三分支齐备、9²+12²=15² 等数值全对；evidence 章号（勾股八下 20 章、判别式九上 25 章）与 textbook/ 相符；疑点 1（勾股逆定理 negative 以正确结论充当反例，体裁与模板略异，保留） |

## model（62 文件 → M01~M05）

| 批次 | 文件范围 | 状态 | 结论摘要 |
| --- | --- | --- | --- |
| M01 | 第 1–15 个 | ✓ | 15 文件：✓9、☑6；修复 13 处（bei-jiao 图平分直角致结论不成立 4 处+grade 8上→9下、boluomojiduo 4 处、fan-zhe 例题角致平角分解为负 3 处、chui-jing 正例直径被平分错、ban-jiao 外角误用等）；SVG 疑点 1（bei-jiao 配图本体画错） |
| M02 | 第 16–30 个 | ✓ | 15 文件：✓11、☑4；修复约 26 处（hua-ban「互过圆心」构造错 5 处、jiaolajiao 嵌套构型夹角结论假 5 处、ju-chi 折返/水平投影 6 处、hudie 比例标错、hu-bu-gui 章号+半成品公式、jiangjun 章号 13→15、ge-dian term、gua-dou YAML 双反斜杠 5 处、mei-nie 图标签轮换、mu-zi 烂尾、lou-ti concepts、jie-chang「天然」）；SVG 疑点 4（jiaolajiao/ju-chi/hu-bu-gui/mei-nie），命名疑点 1（jiaolajiao 与标准「脚拉脚」定义），evidence 疑点 1（lou-ti 三上单元 textbook 无页可核） |
| M03 | 第 31–45 个 | ✓ | 15 文件：✓9、☑6；修复 18 处（san-chui-zhi grade 8上→9下等 5 处、tizi 虚实位形方向全反 3 处、si-dian-gong-yuan 4 处、tiao-jian-zui-zhi 4 处浮夸+evidence、sha-lou 梯形面积 ×(1−k²)、shuang-jiao YAML 双反斜杠等）；SVG 疑点 1（si-dian-gong-yuan 画成正方形缺对角线） |
| M04 | 第 46–60 个 | ✓ | 15 文件：✓12、☑3；修复约 48 处（折弦整页为假命题按真定理重写、圆周角整页术语被小节名替换、托勒密典例不共圆换勾股数共斜边数据、一线三等角 grade 8上→9下、弦切角/圆幂/隐圆/折弦标教材拓展等）；SVG 疑点 2（弦切角 OA 实线、隐圆无 OP），均已在正文/图注澄清；本批代理已跑通完整 build（595 页）+ check-links（17422 内链无死链） |
| M05 | 第 61–62 个 | ✓ | 2 文件：✓2；修复 14 处（zhu-ti 角记号/变形条件/锯齿方向 5 处、zui-da-zhang-jiao YAML 四处双反斜杠+arctan 超纲注+两切圆取舍标准 9 处）；无 SVG 疑点 |
| M06 | 新增非几何页 第 1–15 个（an-bi-li-fen-pei → huan-xing-pao-dao） | ✓ | 数值复算+四维过单；重点修复 cun-kuan/deng-bi/gong-cheng/fang-an/fen-duan/huan-xing，主控补修 gui-yi ∝（明细见 M06–M08 小节） |
| M07 | 新增非几何页 第 16–30 个（huan-yuan-wen-ti → xiao-shou-ying-kui） | ✓ | 重点修复 lao-bing/niu-chi/rong-chi，主控补修 qi-cha summary、liu-shui 花括号下标（明细见 M06–M08 小节） |
| M08 | 新增非几何页 第 31–37 个（yi-ci-han-shu → zhui-ji） | ✓ | 重点修复 ying-kui/zhao-ci-pin/zhou-qi/zhui-ji，主控补修 zhi-shu 公交乘 2（明细见 M06–M08 小节） |

**model 目录 62 文件全部完成（M01–M05），合计修复约 120 处，SVG 疑点 8 个已全部修复（2026-10-10）。**

**新增非几何模型页 37 文件复审完成（M06–M08，2026-10-11）：合计修复 39 处（子代理 36 + 主控 3），重点 17 文件留痕见下节，其余审结（其中约 7 处轻微修复当时未逐条留痕）；validate 复核 0 errors。**

### M02 逐文件结论（2026-10-10）

- ge-bu-fa ☑｜ge-dian-moxing ✓2（term 下→上；updated）｜gua-dou-moxing ✓4（YAML 单引号标量双反斜杠 5 处、竖段轨迹表述、共线变式「轨迹与 P 平行」病句、updated）｜hua-ban-si-yuan ✓6（「相邻互过圆心」构造性错误：summary/prereq/正文/standard/solve/caption 统一改为圆心居四边中点、圆心距 √2r、四圆共点 O；updated）｜hu-bu-gui-moxing ✓5（evidence 28→32 章、k≥1 英文 trivial、典例「型计算」半成品公式重写并复算 h=4√3、caption 加示意图注、updated）｜hudie-moxing ✓3（S1:S4/S2:S3 比例 AO:OC 标错应为 BO:OD，FAQ+正文；updated）｜jiangjun-yinma ✓2（evidence 十三→十五章；updated）｜jiaolajiao-moxing ✓6（嵌套构型 C∈OA、D∈OB 下「夹角=顶角」为假：OA:OC=4:1.5 实算 76.4°非 60°，改正文/structure/典例为同向构型 D∈OB、C 在角外侧，夹角证明改旋转，prereq/caption；updated）｜jiao-pingfenxian-si-da ☑｜jie-chang-duan-duan-moxing ✓2（「天然对称」措辞；updated）｜ju-chi-moxing ✓7（模型缺不折返条件、水平投影表述错、配图两端斜线不触发模型，summary/prereq/structure/standard/正文/结论推导/caption；updated）｜lou-ti-moxing ✓2（concepts 删除未涉及的五上面积概念；updated）｜mei-nie-lao-si ✓4（SVG 标签 D∈AB/E∈BC/F∈CA 延长线与正文轮换错位，structure/正文/caption 加对应说明；证明与乘积式复算无误；updated）｜mu-zi-xiang-si ✓2（变式「与三高线五量」烂尾；updated）｜nei-xin-mo-xing ☑。
- 数值复算：ge-dian（20/22/30、三角 b=9 S=7.5）、hua-ban（2.28×4=9.12、57%、单片）、hudie（15）、jiangjun（√(12²+5²)=13）、jiaolajiao（AD²=12.25→3.5）、jiao-pingfenxian（BD=6/DC=4）、jie-chang（60/120/30 导角与一般外角证法）、ju-chi（12）、mei-nie（1/2·2/3·x=1→3:1）、mu-zi（3.6/6.4/23.04/4.8、AB=10）、nei-xin（h=4、S=12、s=8、r=1.5）均通过。
- related/concepts：30 个引用名全部 grep 命中（含 concepts 字段）。

### M04 逐文件结论（2026-10-10）

- tuo-le-mi ✓4（pitfall 托勒密式表述错、推导第二相似无依据改 BD 上取点并补圆周角依据；典例 3,4,5,6+AC=7 不共圆且△退化，换 3,4,4,3 共斜边 AC=5 勾股构造、BD=24/5；updated）｜wai-fang-nei-yuan ✓2（变式 3 圆→内接方倍率 π/4 错应为 2/π；updated）｜wai-xin-mo-xing ☑（6-8-10 R=5、等边 R=a/√3、∠AOB=2∠ACB 均复算通过；SVG OC 实线半径、锐角外心居中一致）｜xian-qie-jiao ✓4（evidence 标教材拓展；structure/正文删与 SVG 不符的「虚线」；updated）｜xian-tu-moxing ✓3（positive YAML 双反斜杠；negative 矩形截线四边形一般是平行四边形非菱形；updated）｜xuan-zhuan-xiang-si ✓2（射线交错排布时公共角应减；updated）｜yan-wei-moxing ☑（两步等高推导与 18:x=3:2→12 通过）｜yi-ban-moxing ✓3（推导式重复、变式 2 同底各占一半歧义；updated）｜yin-yuan-moxing ✓5（阿氏圆反演说法改按比例算、sin 补九下段注、OP 线与 SVG 不符改述；updated）｜yi-xian-san-deng-jiao ✓3（grade 8上→9/term 上→下，典例相似求 DE=32/3 依赖九下 31 章；「天然嵌套」改「常隐含」；updated）｜yuan-mi-ding-li-moxing ✓2（evidence 圆幂为教材拓展；PA·PB=3·4→PD=6 复算；updated）｜yuan-zhou-jiao-ding-li-moxing ✓10+（整页「圆心角」被误替换为小节名「圆心角、弧、弦的关系」全部还原；证明辅助角与圆上点 D 撞名，改延长 AO 交圆于 E 用 ∠BOE/∠COE；updated）｜zhe-xian-ding-li ✓重写（原页为假命题：M 误为弧 BC 中点、MD 误垂直 AB、△MBD≅△MCD 无依据；按真定理——M 为弧 ABC 中点、MD⊥较长弦 BC、CD=AB+BD=½(AB+BC)——重写 frontmatter/结构/caption/证明（截 CE=AB 走 SAS+等腰三线合一）/典例（AB=6,BC=10→CD=8,BD=2）；SVG 经坐标准确核对符合真定理；updated）｜zhong-dian-si-bian-xing ☑（瓦里尼翁、周长=AC+BD=14、面积½·8·6/2=12、凹四边形成立）｜zhong-dian-si-da-moxing ✓2（典例删错误且多余的「平行四边形对角线公式等价形式」引用句，直接余弦定理；cos=1/2、BD²=21、BC=2√21 复算无误；updated）。
- 数值复算：托勒密新例（3-4-5 两直角三角形共斜边、BD=24/5）、外方内圆倍率、燕尾 12、隐圆、一线三等角 32/3、圆幂 PD=6、折弦 8/2、中点四大 2√21、中点四边形 14/12 均通过；门禁 validate-content 0 errors/0 warnings，构建通过，check-links 17422 内链无死链。
- SVG：15 张全部打开（坐标级核对折弦：D 在 BC 上、MD⊥BC、MA=MC、AB+BD=CD）；弦切角 OA 为实线、隐圆无 OP 线两处已在正文/图注改齐，见疑点 9–10。

## formula（26 文件 → F01~F02）

| 批次 | 文件范围 | 状态 | 结论摘要 |
| --- | --- | --- | --- |
| F01 | 第 1–15 个 | ✓ | 15 文件：✓8、☑6、⚠1；修复 17 处（高中选必二/必修一学段错位 4 页、二次函数九下→九上 26 章、方差章号 20→24、立方和差挂错小节、特殊值选例 sin0 瓦解检验等）；疑点 1（周长页三上单元号 textbook 无页可核）；跨批修复 qixia 数据章号 20→24 |
| F02 | 第 16–26 个 | ✓ | 11 文件：✓7、☑4；修复 18 处（求根 b=−2、锐角三角函数章号 28→32 两页+坏口诀、图形运动 7→9 章+斜率学段注、平行四边形高口径、evidence 章名补全等）；疑点 1（图形运动跨年级页 grade 口径） |
| F03 | 公式速查新增页专项·高中三角指对导数 7 + 小学量与几何 7 | ✓ | 14 文件：✓10、☑4；修复 18 处（诱导 tan 符号+π/2−α 分数括号、log M² 条件 M>0、三边 2/3/√7「最大边」误判+面积推导高=b sin C、cos 求导负号记忆点、f′>0⟺递增双向箭头过强、小学 evidence 2024 新单元 5 条、分数除法推导自相矛盾、赛跑速度超常识改千米/时等）；疑点 3（平均数重名登记、公顷落点、小学页「双曲线」术语与 textbook 页一致保留） |
| F04 | 公式速查新增页专项·初中代数统计 7 + 高中概率统计解析几何 7 | ✓ | 14 文件：✓10、☑4；修复 20 处（反比例函数九下→九上 27 章 grade 联动、概率九上→九下 34 章《随机事件的概率》、不等式七下 11 章 2025 春、幂运算 16 章 16.1+18.4、二次根式 19 章、中点公式 23 章、3σ 不对称区间概率 0.8186、超几何修正因子 n=1 取等、负数偶次幂 FAQ 等）；主控另消解 concepts.yaml 别名冲突（幂的运算法则）；疑点 3（中点公式小节归属、掷硬币次数泛举、GradeNetwork.astro 类型错误非内容） |

## story（38 文件 → S01~S03）

| 批次 | 文件范围 | 状态 | 结论摘要 |
| --- | --- | --- | --- |
| S01 | 第 1–15 个 | ✓ | 15 文件：✓14、☑1；修复 30 处（哥尼斯堡两例奇点度数全错、斐波那契文献编造+黄金比方向、秦九韶 persons、丁谓官职、曹冲 timeline、高斯 term 等，关键史实经 WebSearch 核实） |
| S02 | 第 16–30 个 | ✓ | 15 文件：✓13、☑2；修复 30 处（秦九韶 13-14-15 系数 1/4→1/2、婆罗摩笈多规范译名、莫比乌斯 1865 非遗稿、第五公设普莱费尔限定、幻方十六字诀出处、两盈公式相并→相减等）；疑点 2（大戴礼记年份、蒲丰 1733） |
| S03 | 第 31–38 个 | ✓ | 8 文件：✓5、☑3；修复 31 处（泰勒斯两套矛盾数值统一 147 米、π 符号 Jones 1706 考证、杨辉/祖冲之世纪与间隔复算、田忌系年限定等）；疑点 3（拉尔修测法、永乐大典藏地、祖氏年份） |

**story 目录 38 文件全部完成（S01–S03），修复约 91 处。**

> story 目录附加检查：persons/era/claim_type/timeline/sources 字段齐全，史实/传说/争议用 ClaimTag 定性，流行误传有辟谣说明。

## idea（29 文件：21 已审 → I01~I02；新增 10 待审 → I03）

| 批次 | 文件范围 | 状态 | 结论摘要 |
| --- | --- | --- | --- |
| I01 | 第 1–15 个 | ✓ | 15 文件：✓13、☑2；修复约 26 处（fen-lei 中垂线 BD=25/6、la-ge 偏导漏 z 项、pei-fang 恒等式、gui-na 反例 n=40、章号 21→25/22→26 多处等）；疑点 1（两大学页 curriculum 取值） |
| I02 | 第 16–21 个 | ✓ | 6 文件全修复；修复 23 处（shu-xing-jie-he 根个数漏端点远端、tong-ji 加权 80.75 误 80、zheng-ti 正例条件不足+换元 t 混用、zuo-biao 旋转改教材拓展等） |
| I03 | 新增 10 个（2026-12-13 创建：bian-geng-wen-ti、cai-xiang-yu-yan-zheng、dao-tui、fen-jie-yu-zu-he、fu-zhu-wen-ti、he-qing-tui-li、jie-ti-si-bu-fa、lei-bi、te-shu-hua、yi-ban-hua） | ☐ | 已通过 validate-content（E0 W0）与导出契约；**尚未做四维内容复审**，下次全站轮审从本批接续 |

## application + problem + guide（14+10+4 文件 → A01~A03）

| 批次 | 文件范围 | 状态 | 结论摘要 |
| --- | --- | --- | --- |
| A01 | application 全部 14 个 | ✓ | 14 文件：✓12、☑2；修复约 25 处（dai-kuan 多利基数 9%/73%+ln2、gou-wu 每满减规则、ce-liang 章号+grade、zhuang-xiu 50.4 进位、zi-yuan 反例改边界点等） |
| A02 | problem 4 + guide 4 | ✓ | 8 文件：✓5、☑3；修复 12 处（qinghua 学段标签 7 处联动、er-shi-yi-fa 漏法 19 编号、ji-tu pitfall 23≠35、gou-gu evidence 17→20、developer 计数 581/225/91）；疑点 3（gou-gu grade、清华题源、法 14 θ 域） |
| A03 | problem 新增 6 个（fang-cha-jue-ce-mu-ti、fen-duan-ji-fei-fang-an-mu-ti、li-run-zui-zhi-mu-ti、nong-du-hun-he-mu-ti、xing-cheng-xiang-yu-zhui-ji-mu-ti、zeng-zhang-lu-mu-ti） | ✓ | 6 文件：✓4、☑2；修复 6 处（xing-cheng/nong-du evidence 七上章号 三→五 2 处、nong-du 题干与正例、zeng-zhang answer 的 `\\%`→`\%` 3 处、li-run 解法思想名「二次性」→「函数思想」1 处）；三种解法结论经独立复算全部互相一致（行程 (1.2,132)、利润 6250、增长率 20%、浓度 200/100g、分段交点 (8,48)、方差 0.4<3.2）；疑点 1（concepts.yaml「平均数」重复登记，见全站疑点 27） |

> problem/guide 附加检查：题干条件完整、无矛盾无歧义，答案与条件自洽（检查清单第 9 条）。

## textbook（194 文件 → X01~X10）

| 批次 | 文件范围 | 状态 | 结论摘要 |
| --- | --- | --- | --- |
| X01 | 第 1–15 个 | ✓ | 15 文件：✓7、☑8；修复 14 处（bixiu-er 三页「三条主线」下列 4 项、er-ci-gen-shi 前置册次七下非八上、gai-lv 选必三章名+$dfrac 残公式、三垂线定理注教材未单列、bashang 自测斜边中线表述等）；疑点 1（立体几何 8.4 小节号无课本可核） |
| X02 | 第 16–30 个 | ✓ | 15 文件：10 修复 26 处、5 无问题；「三条主线」游离第4条 7 例集中删除；高中跨册旧章名（统计案例/解析几何/导数）、二下单元外迁（混合运算→三上2、克千克→三上8）；三角页整行公式吞反斜杠且答案符号错；0 疑点 |
| X03 | 第 31–45 个 | ✓ | 15 文件：8 修复 12 处、7 无问题；21→25 章名未改+误称「改名」；勾股八上→八下20章；反例纠偏句自身错（反比例两支内均递减）；球负例为正确命题；0 疑点 |
| X04 | 第 46–60 个 | ✓ | 15 文件：9 修复约 17 处、3 无问题、3 留疑点；比例尺方位角 4 处、鸽巢问答错配 6 处、negative「X——对但」批量；疑点：六上 2026 秋新版整册重排（确定位置1/分数乘除2,3/负数☆/圆4/百分数5，比移出）6 页单元号待迁移【2026-10-10 已完成，见疑点 16 ✓】、六下负数页同（见疑点 17） |
| X05 | 第 61–75 个 | ✓ | 15 文件：8 修复约 17 处、7 无问题；【主控跨批】启用时间系统性错位：三上 9 页 2026秋→2025秋、五上7页 2025秋→2026秋、五下8页 2026春→2027春、六上6页 2024秋→2026秋、六下6页 2025春→2027春，textbook-map 5 册 in_use 同步修正（教育部三年替换表）；观察物体方位错；疑点 2（观察物体 frontmatter 无对应几何体、组距句式含糊） |
| X06 | 第 76–90 个 | ✓ | 15 文件：12 修复 21 处、3 无问题；大数读法负例 300405060、10000÷7000≈14→1.4、烙饼每面时间冲突统一 9 分钟、三视图最少块数 4→6（不可悬空）、鸡兔前置晚于本页删；0 疑点 |
| X07 | 第 91–105 个 | ✓ | 15 文件：10 修复约 17 处、2 无问题、3 留疑点；小节链漏末节 5 页、圆柱章名「和→与」、锯木题归类矛盾（两端不栽→两端都栽）、negative 纯化；疑点：平移/东南西北前置年级（低册新版无页可核）、五上「比和比例」去向随六上换版 |
| X08 | 第 106–120 个 | ✓ | 15 文件：11 修复约 22 处、4 无问题；高中 8 页游离第4条全删、空间向量 1.4 小节名整组按官方目录订正（4 处联动）、等比数列递增假命题、二项式系数 vs 项系数、C_5^3 吞反斜杠、八上整式乘法/因式分解已分两章；0 疑点 |
| X09 | 第 121–134 个 | ✓ | 14 文件：13 修复约 90 处（一上全册单元号因《数学游戏》不编号整体前移、一下购物街☆不编号/复习第七）、1 无问题；破十法正确步骤误入 pitfall、球不能拓印、繁体「減」；主控另修第 120 个进位加页第六→第五单元+去虚构 6.4，并同步 textbook-map 一上/一下 9 个 no（☆不编号）；疑点：map 缺 sanxia 三下整卷【2026-10-10 已补齐，见疑点 18 ✓】 |
| X10 | 新增青岛版 33 + 华师大版 27（2024 审定初中 12 册） | ✓ | 60 文件：31 页修复 55 处、29 页无问题；数值/反例不可复现、旧版章号残留、跨册前置错位、切线判定口径、等腰对称轴条数、箱线图/四分位数约定等。主控同步 map 3 处 concepts 并加 46 张 GeoFigure。疑点 2（青岛九下 6.3/8 小节待纸质核；青岛九上 4.2「圆心角定理推论1、2」目录表述） |
| X11 | 新增冀教版（2024 审定）初中 32 页（6 册） | ✓ | 32 文件：8 页无问题、24 页修复；教材节名纠错 2 处（近似值→近似数、频数变化趋势→数据变化趋势）、补零指数/负指数与小于 1 的科学记数法、分式乘方、极差/标准差、四分位数位置公式；旧/泛称高中章名与错挂章 26 处；17 页 prerequisites 说明句清除；概念补挂 6 条、补登 2 条；补建九下 29–32 章 4 页。疑点 0 |
| 主控 | 跨批 | ✓ | ①启用时间 36 页+map 5 册（教育部三年替换表，详见 X05）；②进位加页+map 一年级编号；③X01 起另修位置与方向、数据收集 2 处跨批 |

> textbook 目录重点：年级/册次/单元编号与教材实际一致；本章概念挂靠是否缺漏不在本次范围（归 libremath-textbook-batch）。

## 全站疑点汇总（拿不准、未改动，交用户裁决）

1. bi-he-bi-li.mdx：term 单值「上」，但内容跨六上《比》（四单元）与六下《比例》（四单元），已补两条 evidence；schema 是否支持双 term 待定（B01）。
2. deng-bi-shu-lie.mdx：evidence 写「§1.3-1.4」编号未与教材逐字核对，暂保留（B02）。
3. ✓【SVG·M02】jiaolajiao-moxing.svg：已修复——重画为同向构型（D 在射线 OB 上、C 在 ∠AOB 外侧 0° 方向），MDX 正文/caption 同步删「嵌套示意」免责声明。
4. ✓【SVG·M02】ju-chi-moxing.svg：已修复——重画为全横平竖直台阶折线（polyline A→C₁→C₂→B 各段 H/V），MDX 正文/caption 同步删「斜线段示意」免责声明。
5. ✓【SVG·M02】hu-bu-gui-moxing.svg：已修复——P 移到 B 右侧，垂足 H 落在射线 BG 正方向上，MDX caption 删「示意图」免责。
6. ✓【SVG·M02】mei-nie-lao-si.svg：已修复——标签统一为 D∈BC、E∈CA、F∈AB 延长线，MDX structure/正文/caption 删「轮换标注」免责。
7. 【命名·M02】jiaolajiao-moxing.mdx：市面主流「脚拉脚」指两等腰三角形**顶角互补、共底角顶点**的中点垂直模型，本页所讲实为共顶点等顶角交叉全等（手拉手同族）；是否改名/加辨析待裁决，正文数学已按通用旋转构型修正。
8. 【evidence·M02】lou-ti-moxing.mdx：evidence 三上第七单元《长方形和正方形》在 textbook/ 无对应页可核（该册目录缺此单元），暂保留。
9. ✓【SVG·M04】xian-qie-jiao.svg：已修复——半径 OA 改为虚线（stroke-dasharray="5,3"），正文无需改（已不指定实/虚）。
10. ✓【SVG·M04】yin-yuan-moxing.svg：已修复——补画 OP 虚线（O 到 P），MDX structure/正文/caption 同步更新为「图中以虚线画出 OA、OB、OP」。
11. ✓【SVG·M01】bei-jiao-mo-xing.svg：已修复——补画 BE 虚线（平分倍角 ∠B 交 AC 于 E），MDX structure/caption/正文 同步更新提及 BE。
12. ✓【SVG·M03】si-dian-gong-yuan.svg：已修复——重画为一般内接四边形（非正方形），补对角虚线 AC、BD，MDX structure/正文/caption 删「正方形特例」免责。
13. 【内容·待裁决】T01：垂径 aliases「弦心距」非定理别名；deng-yao-ti-xing 为新版已删拓展页；多边形外角和对凹多边形需向外角约定（页面已限定凸）。
14. 【内容·待裁决】T03：yuan-yu-yuan-de-wei-zhi-guan-xi evidence「九上 29 章拓展」textbook 无据（仅选必一 2.5.2 收录）。
15. 【内容·保留】B10 ti-ji-he「1 m³ 站四五个小朋友」经验值；B12 yi-yuan-yi-ci-bu-deng-shi 北师大 evidence 无审定年份；B14 yu-jiao-he-bu-jiao alias「邻补角」（七下正式概念，该页有定义段）。
16. ✓【整册迁移·X04】六上 2026 秋新版整册重排：已于 2026-10-10 由 libremath-textbook-batch 迁移完成——map liushang 重排（确定位置1/分数乘法2/分数除法3/圆4/百分数5/复习6 未建/比7 过渡条目）；6 个 liushang 页结构迁移（含新增小节：数对定位、小数乘分数、倒数认识、扇形前置、外方内圆外圆内方、折扣/利率/达标线），《比》页改过渡表述；33 个内容文件 evidence 单元号批量迁移；全站前瞻引用补齐。遗留：《比》落点待新教材目录核实（见疑点 25）。
17. 【整册迁移·X04】六下 2027 春版尚未出版，6 个 liuxia 页（fu-shu/bai-fen-shu-er/yuan-zhu-yu-yuan-zhui/bi-li/ge-chao/zheng-li）单元去向待新教材核实；负数已确认迁入新六上 ☆，启用时间已改 2027 春。建议届时用 libremath-textbook-batch 处理。
18. ✓【缺卷·X09】sanxia（三下）整卷已于 2026-10-10 由 libremath-textbook-batch 补齐——map 新建 sanxia 卷（2026 春起：生活中的运动现象☆1 未建/除数是一位数的除法2/长方形和正方形3 未建/图形的面积4/数据的收集与整理5/小数的初步认识6/复习与关联7 未建），新建 4 个 textbook 页（除数是一位数的除法/图形的面积/数据的收集与整理/小数的初步认识，已于 2026-10-10 发布，published 总数 581→585，复建 599 页门禁全绿）；旧引用《面积》→第四单元《图形的面积》、《两位数乘两位数》→四上《多位数乘两位数》已全站迁移。
19. 【待核·X07】低册新版编排无页可核：sixia-tu-xing-de-yun-dong-er「平移（三年级）」前置、wushang-wei-zhi「东南西北（二年级）」前置（旧版在三下/一下）、wushang-jian-yi-fang-cheng 与 xiao-shu-chu-fa 引用六年级《比和比例》随疑点 16 一并核。
20. 【待核·X05】sanshang-guan-cha-wu-ti frontmatter positive「前面3个/上面2个正方形」无对应几何体描述；qixia-shu-ju-shou-ji pitfall「组距组数定不当，小长方形面积表示频数」句式含糊（正文表述正确）。
21. 【待核·X01】xuanbi-yi-kong-jian 旧版 8.4 小节号无 2019 人教 A 版课本可核，已按官方目录订正 1.4，8.4 历史引用若残留待查。
22. 【字段·X07】sixia-zong-fu-xi 等总复习页 curriculum 标「综合与实践·主题活动」与内容（全册复习）不符，属分类字段非知识错误，待统一口径后批量改。
23. 【待核·A02】problem/guide：gou-gu 页 grade 学段取值、qinghua 题源真实性、er-shi-yi-fa 法 14 的 θ 定义域，3 项保留。
24. ✓【整册迁移·S04】sishang（四上）2026 秋新版整卷重排：已于 2026-10-10 由 libremath-textbook-batch 完成——map 重排（万以上数的认识1/角的度量2/多位数乘两位数3/加法模型和乘法模型4 全新增/平行四边形和梯形5/条形统计图6[复式自四下并入]/复习与关联7 未建；公顷和平方千米8、除数是两位数的除法9、数学广角——优化10 为移出过渡条目）；concepts 挂靠 3 处零新概念；5 个 textbook 页结构迁移 + 3 页过渡化 + 新建《加法模型和乘法模型》review 页；13 个文件 evidence/前瞻引用迁移（含前置「两位数乘两位数（三年级）」失准修复）；599 页门禁全绿（0 error、3 个未建章 warning）。遗留：3 个移出单元落点见疑点 25；新页待用户确认后 review→published（届时 600 页/586 published）。
25. 【落点·待核】新版移出/待落点单元：《比》（已按过渡表述保留 liushang-bi 页）、鸽巢问题（有来源称移六上，但核实的六上目录无此单元，两说冲突）、《扇形统计图》《数与形》等，落点均待 2026 秋/2027 春新教材纸质目录核实。四上 2026 秋新版移出 3 单元（已按过渡表述保留原页）：《公顷和平方千米》（旧四上第 2 单元）、《除数是两位数的除法》（旧第 6 单元）、《数学广角——优化》（旧第 8 单元），落点待 2027 春新版四下等教材目录核实。
26. 【学段·待核】五上《简易方程》新版调整至初中，wushang 相关页与 map 待四上/五上批次核实；☆综合与实践单元（生活中的负数/体育中的数学/水是生命之源/年月日的秘密等）不建 map 章条目，仅作页内 evidence 引用。
27. 【字段·待核】concepts.yaml「平均数」重名两条：L237（slug ping-jun-shu，初中口径，prereq 空）与 L5005（slug null，小学口径，prereq 除法的初步认识），validate 不报警但内链可能歧义，待统一口径。
28. 【编排·待核】公式速查页 zhong-dian-zuo-biao-gong-shi 中点坐标公式在 2024 版八下挂靠小节未在 textbook/ concepts 收录（本页挂第二十三章《一次函数》，姊妹页距离公式挂第二十章《勾股定理》），grade/term 一致，小节待纸质目录核。
29. 【外部组件·非内容】src/components/GradeNetwork.astro（2026-10-12 外部改动）import js-yaml 缺类型声明致 astro check 1 error（ts7016），与内容无关，vite build 不受影响；待组件作者补 @types/js-yaml 或 d.ts。
30. 【口径·待裁决】er-ci-gen-shi-de-yun-suan.mdx faq 第 3 条把乘法 $\sqrt{a}\cdot\sqrt{b}=\sqrt{ab}$ 与除法 $\frac{\sqrt{a}}{\sqrt{b}}=\sqrt{\frac{a}{b}}$ 并列标注条件「$a\ge0$，$b>0$」：除法需 $b>0$，乘法 $a\ge0,b\ge0$ 即足，与同页定义段的乘法条件宽严不一，读者易困惑；建议统一为「乘法 $a\ge0,b\ge0$；作除数时 $b>0$」（B16）。
31. 【口径·待裁决】problem 页 frontmatter 的 `model` 字段填数学模型短名（如「相遇模型」）而非 slug；schema 注释即「数学模型名（反链 model 页）」，与既有 problem 页（qinghua 用「条件最值」、ji-tu 用「假设法模型」）一致，且 `problem/[slug].astro` 不消费该字段、当前无死链；若日后渲染为反链链接需统一改 slug（A03）。

### F03–F04 逐文件结论（2026-10-12，公式速查新增页 28 个专项复审）

合计修复 38 处（R-F03 18 + R-F04 20），主控补 1 处 concepts.yaml 别名去歧义；无问题 8 页。

R-F03（高中 7 + 小学 7）：
- tong-jiao…you-dao ✓3（π−α 诱导符号解释、tan(π/2−α) 分数括号、对称推导措辞）｜zhi-shu-yun-suan ☑｜dui-shu ✓2（log M² 条件 M>0、evidence §4.3-4.4→4.3）｜jie-san-jiao ✓3（√7 非最大边、面积推导高=b sin C、例 2 标题）｜dao-shu-gong-shi-biao ✓1（「sin 带负号」→「cos 带负号」）｜dao-shu-yun-suan-fa-ze ☑｜qie-xian…pan-ding ✓2（f′>0⟺递增→⇒并补 x³ 反例、evidence §5.1、§5.3）。
- yuan-zhu…biao-mian-ji ✓1（倍拼实验→倒水实验）｜yun-suan-lu ☑｜chang-yong-dan-wei ✓1（evidence 3 条→5 条按 2024 新单元：二下一/三上三/三上八/公顷待核/五下三）｜bai-fen-shu-zhe-kou ☑｜fen-shu-si-ze ✓2（除以分子再乘分母推导矛盾、evidence 补单元号）｜zheng-fan-bi-li ✓1（赛跑速度 50m/s 超常识→100km 路程 20/25/50km/h）｜ping-jun-shu-gong-shi ✓1（evidence 补四下第八单元）。

R-F04（初中 7 + 高中 7）：
- mi-de-yun-suan ✓2（evidence 改第十六章《整式的乘法》16.1+第十八章 18.4；负数偶次幂 FAQ 补「还要看 a 符号」）｜er-ci-gen-shi ✓2（evidence 第十九章；√(a+b) 不等号 a=0/b=0 例外）｜bu-deng-shi…jie-ji ✓1（七下第十一章，2025 春）｜zhong-dian-zuo-biao ✓2（FAQ 中点方程重写、evidence 第二十三章）｜yi-ci-fan-bi-li ✓4（grade 8下→9上/term/evidence 九上二十七章反比例、k=0 常函数、渐近错字）｜gai-lu ✓4（grade 9上→下、九下三十四章《随机事件的概率》、古典概型→等可能事件、FAQ 病句）｜jia-quan-ping-jun ☑。
- dian-dao-zhi-xian ☑｜zhi-xian-fang-cheng-wu-zhong ☑｜yuan-de-biao-zhun…yi-ban ☑｜yuan-zhui-qu-xian…li-xin-lv ✓1（对比表「齐次方程约束」→「参数约束」）｜fu-shu-yun-suan ✓1（顺序律→交换律）｜zheng-tai…3xi ✓1（negative 不对称区间 0.9545→拆两半 0.47725+0.34135=0.8186）｜er-xiang…chao-ji-he ✓2（修正因子 0≤…<1 漏 n=1 取等、negative 期望碰巧对方差才错）。
- 主控：concepts.yaml「指数运算公式」别名删「幂的运算法则」（与初中新概念 name 冲突）改「指数幂运算」。

数值复算：28 页全部例题/反例/FAQ 数字经两个子代理逐个重算（含 SSA 两解、海伦双验、3σ 单侧、超几何 0.45×95/99≈0.432、C(4,2)C(6,1)/C(10,3)=0.3、i^2025 等），结论摘录见子代理报告。

### M06–M08 逐文件结论（2026-10-11，新增非几何模型页 37 个）

三批合计修复 39 处（子代理 36 + 主控补修 3）。重点修复 17 文件留痕如下；其余文件审结，其中约 7 处轻微修复当时未逐条留痕，validate 复核 0 errors。

- cun-kuan-li-xi ✓2（FAQ 反求本金 470 元与题设 $P=20000$ 矛盾，改 940 元并同步例 2；数值复算通过）
- deng-bi-shu-lie-ying-yong ✓3（例 1 第二问「累计产生 2046」双重计数，改「新分裂 $S_{10}=2^{10}-1=1023$ 个」；棋盘麦粒「万亿吨」改「约 $1.8\times10^{19}$ 粒、七千多亿吨」；「九九乘上去」残句补全「再乘 0.9 得 288 元」）
- gong-cheng ✓1（标准形量纲错 $\frac{W}{a}+\frac{W}{b}=W\times t$ 改 $\left(\frac{W}{a}+\frac{W}{b}\right)t=W$）
- fang-an-xuan-ze ✓1（grade 7→8：全页解题实际调用一次函数图象交点，M01「最高知识依赖」判据）
- fen-duan-ji-fei ✓3（3 处「斜率」降为八下语言「直线的倾斜程度（高中叫斜率）」）
- gui-yi-gui-zong ✓1（主控：表内超纲符号「总量 ∝ 份数」改「总量 = 一份量 × 份数（一份不变，总量随份数成倍变化）」；单行 `$$A,\qquad B$$` 并列双式拆为两个独立 display，消除半角标点警告）
- huan-xing-pao-dao ✓1（异地出发 FAQ 重写：首次相遇/追上只合拢初始弧 $d$、$d\div(v_1+v_2)$，整圈从第二次起加）
- liu-shui-xing-chuan ✓1（主控：全部中文下标统一花括号 `v_{船}/v_{水}/v_{顺}/v_{逆}`，消除中文下标+ASCII 逗号触发的半角标点警告）
- lao-bing-wen-ti ✓2（「第 5~12 分钟锅里只有一张饼」改「第 7~12 分钟」；锅容 3 时总面数不被 3 整除需向上取整）
- niu-chi-cao ✓5（positive 例原式 $120+10\times8=3\times5\times8$ 两边不等（200≠120）构造不自洽，改净消耗口径「每天净吃 $15-10=5$ 份、$120\div5=24$ 天（双验 $120+10\times24=3\times5\times24=360$）」；negative 同步「8 是错答案、实际 24 天」；FAQ 临界条件「≥」改「严格大于」；补二元一次方程组七下学段注）
- qi-cha-wen-ti ✓1（主控：summary「总时间不是 13 分钟而是 8 分钟多一点」与正文 10/15 分钟矛盾，改「算上首尾的洗水壶、沏茶，总时间不是 15 分钟而是 10 分钟」）
- rong-chi-yuan-li ✓2（negative 重写为可复现错法 $45-25-30=-10$；evidence 第一学段改第二学段（grade 3 属 s2））
- ying-kui ✓2（两盈变式「5 个多 8、4 个多 4」代回不成立，改「4 个多 8、5 个多 4」，人数 4、总数 24 双验；prerequisites 统一句式「一盈一亏取和、两盈两亏取差」）
- zhi-shu ✓1（主控：变式「『双向』再乘 2」改「往返走的是同一组站点，站数不乘 2（要乘 2 的是『道路两侧都栽』或往返班次这类真有两份的情形）」）
- zhao-ci-pin ✓1（pitfall 两分法次数改「8 个两分要 3 次、9 个（4,4,1）最坏也要 3 次；三分法 9 个只要 2 次」）
- zhou-qi-wen-ti ✓4（grade 3上→2下、term 上→下；evidence 改「人教版（2024 审定）二年级下册 第二单元《有余数的除法》」；FAQ「天干地支」（合周期 60 不成立）改「天干」（$\mathrm{lcm}(7,10)=70$）两处）
- zhui-ji ✓1（FAQ 环形首次追上「多跑 $s_0+C$」改「只多跑 $s_0$」，与同页公式 $(v_快-v_慢)t=nC+s_0$ 取 n=0 一致；与 huan-xing 同族错两页同修）

**互链回填（2026-10-11）**：12 个 P2 新页按「P2 承诺 → P0/P1 宿主」反向补 related 共 17 条（全标题引用）：xiang-yu +3（环形跑道/火车过桥/流水行船）、zhui-ji +3（同）、gong-cheng +2（牛吃草/归一归总）、fang-an-xuan-ze +2（一次函数/按比例分配）、fen-duan-ji-fei +1（一次函数）、xiao-shou-ying-kui +1（归一归总）、er-ci-han-shu-zui-zhi +1（一次函数）、nian-ling +2（和差倍/还原问题）、fan-bi-li-han-shu +2（一次函数/归一归总）、deng-cha-shu-lie-ying-yong +1（周期问题）、ying-kui +1（按比例分配）。宿主页 updated 均已为 2026-10-11 无需刷新。

### P2 新增页专项复审逐文件结论（2026-10-14，P2-5 概念页 6 + P2-7 母题页 6）

合计修复 7 处（子代理 7；主控复核无新增必修项）；无问题 7 页。evidence 章号经主控逐字段对 textbook/ 全部相符；12 页无残留双反斜杠（nong-du-hun-he-mu-ti 的 `cases` 环境内 `\\` 为合法行分隔符，非错误）。

概念页 6（B16 4 + T05 2）：
- gou-gu-ding-li-de-ni-ding-li ☑（negative 以正确结论充当反例，体裁与模板略异，保留）｜gen-de-pan-bie-shi ☑｜mi-de-cheng-fang-yu-ji-de-cheng-fang ☑｜er-ci-gen-shi-de-yun-suan ☑（疑点 30）｜fan-bi-li-han-shu-de-tu-xiang-yu-xing-zhi ✓1（对比表「增减性」行单元格误答图象位置维度，改「同一支上一致，方向由 $k$ 的符号定」）｜yong-pin-lv-gu-ji-gai-lv ☑。
- 数值复算：判别式 Δ=25、根 2 与 −1/2 双验；9²+12²=15²、7²+24²=25²、13²+14²≠15²；幂 (x²)³·x⁴=x¹⁰、(−3a²)³=−27a⁶、a^{2m+3n}=4×27=108；二次根式 √12·√3=6、√48÷√3=4、√18−√8=√2；反比例 y=6/x 两支内递减、|k| 矩形面积 6；频率 179/200=0.895…1817/2000=0.9085 全对。

母题页 6（A03）：
- xing-cheng-xiang-yu-zhui-ji-mu-ti ✓1（evidence 七上章号 三→五）｜li-run-zui-zhi-mu-ti ✓1（解法思想名「二次性」非数学思想，改「函数思想」）｜zeng-zhang-lu-mu-ti ✓1（answer `\\%`→`\%`）｜nong-du-hun-he-mu-ti ✓3（evidence 章号 三→五、题干与正例 `\\%`→`\%`）｜fen-duan-ji-fei-fang-an-mu-ti ☑｜fang-cha-jue-ce-mu-ti ☑。
- 三种解法结论独立复算全部一致：行程 (1.2,132)、利润 6250、增长率 20%、浓度 200/100 g、分段交点 (8,48)、方差 0.4<3.2；evidence 章号（七上五章、八下二三/二四章、九上二五/二六章）与 textbook/ 相符；related/priorConcepts/concepts/model/applications 引用全部命中。

### 湘教版教材同步页专项复审（2026-11-29，T-湘教01，23 页）

范围 `src/content/textbook/xiangjiao-*.mdx`（5 册 23 页，2026-11-29 新建）。子代理并行 2 组（12/11 页），共修复 22 处；主控复核章号与文件名，gate 后新页全部 E0 W0。

- A 组（八上 5、八下 4、九上 3）修复 13 处：二次根式定义口径（「带根号的式子」→ 形如 $\sqrt a$）；分式方程增根示例改为真的产生增根（$\frac{x}{x-1}=\frac{1}{x-1}$）；三角形作图课时归属（4.4 只作线段、角、三角形，角平分线与垂直平分线在 4.6）；「外心/内心」超纲改为「到顶点/三边距离相等」；因式分解把错误写法 $a(a)$ 当成等式；四边形判定「缺一不可」误读；二次函数「收官」过度断言。
- B 组（六上 4、六下 6、九上 1=11 页）修复 9 处：单项式定义补「单独一个数或字母」；几何图形定义范畴错误；两直线「不重合」前提；平移对应线段「平行或共线」；不等式性质「唯一」→「最主要」；完全平方中间项 $\pm2ab$；轴对称判平移误判（旋转 $180^\circ$ 同样平行且等长）。
- 门禁：validate 1042 页 0 errors、74 warnings（全部既有）；katex-check 1042 页 43965 条公式无缺陷。
- 留疑点：4.4 具体课时分配待纸质课本；八下 1.4 节名「中位线」与「中位线定理」两源不一致；九下（2027 春）目录未发布。

### 冀教版教材同步页专项复审（2026-12-04，T-冀教01，28 页）

范围 `src/content/textbook/jijiao-*.mdx`（5 册 28 页，2026-12-04 新建）。子代理并行 2 组（14/14 页）修复 38 处，主控复核新增 1 处，合计 39 处；20 页有改动、8 页无问题。概念缺口同步补齐。

- A 组（七上 5、七下 6、八上 3）修复 15 处：长方体展开图表述、线段和差漏解情形、代数式判断条目与例子错配、前置「不涉及负整数指数」与本册 8.3 冲突、8.3「$m\ge n$ 才成立」与负指数定义矛盾、二元一次方程组有无解提前用函数图象、虚构高中章名《线性方程组》《线性规划》《多项式的运算》、SSA 反例不可复现改为尺规构造、八上第十七章章名误作《勾股定理》。
- B 组（八上 3、八下 5、九上 6）修复 23 处：二次根式前置循环引用、轴对称性质重复条、三种变换「各有三个要素」、一次函数「斜率」裸用、折线图「平滑连接」自相矛盾、21.8 梯形中位线悬空承诺、22.3 以合法百分比条形图当反例、22.5 旧节名残留、位似比写负数、邻边定义指代混乱、反比例「$k$ 越大越远」缺对照；旧/不存在的高中章名 8 处（函数、解析几何、直线与方程、解三角形、圆的方程）。
- 主控复核另修 1 处：冀教 13.4《三角形的尺规作图》只含 SSS/SAS/ASA 作三角形，作角平分线属 16.3（16.3 已有尺规作法），删去 13.4 的作图条目与结论表述。
- 概念缺口：`角的比较`（小学条目、slug 为 null）在冀教第二章误用，改为已建页的「角的比较与运算」；补登「极差」（挂 `fang-cha`）与「分母有理化」（挂 `er-ci-gen-shi-de-yun-suan`）；15 章补挂「二次根式的混合运算」「分母有理化」，21 章补挂「梯形」，23 章补挂「极差」「标准差」。冀教 169 个引用概念缺口归零。
- 门禁：validate 1121 页 1 error（llms.txt 快照滞后，构建后消除）、74 warnings（全部既有）；katex-check 48752 条公式无缺陷；astro check 0 errors。
- 同日追加（2026-12-04 第二遍）：①删除 17 页 prerequisites 中的「本页按教材小节顺序整理，不替代教材原文」说明句；②高中章名再统一 13 处（《立体几何》×2、《解三角形》《指数与指数函数》《一元二次不等式》×2 及 7 处补册次）；③冀教 2024 审定九下目录已发布，补登第二十九至三十二章并新建 4 页（`jijiao-jiuxia-*`），冀教合计 6 册 32 章，全站 1125 页、84 册 481 章；冀教 185 个引用概念缺口 0。
- 留疑点：①【已修】泛称章名与 prerequisites 说明句均已处理；②待纸质课本核：30.2 节名「图像/图象」用字、29.3「性质与判定」先后、31.3/31.4 编排顺序、32.3 是否含圆柱侧面展开。

### 沪科版教材同步页专项复审（2026-12-11，T-沪科01，26 页 + 23 配图）

范围 `src/content/textbook/huke-*.mdx`（6 册 26 页，2026-12-11 新建）与 `public/geo/models/huke-*.svg`（23 张）。子代理并行 3 组（A 13 页 / B 13 页 / 配图 23 张），合计修复 95 处（A 26、B 40、配图 29），主控补挂 9 个概念名。

- A 组（七上 5、七下 5、九上 3）修复 26 处：13 页删 prerequisites 免责句；跨册衔接改八上 12 章/七下 9 章/八上 13 章/八下 19 章/八下 20 章/九下 26 章；前置章名补全《整式及其加减》《一元二次方程及其应用》；高中章名改《函数的概念与性质》《一元函数的导数及其应用》《立体几何初步》《空间向量与立体几何》《平面向量及其应用》；4.4 数学环境全角逗号、21.5 图注裸 `>`。
- B 组（八上 5、八下 5、九下 3）修复 40 处：13 页删免责句；《直线与角》→七上第 1/4 章；前置册次错（实数七下第 6 章、因式分解七下第 8 章、配方本页才学）修正；13.2 反例改为「平行线内错角相等却非对顶角」；14 章「只能依靠平行线或等腰三角形」删去后置的等腰；15.1 坐标对称归第 11 章；19 FAQ「任意多边形外角和」改「凸多边形」；24.4 切线反例改为真反例（漏「经过半径外端」）；26 前置改为分数约分基础。
- 配图 23 张：7 张无问题、16 张修复 29 处。主要修：树状图第二层 正/反 标反；全等图两三角形不等大；相似三角形高比与底比不一致；外角弧未扫到 CA；圆周角角弧反向；条形图跑步柱高与 7 人不符；三视图虚线穿字；二次函数/反比例/一次函数标注越界或被曲线穿字。2 张留结构疑点（平行四边形等长刻线含义、余补角图冗余零长度线）。
- 主控补挂 9 个已登记概念并同步总账：倒数、线段的中点、频数与频率、三线八角、黄金分割、角角边、分母有理化、极差/标准差、切线长定理。
- 门禁（源级）：validate 1157 页 5 errors（旧 dist 的 llms.txt/redirect，重建后消除）、74 warnings（全部既有）；26 新页全部 E0 W0。
- 待核疑点已核（2026-12-11）：①七下 8.1 确认含零指数幂与负整数指数幂（沪科 2024 七下 8.1.3 同底数幂的除法第 2 课时），正文无需改；②4.5「角的比较与补（余）角」、8.3「完全平方公式与平方差公式」的节名与先后均正确，无需改；③10.1 不含三线八角，2024 版三线八角在 **10.2.2**，已把正文、小节表、summary 从 10.1 移到 10.2。
- 留疑点：需主控裁决 3 条（九上 21.3 是否加「一元二次不等式属拓展」学段注、七下 7 学习建议句是否删、七上 1「绝对值永远非负」措辞）。
