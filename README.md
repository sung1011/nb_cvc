# 一起拼 (`nb_cvc`)

给 **5–7 岁孩子** 的英语 **CVC 短元音 & Silent E（Magic E）** 专项自然拼读绘本互动应用（姊妹项目：[`idea10_nb_math`](https://github.com/sung1011/idea10_nb_math)「一起算」、[`idea_nb_cn`](https://github.com/sung1011/idea_nb_cn)「一起认」、[`idea6_nb_en_story`](https://github.com/sung1011/idea6_nb_en_story)「星词岛故事库」）。

线上体验（GitHub Pages）：https://sung1011.github.io/nb_cvc/

### 4 步学习主线直达链接（发给对方直达对应步骤）

- ① 🚂 拼读入门：`https://sung1011.github.io/nb_cvc/?mode=blend`
- ② 🪄 魔法 E：`https://sung1011.github.io/nb_cvc/?mode=magic`
- ③ 🧩 听音拼词：`https://sung1011.github.io/nb_cvc/?mode=spell`
- ④ 🃏 开口自读：`https://sung1011.github.io/nb_cvc/?mode=read`
- ⭐ 词墙与勋章：`https://sung1011.github.io/nb_cvc/?mode=atlas`

> 兼容旧链接：`?mode=vowel`、`?mode=build` 自动跳转至 `③ 听音拼词`，`?mode=family` 自动跳转至 `① 拼读入门`。

## 核心亮点

- **蓝天云朵极简风（Nordic Sky Play）× 自然词形字母块**：柔和天蓝云朵底、纯白无描边浮卡、透明羽化水粉贴纸；字母块统一深墨色贴近真实英文绘本，仅以轻柔元音底弧与长短音标（`˘ / ¯`）做温和提示，避免高反差撞色割裂词形。
- **7 阶段 153 个可绘高频词（核心 / 进阶分级）**：默认精选 **121 个日常核心高频词**（含 20 组经典 CVC ↔ CVCe 对子，如 `hop ↔ hope`、`cap ↔ cape`、`kit ↔ kite`、`cub ↔ cube`、`pet ↔ Pete`），家长设置可一键开启全部 153 词（含 32 组魔法 E 对子）。
- **内置 193 条纯正美音离线 MP3 语音包**：含 **31 条经 RMS/ZCR 声学包络精修的独立音素**（轻读辅音 + 纯正短/长元音，均衡响度）与 **153 条完整词朗读**，断网与 iOS Safari 零延迟秒播。
- **清晰有序的 4 步递进主线**（从左到右逐步进阶，每轮结课引导「下一步」）：
  1. **① 🚂 拼读入门**：手指拖动小火车滑过字母块连读，揭晓云朵盲盒贴纸，并顺带听同韵脚押韵家族词。
  2. **② 🪄 魔法 E**：拖入或轻点静音魔法 `e` 触发金色弧线变身（`hop → hope`）+ 无图透听辨长短元音。
  3. **③ 🧩 听音拼词**：前半轮听音补中间元音（附最小对立词对比），后半轮进阶磁贴拼完整单词（按目标词上下文发音）。
  4. **④ 🃏 开口自读**：先自主看词解码并支持「🎙️ 录下我的声音」跟读回音，再翻牌听示范音对比自查。
- **成长闭环与家长设置（长按齿轮 1 秒防误触）**：7 枚阶段勋章词墙与解锁庆祝弹窗、6 维元音/魔法 E 正确率诊断与一键专练、Leitner 遗忘曲线复习、单行折叠每日任务、护眼休息提醒、YQP1 跨设备备份码与同域隔离 `/nb_cvc/` PWA 离线缓存。

## 本地开发与校验

```bash
npm install
npm run dev
npm test
npm run build
```

详见 [产品说明](doc/product.md)。
