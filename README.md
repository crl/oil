# 米果与风之原野

[播放米果全片](outputs/Miguo-Full-Process.mp4) ｜ [逐镜对照](outputs/逐镜对照.html) ｜ [进入三维场景](dist/index.html) ｜ [查看全部镜头](outputs/film/all.jpg)

全片 56.65 秒，1920 × 1080，60 帧/秒，共 3399 帧。按用户提供的 Andy 短片顺序，以三年级的米果重新演绎。片中把建模、材质、光照和粒子生成过程都做成了动画。全片的三维画面由本工程绘制。原片画面只出现在对照材料中。

## 如何看

1. 直接播放 [Miguo-Full-Process.mp4](outputs/Miguo-Full-Process.mp4) 可以听原声。也可以在 [分段](outputs/分段/) 里按章节播放。
2. 用浏览器打开 [逐镜对照.html](outputs/逐镜对照.html)。选择 56 个节点中的任意一个，再点「单镜循环」。在「滑动」下直接拖动画面，也可以用「叠化」看镜头和动作是否对齐。按左右方向键逐帧查看。
3. 对照页读取同目录下的 [Miguo-Comparison.mp4](outputs/Miguo-Comparison.mp4)。对照视频把两侧画面编码在同一帧，左侧原片，右侧米果，各为 960 × 540。查看米果的全尺寸画面时，点右上角「看米果全片」。
4. [dist/index.html](dist/index.html) 是完整的离线 WebGL 2 场景。模型、着色器、代码纹理和原声音轨已经内嵌，可单独复制。默认进入完整流程，浏览器首次播放静音，按 M 开原声。启用系统的减少动态效果时，页面会停在首帧。

## 镜头索引

| 时间（秒） | 节点 | 章节 | 主要实现 |
|---|---|---|---|
| 0.00–5.65 | 01–07 | [代码成景](outputs/分段/01-代码成景.mp4) | 环形代码墙、金色光圈、地块、字符沿树枝汇流和分层上色 |
| 5.65–16.05 | 08–16 | [树木](outputs/分段/02-树木.mp4) | 树干截面、11 个椭球、1500 张叶片、木纹和日照向量 |
| 16.05–24.00 | 17–24 | [草叶](outputs/分段/03-草叶.mp4) | 顶点、二次弯曲、黄金角、网格和 11000 簇近景草 |
| 24.00–30.05 | 25–32 | [地面](outputs/分段/04-地面.mp4) | 随机数、插值、缩放、色带、双落点沙土扩散 |
| 30.05–39.75 | 33–40 | [岩石](outputs/分段/05-岩石.mp4) | 组合体块、三向贴图投影、切面、碎屑、七点混色和苔藓 |
| 39.75–46.00 | 41–46 | [粒子](outputs/分段/06-粒子.mp4) | 植物光柱、冻结、速度、阻力、轨迹和寿命 |
| 46.00–52.00 | 47–52 | [还原草原](outputs/分段/07-还原草原.mp4) | 树木生长、扩散的代码环、地面、森林和天空重新着色 |
| 52.00–56.65 | 53–56 | [米果](outputs/分段/08-米果.mp4) | 推近、捧花、抛出花瓣、收手与眨眼 |

[镜头时间表](outputs/镜头时间表.csv) 从第 1 帧开始计数，首帧、末帧都包含在该镜头内。程序内部从第 0 帧开始。56 个节点是为调节和核对动画划分的动作段落。原片中不少动作处于同一段连续运镜之中。

## 播放和互动

| 场景 | 操作 |
|---|---|
| 全片 | 空格或 K 播放、暂停。M 开关原声。F 全屏。R 从头播放。H 隐藏或恢复控件 |
| 定位 | C 展开目录，1 到 8 跳章节，左右方括号切换节点。播放时左右键跳 2 秒，暂停时逐帧移动。逗号、句号可直接逐帧查看。相机按钮保存当前帧的 PNG |
| 进入互动 | 拖动转动视角，滚轮或双指缩放，点画面让米果挥手。WASD 或方向键移动，R 回到起点 |
| 互动调节 | 空格重施魔法。C 打开代码面板，调节挥手幅度、草地风力和星光数量。P 或「完整流程」回到主片 |

互动场景有自己的自由镜头和短施法动画。电影镜头、逐帧演示及其时间轴都在 [src/film](src/film/) 中。画面里显示的 `trees.ts`、`main.go` 等文件名、行号和短代码片段沿用参考视频的演示内容。本项目实际运行的是 JavaScript 和 GLSL。

## 从哪里改

