# Claude Pet 中文优化版 🐱

原项目 [scm1400/claude-pet](https://github.com/scm1400/claude-pet) 的 DeepSeek 适配 + 中文优化版。

## 改动

### 路径修复（5处）
- `process.cwd()` → `projectRoot` / `__dirname` 解析，解决从 D 盘启动报 `Cannot find module 'D:\package.json'` 的问题

### DeepSeek / 第三方 API 适配
- 无 Anthropic OAuth 凭据时自动回退到本地 JSONL 会话文件解析
- 自动创建校准文件 `~/.claude/mama-calibration.json` 映射 token 数到百分比
- Settings 面板 API 连接状态识别 JSONL 数据源为"已连接"

### Token 数据显示
- 对话气泡显示真实 token 消耗量：`[5h: 2.5M | 7d: 18.9M]`
- 宠物状态栏标签显示 token 数：`7d 18.9M` / `5h 2.5M`

### 鼠标粘滞修复
- 主进程增加 5 秒安全超时，防止拖拽后鼠标不释放

## 安装

```bash
# 1. 安装原版 claude-pet
set ELECTRON_MIRROR=https://registry.npmmirror.com/-/binary/electron/
npm install -g claude-pet

# 2. 覆盖修改后的文件
# 找到 claude-pet 安装目录（通常在 D:\Programs\npm-global\node_modules\claude-pet\）
# 将本仓库 dist/ 目录复制到对应位置覆盖
```

## 覆盖文件清单

| 文件 | 修改内容 |
|---|---|
| `dist/main/main/main.js` | process.cwd() 路径修复 + 上下文消息 token 后缀 + 鼠标安全超时 |
| `dist/main/main/tray.js` | 2 处 process.cwd() 路径修复 |
| `dist/main/main/share-card.js` | 2 处 process.cwd() 路径修复 |
| `dist/main/core/usage-tracker.js` | JSONL 兜底（无凭据时） + raw token 返回 |
| `dist/main/core/pet-state-engine.js` | 消息追加 token 统计后缀 + raw token 字段透传 |
| `dist/renderer/assets/index-CYlPuriE.js` | Settings API状态 + 进度条标签 token 显示 |

## 许可证

基于原项目 ISC 协议，修改部分同样 ISC。
