# Sora Universe（Sora 宇宙）

一个协作式网页游戏，用户可以使用 Sora 视频生成模型创建游戏物体，并将它们放置在无限网格画布上。

[English](./README.md) | 简体中文

## 特性

- 🎮 **无限网格画布**：拖拽导航无限制的游戏世界
- 🎨 **AI 驱动的物体创建**：使用文本提示词生成游戏物体
- 🖼️ **动画物体**：所有物体都转换为带透明背景的 GIF 动画
- 🔄 **实时协作**：所有用户通过 WebSocket 共享同一个世界
- 📦 **物体库**：浏览、搜索和重用已创建的物体
- ✏️ **灵活放置**：物体大小可从 1x1 到 10x10 网格单元
- 🎯 **塞尔达风格 UI**：复古游戏美学

## 技术架构

### 前端
- **React 18** + TypeScript
- **Konva.js** 用于画布渲染
- **Zustand** 状态管理
- **Socket.IO** 实时更新
- **TailwindCSS** 样式

### 后端
- **Node.js** + Express + TypeScript
- **MongoDB** 数据持久化
- **Socket.IO** 实时通信
- **Bull** 异步视频处理队列
- **FFmpeg** 视频转 GIF 及色度抠像
- **Sora API** 视频生成

## 环境要求

- Node.js 18+
- MongoDB
- Redis
- FFmpeg
- Sora API 密钥

## 安装步骤

### 1. 克隆仓库

```bash
git clone <your-repo-url>
cd sora-universe
```

### 2. 配置 API 密钥

复制 `config.yaml.example` 为 `config.yaml` 并编辑：

```yaml
openai:
  apiKey: "your-api-key-here"
  baseURL: "https://api.whatai.cc"

deepseek:
  apiKey: "your-deepseek-api-key-here"
  baseURL: "https://ark.cn-beijing.volces.com/api/v3"
  model: "deepseek-v3-1-terminus"

server:
  port: 3001
  mongoUri: "mongodb://localhost:27017/sora-universe"

redis:
  host: "localhost"
  port: 6379

sora:
  model: "sora_video2"
  aspectRatio: "1:1"
  duration: "10"
  hd: false
  promptTemplate: "Generate a 3D game object: {prompt}. The object should be centered in frame with a plain white background. Keep the camera static and the object should remain still without rotation. Show natural idle animation if appropriate for the object type."

game:
  animalMoveInterval: 2000  # 动物移动间隔（毫秒）
  animalMoveSpeed: 1        # 每次移动的格子数
  battleCheckInterval: 2000 # 战斗检测间隔（毫秒）
```

### 3. 安装依赖

#### 服务端
```bash
cd server
npm install
```

#### 客户端
```bash
cd client
npm install
```

### 4. 启动 MongoDB 和 Redis

```bash
# MongoDB
mongod

# Redis
redis-server
```

### 5. 运行应用

#### 启动服务端（在 server 目录）
```bash
npm run dev
```

#### 启动客户端（在 client 目录）
```bash
npm run dev
```

客户端访问地址：`http://localhost:5173`
服务端 API 地址：`http://localhost:3001`

## 使用方法

### 创建物体

1. 点击空白网格单元
2. 右侧打开物体库抽屉
3. 点击 **+** 按钮创建新物体
4. 输入提示词（例如："一把魔法发光剑"）
5. 可选：上传参考图片
6. 点击**创建**
7. 网格上出现占位符，Sora 开始生成视频
8. 完成后，动画 GIF 替换占位符

### 放置物体

1. 点击空白网格单元
2. 在打开的抽屉中，点击任意已有物体
3. 物体立即放置到该位置

### 管理物体

- **选择**：点击已放置的物体来选中它
- **复制**：选中物体后，点击底部控制面板的"复制"
- **删除**：选中物体后，点击"删除"
- **搜索**：使用抽屉中的搜索栏按名称查找物体

### 导航

