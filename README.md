# AutumnMark · 秋笺官网

GitHub Pages 发布本分支根目录的静态 HTML、CSS 和 JavaScript。在本目录运行 `python -m http.server 4173`，即可在浏览器访问 `http://localhost:4173/` 预览。

## 首页示例与截图

[《雾岭山脊 · 踏秋观测手记》](assets/ridge-notes.md) 是首页提供下载的单文件示例，包含顶置多选项卡、内嵌海拔剖面图、折叠块、内嵌 Excalidraw 手绘图与增强代码块。特性卡片复用其中的[海拔剖面图](assets/ridge-profile.webp)和[手绘草图](assets/ridge-drawing.webp)。

图库的可视化编辑（松风明月）、手绘与代码、源码模式和深色主题（暮紫日记）四张截图均实拍自最新版 Windows 桌面端 AutumnMark（2x Retina 无损 WebP），尺寸为 2640 × 1640。更新时同步检查首页替代文字、尺寸、分享图，以及主仓库 `README.md` 与 `docs/examples/ridge-notes.md`。

## 安装包

下载区优先从 GitHub Releases 读取最新正式版。当接口暂时不可用时，使用 `release-fallback.json` 中的版本和链接。更新回退文件时，核对同一版本的 Windows x64 安装程序、macOS ARM64 磁盘映像、Linux x64 AppImage 和 `SHA256SUMS.txt`。

国内镜像在安装包的 GitHub 原始链接前加上 `https://<镜像域名>/`。更换镜像时，修改 `index.html` 中 `download-mirrors` 模板的 `data-host` 和按钮名称，并验证三个平台都能下载。校验文件始终从 GitHub 获取。

## 捐赠与授权说明

首页 `#donate` 区块展示核心免费范围、捐赠解锁功能（文件夹同步、学习卡片与捐赠纪念卡）、档位与换绑条款、激活步骤以及收款二维码。支付宝与微信支付收款码位于 [assets/donation-alipay.jpg](assets/donation-alipay.jpg) 和 [assets/donation-wechat-pay.png](assets/donation-wechat-pay.png)，与桌面端内置收款码保持一致。
