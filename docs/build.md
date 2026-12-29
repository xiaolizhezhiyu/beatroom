# 从源码打包红面具版

只想游玩时，直接[下载离线 HTML](https://github.com/xiaolizhezhiyu/beatroom/releases/download/v1.0.0/Beatroom-Red-Mask.html)。克隆仓库后，打开根目录的 `BEATROOM · 热单间.html` 也能进入同一版游戏。不要单独打开 `制作/game.html`，它是构建模板。

## 重新打包

在仓库根目录运行以下命令。需要 Python、Node.js 和可用的 `node` 命令。本次发布在 Windows、Python 3.14 和 Node.js 24 上验证。

```sh
python -m pip install fonttools brotli
python -X utf8 制作/build.py
node 制作/验收/solo-canvas.cjs
```

构建脚本整合角色与舞台代码，检查 JavaScript 语法，再把三首歌、十五条分轨、谱面、动作、歌词和字体打包到根目录的 HTML。测试脚本覆盖 45 张声部谱面，包含长按、双押和判定。

- **修改玩法**　乐手接力、声部挑战和经典四轨分别见 [relay.js](../制作/relay.js)、[solo.js](../制作/solo.js) 和 [play.js](../制作/play.js)。界面布局在 [game.html](../制作/game.html)。
- **修改舞台**　从 [表演整合.py](../制作/表演整合.py)、[角色工程](../制作/角色工程/) 下的 `.base` 和 [制作目录](../制作/) 下的 `.part` 入手。构建时会重写 `stage.js`、`acting.js`、`main.js` 和 `sound.js`。
- **修改歌词**　编辑 [演唱目录](../制作/演唱/) 中的三份「现场字幕」TSV，重新打包时会生成 SRT。项目已包含字体子集。新增字符时需要在 [package_cues.py](../制作/演唱/package_cues.py) 中指定本机 Noto Sans SC 可变字体的路径，默认位置为 `C:/Windows/Fonts/NotoSansSC-VF.ttf`。

打包游戏不需要下载下方的制作工程。项目还保留了一些制作期的测试记录，涉及早期版本、原始参考片或离线渲染环境的脚本需要相应素材才能复现。

## 恢复制作文件

任选需要的 ZIP，直接解压到仓库根目录，保留压缩包内的相对路径。下载后可对照 [SHA256SUMS.txt](https://github.com/xiaolizhezhiyu/beatroom/releases/download/v1.0.0/SHA256SUMS.txt) 验证。

| 文件 | 用途 | 解压位置 |
| --- | --- | --- |
| [Beatroom-Previews.zip](https://github.com/xiaolizhezhiyu/beatroom/releases/download/v1.0.0/Beatroom-Previews.zip) | 三座舞台实机剪辑、黑胶客厅开场和乐手近景 | `实机预览/` |
| [Beatroom-Blender.zip](https://github.com/xiaolizhezhiyu/beatroom/releases/download/v1.0.0/Beatroom-Blender.zip) | 三座舞台、面具转台、黑胶客厅全曲、角色雕刻和后期图层 | `Blender 角色/` 和 `制作/` |
| [Beatroom-Motion.zip](https://github.com/xiaolizhezhiyu/beatroom/releases/download/v1.0.0/Beatroom-Motion.zip) | 姿态、动作与人声频谱中间数据 | `制作/动作/` 和 `制作/演唱/` |
| [Beatroom-Unreal.zip](https://github.com/xiaolizhezhiyu/beatroom/releases/download/v1.0.0/Beatroom-Unreal.zip) | 八个 FBX、贴图、Alembic 动画缓存、音轨和动作曲线 | `虚幻迁移/` |
| [Beatroom-Films.zip](https://github.com/xiaolizhezhiyu/beatroom/releases/download/v1.0.0/Beatroom-Films.zip) | 《谭 Sir》现场版、《数钱的女孩》离线光追版和无字版 | 仓库根目录 |

**工程版本**　Blender 文件在 4.5.3 LTS 中验证。发布副本中的本机用户名已替换，打包在工程内的音轨和贴图保持不变。虚幻迁移包来自舞台扩建前的版本，`manifest.json` 记录了当时的导出源文件摘要。它与发行包中新版舞台的摘要不同。模型与动画缓存已用 Blender 重新导入，虚幻编辑器内的材质、交互和导播仍待完成。详见[导入说明](../虚幻迁移/导入说明.md)。

**素材范围**　仓库保留了已生成的动作轨和谱面。用于逐帧比对的原始参考片、第三方姿态估计权重、旧版影片和本机缓存没有随版本发布。查看 [黑胶客厅制作说明](../制作/黑胶光追/制作说明.md) 了解离线渲染过程。
