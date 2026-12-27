# 一起拼 (`nb_cvc`) 产品说明

面向 **5–7 岁英语启蒙孩子** 的 CVC 与 Silent E 自然拼读专项 Web App。打开即练，无账号、无商店、无计时压力、无挫败惩罚。

## 视觉与色彩编码

- **暖色水粉绘本风**：延续「星词岛故事库」暖沙纸底（`#f4ebda`）、深林墨线（`#2b3c38`）、3D 书页叠层阴影与圆润 `Fredoka` 字母排版，全量 153 个核心词均配有独立暖色水粉插画（`public/art/words/*.webp`）。
- **四色拼读脚手架**（家长可一键开关）：
  - 青绿磁贴：辅音 C
  - 暖珊瑚磁贴 + 底部微笑弧 `˘`：短元音 V
  - 发光紫金磁贴 + 顶部横线 `¯`：被魔法 E 点亮的长元音 V̄
  - 星光虚线紫磁贴 + 巫师帽：不发音的 Silent E

## 7 阶段词库（153 词 / 32 组真实 Silent E 对子）

1. **Stage 1 · Short A**（26 词）：`-at, -ap, -an, -ad, -ag, -am`
2. **Stage 2 · Short I**（24 词）：`-it, -in, -ip, -ig, -id, -im`
3. **Stage 3 · Short O**（23 词）：`-op, -ot, -og, -ob, -od, -ox`
4. **Stage 4 · Short U**（20 词）：`-ug, -un, -ub, -ut, -up, -ud, -um`
5. **Stage 5 · Short E 与易混元音**（16 词）：`-et, -en, -ed, -eg, -eb` + 最小对立词族
6. **Stage 6 · Magic E (`a_e` / `i_e`)**（25 词）：19 组真实对子（`cap↔cape, tap↔tape, kit↔kite, pin↔pine...`）+ 6 个经典长音词（`cake, lake, gate, wave, bike, hive`）
7. **Stage 7 · Magic E (`o_e` / `u_e` / `e_e`)**（19 词）：13 组真实对子（`hop↔hope, not↔note, cub↔cube, tub↔tube, cut↔cute, hug↔huge, pet↔Pete...`）+ 6 个经典长音词（`cone, bone, nose, rose, home, rope`）

## 同域安全与隐私

- 进度仅存于本机 `localStorage`（`nbCvc.v1` / `nbCvc.restClock`），支持 `YQP1:` 跨设备备份码导出与恢复。
- Service Worker（`/nb_cvc/sw.js`）与清缓存逻辑严格限定在 `/nb_cvc/` 路径与 `nbCvc-*` 缓存名，绝不影响同域名下的「一起算」「一起认」「星词岛」。
