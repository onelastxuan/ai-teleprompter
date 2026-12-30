# Boss Intern 提词器

面向模拟面试、技术复盘和演讲练习。支持文字追问、语音转写、截图问答、简答与深入讲解、手动或定时翻页。

## Windows 免安装版

[下载 Windows x64 整合包](https://github.com/onelastxuan/ai-teleprompter/releases/latest/download/Boss-Intern-Win64.zip)

1. 完整解压到单独的文件夹，双击 Boss Intern 提词器.exe。请保留同目录下的运行文件。
2. 选择千问、DeepSeek、OpenAI 或自定义接口。核对接口地址、模型名后粘贴自己的 API Key。使用百炼专属工作空间时，请填写控制台提供的兼容接口根地址。
3. 点击“进入提词器”，选择回答模式和翻页时间，开始练习。更换服务请退出后重开。

## 语音、截图与练习材料

- 文字接口需支持 OpenAI 兼容的流式 Chat Completions。地址一般以 /v1 结尾。模型可用性取决于账号。
- 展开“语音与截图模型”可修改模型名，留空关闭。DeepSeek 预设仅文字。语音使用百炼音频输入或兼容 /audio/transcriptions 的接口。截图需要支持图片输入的模型。三个功能共用所选地址和密钥。
- 可选。将 context.example.txt 复制为 context.txt，放在程序旁边，填写真实的练习材料并保存为 UTF-8。每次开始会话时读取。

## 隐私与费用

密钥只在本次运行时使用。练习材料、问题、启用的音频和提交的截图按功能发送至所选服务，可能产生费用。仅使用可信接口，先取得参与者同意并遵守使用场景的规则。历史记录和偏好保存在本机。转发时请分享原始压缩包，避免附带自己的资料。

## 源码与许可

[GitHub 仓库](https://github.com/onelastxuan/ai-teleprompter) 提供源码。Windows x64 上安装 Node.js 22 或更高版本后执行 npm ci、npm start。测试使用 npm test，构建使用 npm run portable，输出到 dist/Boss-Intern，构建前请确保该目录不存在。

基于 [sohzm/cheating-daddy](https://github.com/sohzm/cheating-daddy) 1.0.7 修改，沿用 GPL-3.0 许可。修改包括自选 API、中文练习提示、语音和截图模型、翻页控制及免安装构建。保留原项目和第三方资源许可。
