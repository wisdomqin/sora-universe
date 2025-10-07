# Quick Setup Guide

## 1. 配置 OpenAI API Key

编辑 `config.yaml`，填入你的 OpenAI API key：

```yaml
openai:
  apiKey: "sk-xxx" # 替换为你的真实 key
```

## 2. 启动依赖服务

### MongoDB
```bash
# macOS
brew services start mongodb-community

# 或手动启动
mongod --dbpath /usr/local/var/mongodb
```

### Redis
```bash
# macOS
brew services start redis

# 或手动启动
redis-server
```

## 3. 安装项目依赖

### 后端
```bash
cd server
npm install
```

### 前端
```bash
cd client
npm install
```

## 4. 启动应用

打开两个终端窗口：

### 终端 1 - 启动后端
```bash
cd server
npm run dev
```

### 终端 2 - 启动前端
```bash
cd client
npm run dev
```

## 5. 访问应用

打开浏览器访问：http://localhost:5173

## 使用说明

1. **创建对象**：
   - 点击地图空白格子
   - 右侧抽屉自动打开
   - 点击左上角的 **+** 按钮
   - 输入 prompt（例如："一把发光的魔法剑"）
   - 点击 Create
   - 等待 Sora2 生成（会显示黄色占位符）

2. **放置已有对象**：
   - 点击地图空白格子
   - 在右侧抽屉中点击任意已创建的对象
   - 对象立即出现在地图上

3. **管理对象**：
   - 点击地图上的对象选中它
   - 底部会出现控制面板
   - **Copy**：复制该对象
   - **Delete**：删除该对象

4. **导航**：
   - 拖拽地图进行平移

## 故障排除

### FFmpeg 未安装
```bash
brew install ffmpeg
```

### MongoDB 连接失败
确认 MongoDB 正在运行：
```bash
brew services list | grep mongodb
```

### Redis 连接失败
确认 Redis 正在运行：
```bash
brew services list | grep redis
```

### 端口被占用
- 前端默认端口：5173
- 后端默认端口：3001
- 如需修改，编辑 `config.yaml` 中的 `server.port`
