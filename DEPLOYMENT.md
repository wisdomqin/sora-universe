# Sora Universe 部署指南

## 部署架构
- **前端**: Vercel (免费)
- **后端**: Railway (免费额度)
- **数据库**: Railway Redis (免费)

---

## 第一步：部署后端到 Railway

### 1. 注册 Railway 账号
访问 https://railway.app 并注册账号（支持 GitHub 登录）

### 2. 创建新项目
1. 点击 "New Project"
2. 选择 "Deploy from GitHub repo"（需要先连接 GitHub）
3. 或选择 "Empty Project" 然后上传代码

### 3. 添加 Redis 服务
1. 在项目中点击 "+ New"
2. 选择 "Database" -> "Add Redis"
3. Railway 会自动创建 Redis 实例并提供 `REDIS_URL` 环境变量

### 4. 部署后端代码
1. 点击 "+ New" -> "GitHub Repo"
2. 选择 `sora-universe` 仓库
3. Railway 会自动检测到 `server` 目录
4. 设置 Root Directory 为 `server`

### 5. 配置环境变量
在 Railway 项目的 Variables 标签中添加：

```
PORT=3001
REDIS_URL=${{Redis.REDIS_URL}}  # Railway 自动注入
OPENAI_API_KEY=sk-ssimXYUgTg1zW21Cf1jL532KaQ9fXPPYaun9DPcuAtR7oDHF
OPENAI_BASE_URL=https://api.whatai.cc
```

### 6. 获取后端 URL
部署成功后，Railway 会提供一个公网地址，格式如：
```
https://your-app-name.railway.app
```

**复制这个 URL，稍后配置前端时需要用到！**

---

## 第二步：部署前端到 Vercel

### 1. 注册 Vercel 账号
访问 https://vercel.com 并注册账号（支持 GitHub 登录）

### 2. 导入项目
1. 点击 "Add New..." -> "Project"
2. 选择 "Import Git Repository"
3. 选择你的 `sora-universe` 仓库
4. 点击 "Import"

### 3. 配置项目设置
在项目配置页面：

**Root Directory**: 选择 `client`

**Build Settings**:
- Framework Preset: `Vite`
- Build Command: `npm run build`
- Output Directory: `dist`

**Environment Variables**:
添加环境变量：
```
VITE_API_URL=https://your-app-name.railway.app
```
⚠️ **重要**: 将上面的 URL 替换为第一步中获取的 Railway 后端地址！

### 4. 部署
点击 "Deploy" 按钮，Vercel 会自动构建并部署你的前端应用。

### 5. 获取前端 URL
部署成功后，Vercel 会提供一个公网地址，格式如：
```
https://your-app-name.vercel.app
```

---

## 第三步：配置 CORS（重要！）

后端需要允许前端域名访问。

### 修改 server/src/index.ts

找到 CORS 配置部分，添加你的 Vercel 域名：

```typescript
app.use(cors({
  origin: [
    'http://localhost:5173',
    'https://your-app-name.vercel.app'  // 添加这一行
  ],
  credentials: true
}));
```

提交代码后，Railway 会自动重新部署。

---

## 第四步：测试

1. 访问你的 Vercel 前端地址
2. 尝试创建一个新对象
3. 检查是否能正常生成视频

---

## 常见问题

### Q: Railway 显示 "Build Failed"
**A**: 检查以下几点：
1. 确保 `server/package.json` 中有 `build` 和 `start` 脚本
2. 确保所有依赖都在 `dependencies` 中（不是 `devDependencies`）
3. 查看 Railway 的构建日志，找到具体错误

### Q: 前端无法连接后端
**A**: 检查：
1. Vercel 环境变量中的 `VITE_API_URL` 是否正确
2. Railway 后端服务是否正常运行
3. 浏览器控制台是否有 CORS 错误

### Q: Redis 连接失败
**A**: 确保：
1. Railway 中已添加 Redis 数据库
2. 环境变量 `REDIS_URL` 已正确配置
3. 后端代码中 Redis 连接使用了环境变量

### Q: 视频生成后无法显示
**A**: 检查：
1. Railway 是否有足够的存储空间（免费版有限制）
2. 考虑使用云存储服务（如 AWS S3）来存储生成的视频

---

## 更新部署

### 更新后端
提交代码到 GitHub，Railway 会自动检测并重新部署。

### 更新前端
提交代码到 GitHub，Vercel 会自动检测并重新部署。

### 手动触发部署
- **Railway**: 在项目页面点击 "Redeploy"
- **Vercel**: 在项目页面点击 "Redeploy"

---

## 成本预估

### Railway (后端 + Redis)
- 免费额度: $5/月
- 通常够小型项目使用
- 超出后按使用量计费

### Vercel (前端)
- 免费额度: 100GB 带宽/月
- 无限项目和部署
- 通常够个人项目使用

---

## 下一步优化

1. **使用云存储**: 将生成的视频存储到 AWS S3 或 Cloudflare R2
2. **添加 CDN**: 加速视频加载
3. **监控服务**: 添加 Sentry 进行错误监控
4. **性能优化**: 添加缓存和负载均衡
5. **自定义域名**: 在 Vercel 中绑定自己的域名

---

## 需要帮助？

如果遇到问题，可以查看：
- Railway 文档: https://docs.railway.app
- Vercel 文档: https://vercel.com/docs
- 或在 GitHub Issues 中提问