- [track.js](src/film/track.js) 管理相机、章节、节点和时间。修改坐标标注前先看 [cues.js](src/film/cues.js) 的逐帧参数。
- [director.js](src/film/director.js) 调度人物、景物、深度和字形合成。[letter-flow.js](src/letter-flow.js) 处理飞字，[transition.js](src/film/transition.js) 管理两次场景变换。
- [trees.js](src/film/trees.js)、[grass.js](src/film/grass.js)、[land.js](src/film/land.js)、[stone.js](src/film/stone.js) 和 [sparks.js](src/film/sparks.js) 分别生成树、草、地面、石头和粒子。
- [miguo.js](src/miguo.js) 处理角色比例、服装、头发和表情。[actor.js](src/film/actor.js) 控制手臂、法杖和捧花动作。
- [Miguo.glb](outputs/Miguo.glb) 是带骨骼、表情和内嵌贴图的独立模型。它保留静态休息姿势，动作由程序驱动。模型可从[正面](outputs/avatar-front.png)、[侧面](outputs/avatar-profile.png)、[背面](outputs/avatar-back.png)核对。外部查看器的灯光可能使颜色略有不同。
- [anime-meadow](skills/anime-meadow/SKILL.md) 是为本工程整理的可复用 Skill，包含模型检查脚本与逐镜制作步骤。单独的 [Skill 压缩包](outputs/anime-meadow.zip) 不含运行时和美术资源。播放或修改本项目无需安装 Skill。

## 重新构建

使用 Node.js 22 或更新版本。终端进入工程目录，运行 `npm ci` 安装依赖，运行 `npm run build` 生成单页。运行 `npm run dev` 在 [127.0.0.1:5197](http://127.0.0.1:5197/) 预览。修改代码后重新构建并刷新页面。可在地址后加 `?t=1.87&pause` 定位并暂停，或加 `?free` 直接打开互动模式。

导出和浏览器测试使用本机 Chrome。环境变量 `CHROME` 可以指定可执行文件。视频处理需要 FFmpeg、ffprobe、libx264 和 AAC 编码器。生成并排对照需要 drawtext 支持。对照页使用的字体路径默认为 macOS 黑体和 Menlo，也可以设置 `CN_FONT` 和 `MONO_FONT`。

| 命令 | 作用 |
|---|---|
| `npm run proof -- 0.9 1.87 11.8 28.82 37.76 48.9 54.7` | 在指定秒数渲染校样到 outputs/film |
| `npm run check` | 检查桌面和手机尺寸、播放控制、截图、声音和跳帧复现 |
| `npm run motion` | 在 1280 × 720 窗口采样各段浏览器刷新率，结果受设备负载影响 |
| `npm run avatar` | 烘焙衣饰和五官的 UV 贴图，导出 GLB 并回读检查三视图 |
| `npm run film` | 依次渲染 3399 帧，将原声和 8 个章节写入主片，并更新镜头时间表 |
| `npm run chapters` | 在各章节关键帧处无损分割画面，单独裁切并编码分段音频。将每帧解码结果与主片核对，生成[校验表](outputs/film/chapter-check.csv) |
| `npm run compare -- "/path/to/reference.mp4"` | 使用用户提供的同一支 1080p60、3399 帧原片重建并排视频、[镜头摘选](outputs/Miguo-Shots.jpg)和完整对照图 |
| `npm run review` 和 `npm run review:check` | 从时间轴生成对照页并测试 56 个节点、滑动分界、叠化、循环及手机显示 |
| `npm run reel` | 另行生成 21 秒、1080p30 的无声互动展示短版 |
| `npm run package` | 使用 Python 3 标准库检查成片、章节、对照页与音轨，生成可复制的 Miguo-Project.zip。压缩包包含 8 支分段，排除依赖目录、草稿和旧版短片 |

只在需要从基础 VRM 重新生成中间网格时运行 `node scripts/pack-avatar.mjs`。该命令使用 FFmpeg，写入 assets/school.glb。米果的定制造型在载入时由代码完成。

## 素材和范围

人物底模使用 pixiv VRoid Project 的 Base_Female，从 [handy.moe](https://handy.moe/3d/base-female/) 获取。[pixiv 的模型许可说明](https://vroid.pixiv.help/hc/en-us/articles/4402614652569) 将基础模型列在 CC0 项下，原始文件也标明 CC0。米果按用户提供的角色设定图和小学三年级的年龄调整头身、脸颊及四肢，保留高丸子头、橙白条纹耳饰、黄绿色上衣、领带白花、狐狸校徽、藏蓝百褶裙和条纹袜。交付文件未包含角色参考照片。

场景表现参考用户提供的 Andy 短片和 [Anime Meadow 项目说明](https://github.com/andrewtdiz/anime-meadow)。当前工程使用 Three.js 和 WebGL 2，Three.js 的 MIT 许可随独立页面保留。原片画面与原声音轨来自用户提供的视频，底模许可仅适用于底模。主片和对照版沿用原声。为便于本地核对，工程包内保留音轨及带原片画面的对照材料，未另附完整原片文件。

本版按参考片画面重建。角色、手绘风材质、镜头曲线、树冠形状和粒子轨迹仍有差异。逐帧分段校验比较的是米果主片与米果分段。
