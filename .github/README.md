# 米果与风之原野

一面代码墙在米果身后散开。字符沿树干向上流动，枝叶逐层上色，草地、岩石和光点从脚下铺开。这段 Three.js 短片把场景的制作过程也拍进了镜头。

[下载全片](https://github.com/crl/oil/releases/download/v1.0.0/Miguo-Full-Process.mp4) · [并排对照](https://github.com/crl/oil/releases/download/v1.0.0/Miguo-Comparison.mp4) · [完整离线工程](https://github.com/crl/oil/releases/download/v1.0.0/Miguo-Project.zip) · [56 个镜头一览](../outputs/film/all.jpg)

![米果举起法杖，花瓣和星光从草地上升起](cover.jpg)

**56.65 秒 · 1920 × 1080 · 60 帧/秒 · 8 个章节**

## 观看和互动

- **看成片**　下载上方的全片 MP4。并排对照版左边是参考视频，右边是米果版。
- **看三维场景**　下载仓库或离线工程，用支持 WebGL 2 的浏览器打开 `dist/index.html`。按空格暂停，按 M 打开原声，按 C 选章节。点击「进入互动」后可拖动视角、移动米果、重施魔法。
- **逐镜检查**　解压完整离线工程，打开 `Miguo/outputs/逐镜对照.html`。可切换滑动与叠化、循环单个镜头，或用方向键逐帧查看。8 支分段视频在 `Miguo/outputs/分段/`。

Git 仓库包含源码、模型、独立网页和检查报告。视频保存在 [v1.0.0 发布页](https://github.com/crl/oil/releases/tag/v1.0.0)。使用 Git 克隆后，可在项目根目录用已登录的 GitHub CLI 补齐对照页所需的两支视频。

```sh
gh release download v1.0.0 --repo crl/oil --pattern '*.mp4' --dir outputs --skip-existing
```

## 修改工程

使用 Node.js 22 或更高版本。运行下列命令，然后打开 <http://127.0.0.1:5197/>。

```sh
npm ci
npm run dev
```

| 入口 | 内容 |
|---|---|
| [时间轴](../src/film/track.js) · [镜头调度](../src/film/director.js) | 章节、相机、动作和着色顺序 |
| [飞字](../src/letter-flow.js) · [转场](../src/film/transition.js) | 字符汇聚、地面扩散与场景显形 |
| [米果造型](../src/miguo.js) · [骨骼动作](../src/film/actor.js) · [独立模型](../outputs/Miguo.glb) | 人物比例、服饰贴图、表情与动作 |
| [镜头时间表](../outputs/镜头时间表.csv) · [分段校验](../outputs/film/chapter-check.csv) | 56 个镜头区间与分段视频的逐帧核对结果 |
| [制作 Skill](../skills/anime-meadow/SKILL.md) · [离线手册](../README.md) | 制作流程、快捷键、导出命令和素材说明。手册中的视频链接供完整离线工程使用 |

底模来自 pixiv VRoid Project。参考画面和原声来自用户提供的短片。底模许可仅适用于底模，详见[素材说明](../README.md#素材和范围)。
