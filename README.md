# 一起拼 (`nb_cvc`)

给 **5–7 岁孩子** 的英语 **CVC 短元音 & Silent E（Magic E）** 专项自然拼读绘本互动应用（姊妹项目：[`idea10_nb_math`](https://github.com/sung1011/idea10_nb_math)「一起算」、[`idea_nb_cn`](https://github.com/sung1011/idea_nb_cn)「一起认」、[`idea6_nb_en_story`](https://github.com/sung1011/idea6_nb_en_story)「星词岛故事库」）。

线上体验（GitHub Pages）：https://sung1011.github.io/nb_cvc/

### 玩法直达链接（发给对方直接进入对应玩法）

- 🚂 拼读滑轨：`https://sung1011.github.io/nb_cvc/?mode=blend`
- 🪄 魔法 E 工坊：`https://sung1011.github.io/nb_cvc/?mode=magic`
- 👂 元音小耳朵：`https://sung1011.github.io/nb_cvc/?mode=vowel`
- 🧩 磁贴拼拼乐：`https://sung1011.github.io/nb_cvc/?mode=build`
- 🎡 音族摩天轮：`https://sung1011.github.io/nb_cvc/?mode=family`
- 🃏 自己读一读：`https://sung1011.github.io/nb_cvc/?mode=read`
- ⭐ 词墙与勋章：`https://sung1011.github.io/nb_cvc/?mode=atlas`

## 核心亮点

- **暖色水粉绘本 × 三色磁贴编码**：辅音（青绿）、短元音（珊瑚橙 + `˘` 微笑弧标）、长元音（紫金发光 + `¯` 长音横线）、Silent E（虚线星光巫师帽 `e`），随孩子熟练度可在家长设置里一键撤除辅助。
- **7 阶段 153 个高频可绘词**：覆盖 5 大短元音家族（Stage 1–5，109 词）+ Silent E 长元音（Stage 6–7，44 词，含 **32 组真实 CVC ↔ CVCe 变身对子**，如 `hop ↔ hope`、`cap ↔ cape`、`kit ↔ kite`、`cub ↔ cube`、`tub ↔ tube`、`pet ↔ Pete`）。全量配原创暖色水粉 WebP 插画。
- **内置 193 条纯正美音离线 MP3 语音包**：含 **31 条独立纯自然拼读音素**（轻读辅音 + 纯正短/长元音，绝不读成字母名）与 **153 条完整词朗读**，断网与 iOS Safari 零延迟秒播。
- **六大专项互动玩法**（顶部书签直切，进度互不覆盖）：
  1. **🚂 拼读滑轨（默认入口）**：手指拖动小火车滑过磁贴依次发单音并合体连读整词。
  2. **🪄 魔法 E 工坊**：放入巫师帽 `e` 触发金色魔法弧线点亮长元音（`hop → hope`）+ 长短元音听辨双题型。
  3. **👂 元音小耳朵**：最小对立词（`hat/hit/hot/hut`、`pan/pen/pin` 等）专项听音辨短元音。
  4. **🧩 磁贴拼拼乐**：听音按序拼出 CVC / CVCe 词，放错温和弹回并发出该字母音引导自纠。
  5. **🎡 音族摩天轮**：拨动首音转轮造同族押韵词 + 双音族泡泡小屋归类（如 `-ap` vs `-ape`）。
  6. **🃏 自己读一读**：先自主看词解码，内置「🎙️ 录下我的声音」跟读回音，再翻牌听示范音对比自查。
- **成长闭环与家长设置（长按齿轮 1 秒防误触）**：7 枚水粉阶段勋章词墙、Leitner 遗忘曲线复习、每日小任务打卡、护眼休息提醒、YQP1 跨设备备份码、同域隔离 `/nb_cvc/` PWA 离线缓存。

## 本地开发与校验

```bash
npm install
npm run dev
npm test
npm run build
```

详见 [产品说明](doc/product.md)。
