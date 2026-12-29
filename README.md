# Tinole 的个人主页

[轨道漫游](https://tinole.site/) · [世界货舱](https://tinole.site/#pixel) · [星落物语](https://game.tinole.site/)

点击旅行者探测器，跟随航天飞机穿过行星与碎石带。滚动页面时，镜头沿着机身移动。第三幕的舱门打开后，选择围着红围巾的小猫，就能抵达星落湖畔。

[![轨道漫游第一幕，蓝色星空中的航天飞机](assets/previews/homepage.jpg)](https://tinole.site/)

## 在本地运行

在仓库根目录执行以下命令。构建只依赖 Python 3 标准库，运行时用到的 Three.js 和模型已随仓库提供。

```sh
python3 work/flight/study/build.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory outputs
```

- [个人主页预览](http://127.0.0.1:8000/tinole-render-study.html) 内嵌了模型和着色器。加载结束后点击探测器或按 Enter，滚动或使用方向键切换场景。
- [本地像素游戏](http://127.0.0.1:8000/tinole.site/) 使用构建时生成的湖畔过场样式。主页里的游戏入口仍指向线上站点，调试游戏时请直接打开这个本地链接。

发布版入口在 `outputs/tinole-orbit/index.html`。静态服务器需将 `files.txt` 列出的带哈希资源映射到 `/orbit/` 下。

## 星落物语

湖畔的猫、月亮和湖面都可以互动。你可以钓鱼、接住流星、和回声猫一起解谜，或潜入湖底探索。

[![星落物语，星空下的湖泊与红围巾小猫](assets/previews/pixel.jpg)](https://game.tinole.site/)

## 项目导航

| 目录 | 内容 |
| --- | --- |
| [work/flight/study](work/flight/study) | 主页入口、镜头轨迹、世界货舱、交互与 GLSL 着色器 |
| [work/flight/glitch-study](work/flight/glitch-study) | 货舱世界的故障特效 |
| [outputs/tinole-home](outputs/tinole-home) | 航天飞机渲染代码、模型、标志和 Three.js |
| [outputs/tinole.site](outputs/tinole.site) | 像素游戏源码、场景图层与音效 |
| [assets/blender](assets/blender) | 星落湖畔的可编辑 Blender 工程 |

网页直接使用 [starlake.js](work/flight/study/starlake.js) 生成像素岛和动画。用 Node.js 22.12 或更高版本可以导出模型分层数据，并检查四种视口下流星开始消失时与月亮的间距。

```sh
node work/flight/study/verification/starlake/export.cjs
node work/flight/study/verification/starlake/check-exit.mjs
```

完成页面构建后，如果本机已安装 Chrome 和 Playwright，还可以运行 `node work/flight/study/verification/starlake/smoke.cjs`，检查桌面和手机布局下的模型选择、进入游戏和返回货舱流程。

## 素材与许可

- 航天飞机基于 NASA 模型，已调整分件并压缩。[旅行者探测器](https://science.nasa.gov/3d-resources/voyager-probe-b/) 来自 NASA Visualization Technology Applications and Development (VTAD)，已压缩并重新着色。
- [木星云图](https://esahubble.org/images/heic1914b/) 由 NASA, ESA, A. Simon (Goddard Space Flight Center), and M.H. Wong (University of California, Berkeley) 提供，使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。页面对原图进行了裁切、缩放和调色，并加入球面投影、云层动画与抖色。
- 土星环采用 NASA/JPL/Space Science Institute 的 Cassini PIA11142 亮度剖面。岩石来自 Poly Haven 的 Moon Rock 02、03、04，已简化材质并打包。详见[原始素材与许可](work/orbit-background-assets/SOURCES.md)。可选的 `clouds.py` 重建脚本需要按该清单另备原始素材，并安装 NumPy 和 Pillow。
- [Three.js](outputs/tinole-home/vendor/LICENSE) 和 [Niccolò Fanton 的抖色效果](work/flight/study/dithering.LICENSE) 保留各自的 MIT 许可声明。
