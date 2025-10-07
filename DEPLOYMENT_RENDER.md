# Sora Universe 部署指南 (Render + Upstash + Vercel)

## 🎯 部署架构（完全免费，无需信用卡）
- **前端**: Vercel (免费)
- **后端**: Render (免费)
- **Redis**: Upstash (免费 10K 命令/天)

---

## 第一步：创建 Upstash Redis（免费）

### 1. 注册 Upstash
访问 https://upstash.com 并注册账号（支持 GitHub 登录）

### 2. 创建 Redis 数据库
1. 登录后点击 **"Create Database"**
2. 配置数据库：
   - **Name**: `sora-universe-redis`
   - **Type**: 选择 **Regional**（免费）
   - **Region**: 选择距离你最近的区域（建议选 **US East**）
3. 点击 **"Create"**

### 3. 获取 Redis 连接信息
创建成功后，你会看到数据库详情页面：

1. 找到 **"REST API"** 部分
2. 复制 **"UPSTASH_REDIS_REST_URL"**
3. 复制 **"UPSTASH_REDIS_REST_TOKEN"**

**或者使用 Redis 连接字符串：**
- 切换到 **"Connect"** 标签
- 复制 **"Redis URL"**（格式：`redis://default:xxx@xxx.upstash.io:6379`）

⚠️ **保存好这个 URL，稍后配置后端时需要用到！**

---

## 第二步：部署后端到 Render（免费）

### 1. 注册 Render
访问 https://render.com 并注册账号（支持 GitHub 登录）

### 2. 创建新的 Web Service
1. 点击 **"New +"** -> **"Web Service"**
2. 选择 **"Build and deploy from a Git repository"**
3. 点击 **"Connect account"** 连接你的 GitHub
4. 选择 `sora-universe` 仓库
5. 点击 **"Connect"**

### 3. 配置服务
填写以下信息：

**Basic Settings:**
- **Name**: `sora-universe-server`（或其他你喜欢的名字）
- **Root Directory**: `server`
- **Environment**: `Node`
- **Region**: 选择距离你最近的（建议 **Oregon**）
- **Branch**: `main`（或你的默认分支）

**Build & Deploy:**
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`

**Plan:**
- 选择 **"Free"** 计划

### 4. 配置环境变量
向下滚动到 **"Environment Variables"** 部分，点击 **"Add Environment Variable"**，添加以下变量：

```
PORT=3001

REDIS_URL=redis://default:你的密码@你的主机.upstash.io:6379
（使用第一步中获取的 Upstash Redis URL）

OPENAI_API_KEY=sk-ssimXYUgTg1zW21Cf1jL532KaQ9fXPPYaun9DPcuAtR7oDHF

OPENAI_BASE_URL=https://api.whatai.cc
```

### 5. 部署
点击 **"Create Web Service"**，Render 会开始构建和部署。

⏱️ 首次部署大约需要 5-10 分钟。

### 6. 获取后端 URL
部署成功后，你会看到服务的 URL，格式如：
```
https://sora-universe-server.onrender.com
```

**复制这个 URL，稍后配置前端时需要用到！**

⚠️ **重要提示**：免费版 Render 服务在 15 分钟无活动后会休眠。首次访问可能需要等待 30-60 秒唤醒服务。

---

## 第三步：部署前端到 Vercel（免费）

### 1. 注册 Vercel
访问 https://vercel.com 并注册账号（支持 GitHub 登录）

### 2. 导入项目
1. 点击 **"Add New..."** -> **"Project"**
2. 选择 **"Import Git Repository"**
3. 找到并选择 `sora-universe` 仓库
4. 点击 **"Import"**

### 3. 配置项目
在配置页面填写：

**Framework Preset**: `Vite`

**Root Directory**: 点击 **"Edit"**，选择 `client`

**Build and Output Settings:**
- Build Command: `npm run build`
- Output Directory: `dist`
- Install Command: `npm install`

**Environment Variables:**
点击 **"Add"** 添加环境变量：
```
Key: VITE_API_URL
Value: https://sora-universe-server.onrender.com
```
⚠️ **重要**: 将上面的 URL 替换为第二步中获取的 Render 后端地址！

### 4. 部署
点击 **"Deploy"**，Vercel 会自动构建并部署。

⏱️ 首次部署大约需要 2-3 分钟。

### 5. 获取前端 URL
部署成功后，Vercel 会显示你的应用 URL：
```
https://sora-universe.vercel.app
```
（或类似的自动生成域名）

---

## 第四步：配置 CORS（必须！）

后端需要允许前端域名访问。

### 修改 server/src/index.ts

找到 CORS 配置部分：

```typescript
app.use(cors({
  origin: [
    'http://localhost:5173',
    'https://sora-universe.vercel.app'  // 添加你的 Vercel 域名
  ],
  credentials: true
}));
```

将代码提交到 GitHub，Render 会自动重新部署。

---

## 第五步：测试部署

### 1. 访问前端
打开你的 Vercel 前端地址，例如：
```
https://sora-universe.vercel.app
```

### 2. 等待后端唤醒
⚠️ 由于 Render 免费版会休眠，首次访问可能需要等待 30-60 秒。

### 3. 测试功能
1. 点击右侧的 **"+ New"** 按钮
2. 输入对象名称（例如："一只猫"）
3. 点击创建
4. 等待视频生成（约 2-3 分钟）
5. 生成完成后，对象会出现在右侧列表中

---

## 免费额度说明

### Upstash Redis (免费版)
- ✅ 10,000 命令/天
- ✅ 最大数据库大小: 256 MB
- ✅ 最大命令大小: 1 MB
- ✅ 无休眠
- **够用程度**: 适合个人项目和小型应用

### Render (免费版)
- ✅ 750 小时/月
- ✅ 15 分钟无活动后休眠
- ✅ 512 MB RAM
- ✅ 0.1 CPU
- **够用程度**: 适合展示和小型项目，注意会休眠

### Vercel (免费版)
- ✅ 100 GB 带宽/月
- ✅ 无限部署
- ✅ 无限项目
- ✅ 自动 HTTPS
- **够用程度**: 完全够用，非常适合前端项目

---

## 常见问题

### Q: 后端访问很慢或超时
**A**: Render 免费版在 15 分钟无活动后会休眠。首次访问需要等待 30-60 秒唤醒。

**解决方案**:
1. 使用 UptimeRobot 或 Cron-job.org 每 10 分钟 ping 一次你的后端 URL，防止休眠
2. 升级到 Render 付费版（$7/月）

### Q: Redis 连接失败
**A**: 检查：
1. Upstash Redis URL 是否正确
2. 确保使用了正确的格式：`redis://default:password@host:port`
3. 检查 Render 环境变量是否正确设置

