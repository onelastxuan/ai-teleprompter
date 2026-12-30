# AI 提词器 · 千问版

用于模拟面试、演讲练习和技术复盘。支持中文语音识别、文字追问、截图提问、技术详解与简答，支持手动翻页或每 15 / 30 秒自动翻页。

## Windows 快速开始

1. 安装 [Node.js 22 或更高版本](https://nodejs.org/)，下载本仓库源码并解压。
2. 可选。把 context.example.txt 复制成 context.txt，填写自己的练习材料。留空也能使用。
3. 双击 Start.cmd。首次运行会联网安装依赖。按提示输入自己的百炼 API Key，输入时不显示字符。也可以预先设置 DASHSCOPE_API_KEY。
4. 选模型、回答模式和翻页时间，开始练习。默认用 Qwen-Plus，其他选项取决于账号开通情况。修改材料后请重新开始会话。

默认请求 https://dashscope.aliyuncs.com/compatible-mode/v1 。使用百炼工作空间专属地址时，将 DASHSCOPE_BASE_URL 设为控制台提供的 HTTPS 兼容接口根地址，以 /compatible-mode/v1 结尾。

## 数据与费用

上下文、问题、捕获的音频和提交的截图会按功能发送到百炼，可能产生费用。请先获得参与者许可，避免提交敏感资料，遵守所在场景的使用规则。历史记录和偏好保存在本机。不要把密钥、个人简历和会话记录提交到仓库。

## 开发与许可

在项目目录运行 npm install，再运行 npm start。运行 npm test 检查接口地址和上下文读取逻辑。Windows 为主要使用环境，未打包 macOS 音频辅助程序。

本项目基于 [sohzm/cheating-daddy](https://github.com/sohzm/cheating-daddy) 1.0.7 修改，沿用 [GPL-3.0](LICENSE)。本次修改包括百炼接口、中文练习提示、回答模式、翻页控制和自备密钥启动。保留原项目及第三方资源的署名与许可。