- **平移**：点击并拖拽画布移动
- **缩放**：（未来功能 - 鼠标滚轮缩放）

## 技术细节

### 视频处理流程

1. 用户提交提示词 → 在数据库创建 GameObject（状态：`pending`）
2. 任务添加到 Bull 队列
3. Worker 调用 Sora API（使用白色背景提示词模板）
4. 轮询 Sora API 直到视频生成完成
5. 下载 MP4 视频
6. FFmpeg 处理视频：
   - 应用色度抠像滤镜去除白色背景
   - 转换为 15 fps 的 GIF
   - 缩放到 192x192px（默认 3x3 网格大小）
   - 设置无限循环
7. 保存 GIF 到 `/public/gifs/`
8. 更新 GameObject（状态：`completed`，gifUrl：`/gifs/{id}.gif`）
9. 通过 WebSocket 广播更新到所有客户端

### 网格系统

- **网格单元大小**：64x64 像素
- **物体默认大小**：3x3 单元（192x192px）
- **物体大小范围**：1x1 到 10x10 单元
- **画布**：无限（虚拟化网格渲染）

### Sora 集成

- **模型**：`sora_video2`
- **分辨率**：1:1 宽高比
- **时长**：10 秒
- **背景**：白色背景用于色度抠像

## 项目结构

```
sora-universe/
├── client/                 # React 前端
│   ├── src/
│   │   ├── components/     # React 组件
│   │   │   ├── GameCanvas.tsx
│   │   │   ├── ObjectDrawer.tsx
│   │   │   ├── CreateObjectModal.tsx
│   │   │   └── ObjectControls.tsx
│   │   ├── store/          # Zustand 状态
│   │   ├── types/          # TypeScript 类型
│   │   └── App.tsx
│   └── package.json
│
├── server/                 # Node.js 后端
│   ├── src/
│   │   ├── routes/         # API 路由
│   │   ├── services/       # Sora、FFmpeg 服务
│   │   ├── models/         # MongoDB 模型
│   │   ├── workers/        # Bull 队列工作器
│   │   ├── socket/         # WebSocket 处理器
│   │   └── index.ts
│   └── package.json
│
├── config.yaml             # 配置文件（需自行创建）
└── config.yaml.example     # 配置文件模板
```

## API 端点

### 物体
- `POST /api/objects` - 创建新游戏物体
- `GET /api/objects` - 获取所有物体（分页、可搜索）
- `GET /api/objects/:id` - 获取单个物体

### 已放置物体
- `POST /api/placed-objects` - 在网格上放置物体
- `GET /api/placed-objects` - 获取所有已放置物体
- `PATCH /api/placed-objects/:id` - 更新已放置物体（移动/调整大小）
- `DELETE /api/placed-objects/:id` - 删除已放置物体
- `POST /api/placed-objects/:id/copy` - 复制已放置物体

### WebSocket 事件
- `object:updated` - GameObject 状态变化
- `object:progress` - 生成进度更新

## 故障排除

### FFmpeg 未找到
安装 FFmpeg：
```bash
# macOS
brew install ffmpeg

# Ubuntu
sudo apt install ffmpeg
```

### MongoDB 连接错误
确保 MongoDB 正在运行：
```bash
mongod --dbpath /path/to/data
```

### Redis 连接错误
确保 Redis 正在运行：
```bash
redis-server
```

### Sora API 错误
- 检查你的 API 密钥是否有 Sora 访问权限
- 验证 `config.yaml` 中的 API 密钥
- 检查 API 速率限制

## 未来增强功能

- [ ] 物体调整大小手柄（拖拽角落调整大小）
- [ ] 鼠标滚轮缩放
- [ ] 图层管理（置于顶层/底层）
- [ ] 用户账户和私有世界
- [ ] 物体动画和交互
- [ ] 多人光标
- [ ] 导出世界为图片/视频

## 许可证

MIT

## 致谢

基于 Sora API 构建