### Q: 前端无法连接后端
**A**: 检查：
1. Vercel 环境变量 `VITE_API_URL` 是否正确
2. Render 后端服务是否正在运行
3. 浏览器控制台是否有 CORS 错误
4. 等待后端从休眠中唤醒（30-60 秒）

### Q: 视频生成后无法显示
**A**: Render 免费版存储空间有限。考虑：
1. 使用云存储（AWS S3、Cloudflare R2）
2. 定期清理旧视频
3. 升级到付费版

### Q: Upstash 免费额度不够用
**A**:
- 免费版提供 10K 命令/天
- 如果不够，可以：
  1. 优化 Redis 使用（减少不必要的查询）
  2. 升级到 Upstash 付费版（$0.2/10K 命令）
  3. 使用其他 Redis 提供商

---

## 防止后端休眠（可选）

### 使用 UptimeRobot（免费）

1. 访问 https://uptimerobot.com 注册
2. 点击 **"Add New Monitor"**
3. 配置：
   - Monitor Type: `HTTP(s)`
   - Friendly Name: `Sora Universe Backend`
   - URL: 你的 Render 后端 URL（如 `https://sora-universe-server.onrender.com`）
   - Monitoring Interval: `5 minutes`（免费版最短）
4. 保存

这样可以防止后端休眠，但会消耗一些流量。

---

## 更新部署

### 更新后端
1. 提交代码到 GitHub
2. Render 会自动检测并重新部署（约 5 分钟）

### 更新前端
1. 提交代码到 GitHub
2. Vercel 会自动检测并重新部署（约 2 分钟）

### 手动触发重新部署
- **Render**: 在服务页面点击 **"Manual Deploy"** -> **"Deploy latest commit"**
- **Vercel**: 在项目页面点击 **"Redeploy"**

---

## 性能优化建议

### 1. 使用 CDN
将生成的视频存储到云存储服务：
- Cloudflare R2（免费 10GB）
- AWS S3（免费 5GB 第一年）
- Backblaze B2（免费 10GB）

### 2. 添加缓存
在后端添加缓存逻辑，减少对 Sora API 的调用。

### 3. 优化视频大小
使用 FFmpeg 压缩视频，减少存储和带宽消耗。

### 4. 监控服务
- 使用 Sentry 监控错误
- 使用 LogRocket 记录用户行为

---

## 升级路径

如果免费版不够用，可以考虑：

### Render 付费版（$7/月）
- ✅ 不休眠
- ✅ 更多 RAM 和 CPU
- ✅ 更好的性能

### Upstash 付费版（按使用量计费）
- ✅ 更多命令配额
- ✅ 更大存储空间

### Vercel Pro（$20/月）
- ✅ 更多带宽
- ✅ 自定义域名
- ✅ 分析工具

---

## 下一步

部署完成后，你可以：

1. ✅ 添加自定义域名（在 Vercel 设置中）
2. ✅ 设置 UptimeRobot 防止后端休眠
3. ✅ 使用云存储服务存储视频
4. ✅ 添加用户认证系统
5. ✅ 优化视频生成速度

---

## 需要帮助？

如果遇到问题：
1. 查看 Render 的部署日志
2. 查看 Vercel 的构建日志
3. 检查浏览器控制台的错误信息
4. 在 GitHub Issues 中提问

祝部署顺利！🎉
