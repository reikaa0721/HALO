# HALO · 环形世界

[进入殖民地](https://halo-ringworld.vercel.app/)（Vercel Hobby）

一款原创浏览器太空殖民地模拟。玩家接管绕开普勒-186f 运行的 HALO-01，在十二个扇区内管理供电、净水、食品、合金、住房与生态。环体、行星、星野、交通载具及音效均由程序实时生成。

## 如何游玩

- **选扇区并建造**。点击三维环体或编号导航，选择蓝图并部署。设施最多升至三级，可拆除并回收部分合金。
- **维持资源平衡**。资源栏显示每日预计净流量。耀斑降低太阳能产量，低湿区降低净水产量。电力或水不足会影响生产，工业污染会压低生态，生态下滑会减少农场收成。
- **达成自治**。人口达到 100、生态达到 85%、士气达到 80%，并维持供应 5 个轨道日。达成后可继续经营。人口或生态若连续 4 日跌至 18 人或 15% 及以下，任务结束。
- **控制与存档**。拖动旋转，鼠标滚轮或双指捏合缩放。使用能网、生态图层检查设施分布。数字键 1–6 选择蓝图，空格暂停或恢复。右上角可开启合成音效、查看日志与指南。进度保存在当前浏览器中。

## 本地运行

需要 Node.js 22.12+（推荐 24 LTS）和 npm。

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Vite 构建输出位于 `dist/`。Vercel 项目设置使用 Vite 预设，构建命令为 `npm run build`，输出目录为 `dist`。站点全部在浏览器中运行，存档使用 `localStorage`。三维视图使用 WebGL 2，无法开启时可用扇区导航继续游戏。

## 技术与素材

- Three.js 渲染程序化环体与行星着色器，Web Audio 合成环境声和事件音效。
- 界面图标来自 [Lucide](https://lucide.dev/license)（ISC / MIT）。本地字库 Barlow Condensed 和 Space Mono 使用 [SIL Open Font License](https://openfontlicense.org/)。
- 无外部图片、音频素材、数据库或付费 API。部署使用 Vercel Hobby。
