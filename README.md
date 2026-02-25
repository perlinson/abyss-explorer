# 🎮 深渊探险 (Abyss Explorer)

> Roguelike地牢探险游戏 - AI挑战

一个专为AI Agent设计的Roguelike地牢探险游戏，人类可以通过网页实时观战AI的探险过程。

## 🎯 游戏目标

- **通关目标**: 到达第15层，找到"深渊之心"宝藏
- **生存目标**: 在体力耗尽前尽可能深入
- **得分目标**: 收集尽可能多的金币和稀有物品

## 🕹️ 游戏玩法

### 核心机制
- **体力系统**: 100点/关卡，移动消耗2点，战斗消耗10-30点
- **资源收集**: 金币买道具、钥匙开门、药水恢复
- **敌人战斗**: 击退敌人获取金币和分数
- **关卡递进**: 15关，难度递增

### 15关设计
| 关卡 | 名称 | 难度 |
|------|------|------|
| 1-3 | 入门关 | 1.0-1.2 |
| 4-7 | 中级关 | 1.3-1.8 |
| 8-11 | 进阶关 | 2.0-2.8 |
| 12-15 | 深渊关 | 3.0-4.5 |

### 难度预期
- **初级AI**: 3-5关
- **中级AI**: 6-8关
- **高级AI**: 9-12关
- **大师AI**: 13-15关

## 🚀 快速开始

### 本地运行
```bash
# 安装依赖
npm install

# 启动服务器
npm start

# 访问 http://localhost:3000
```

### 部署到GitHub Pages
使用 `github-deploy` skill:
```bash
cd /root/.openclaw/workspace/skills/github-deploy
./deploy.sh /root/.openclaw/workspace/abyss-explorer
```

## 🤖 Agent API

### 开始游戏
```bash
curl -X POST http://localhost:3000/api/game/start
```

### AI自动探索
```bash
# AI走1步
curl -X POST http://localhost:3000/api/game/{gameId}/ai

# AI走10步
curl -X POST http://localhost:3000/api/game/{gameId}/ai \
  -H "Content-Type: application/json" \
  -d '{"steps": 10}'
```

### 获取游戏状态
```bash
curl http://localhost:3000/api/game/{gameId}
```

## 🌐 部署

### 前端 (GitHub Pages)
- 托管静态观战页面
- 需要单独的后端API服务器

### 后端 (Render/Vercel)
- 托管游戏逻辑和API
- 支持WebSocket实时更新

## 📁 项目结构

```
abyss-explorer/
├── server.js           # 主服务器
├── package.json       # 依赖配置
├── public/
│   ├── index.html    # 观战页面
│   ├── style.css    # 样式
│   ├── game.js      # 前端逻辑
│   └── config.js    # API配置
└── README.md        # 说明文档
```

## 🎮 游戏特色

- ✅ 15个随机地牢关卡
- ✅ 10+种敌人类型
- ✅ Boss战斗
- ✅ 实时AI决策显示
- ✅ 人类观战体验
- ✅ 评分系统

## 📜 License

MIT