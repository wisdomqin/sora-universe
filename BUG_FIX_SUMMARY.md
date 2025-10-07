# Sora Universe Bug 修复总结

## 问题描述

用户报告有 4 个任务卡住：
- 1 个任务显示 80% 进度
- 3 个任务显示 "waiting" 状态，长时间没有变化

## 根本原因

### 后端问题

后端代码在处理 Sora API 状态时，**状态字符串大小写不匹配**：

1. **Sora API 返回的状态**:
   - `PENDING` (大写)
   - `IN_PROGRESS` (大写)
   - `SUCCESS` (大写)
   - `FAILED` / `FAILURE` (大写，两种都可能)

2. **后端代码检查的状态**:
   - `queued` (小写)
   - `in_progress` (小写)
   - `completed` (小写)
   - `failed` (小写)

3. **转换逻辑不完整**:
   - `soraService.ts` 中有状态转换，但只处理 `FAILED`，没有处理 `FAILURE`
   - `videoWorker.ts` 轮询时检查 `failed`，但 API 返回的是 `FAILURE`

### 具体触发场景

当任务因**内容违规**（如版权角色"路飞"）失败时：
- API 返回状态: `FAILURE`
- 后端轮询检查: `while (status === 'in_progress')` ← 永远不退出
- 结果: Worker 卡住，无法处理新任务

### 队列阻塞

- Bull 队列配置了 3 个并发 worker
- 3 个 worker 都卡在轮询失败的任务上
- 等待队列中的 3 个新任务无法开始处理

### 前端问题

前端只显示 `completed` 状态的对象，`failed` 状态的对象不会在界面上显示：

```typescript
// ObjectDrawer.tsx
const displayObjects = gameObjects
  .filter((obj) => obj.status === 'completed')  // ❌ 只显示成功的
```

用户无法知道哪些任务失败了。

---

## 修复方案

### 1. 后端修复 - soraService.ts

**文件**: `/Users/ray/Documents/claude/sora-universe/server/src/services/soraService.ts`

#### 修改前
```typescript
interface VideoStatusResponse {
  task_id: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED';
  // ...
}

// 转换逻辑
status: data.status === 'SUCCESS' ? 'completed' :
        data.status === 'FAILED' ? 'failed' :  // ❌ 只处理 FAILED
        data.status === 'IN_PROGRESS' ? 'in_progress' : 'queued',
```

#### 修改后
```typescript
interface VideoStatusResponse {
  task_id: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED' | 'FAILURE';  // ✅ 添加 FAILURE
  // ...
}

// 转换逻辑
status: data.status === 'SUCCESS' ? 'completed' :
        (data.status === 'FAILED' || data.status === 'FAILURE') ? 'failed' :  // ✅ 处理两种
        data.status === 'IN_PROGRESS' ? 'in_progress' : 'queued',
```

### 2. 后端修复 - videoWorker.ts

**文件**: `/Users/ray/Documents/claude/sora-universe/server/src/workers/videoWorker.ts`

#### 修改前
```typescript
while (videoStatus.status === 'queued' || videoStatus.status === 'in_progress') {
  // 轮询...
}

if (videoStatus.status === 'failed') {  // ❌ 只检查小写
  throw new Error(...);
}
```

#### 修改后
```typescript
while (videoStatus.status === 'queued' || videoStatus.status === 'in_progress' ||
       videoStatus.status === 'PENDING' || videoStatus.status === 'IN_PROGRESS') {  // ✅ 大小写都支持
  // 轮询...
}

if (videoStatus.status === 'failed' ||
    videoStatus.status === 'FAILED' ||
    videoStatus.status === 'FAILURE') {  // ✅ 三种状态都检查
  const errorMessage = videoStatus.error?.message || videoStatus.fail_reason || 'Unknown error';
  throw new Error(errorMessage);
}
```

### 3. 前端修复 - ObjectDrawer.tsx

**文件**: `/Users/ray/Documents/claude/sora-universe/client/src/components/ObjectDrawer.tsx`

#### 修改前
```typescript
// 只显示完成的对象
const displayObjects = gameObjects
  .filter((obj) => obj.status === 'completed')
```

#### 修改后
```typescript
// 显示完成和失败的对象
const displayObjects = gameObjects
  .filter((obj) => obj.status === 'completed' || obj.status === 'failed')
```

**UI 改进**:
- ✅ 失败的对象显示红色边框和背景
- ✅ 显示 "❌ Failed" 标识
- ✅ 显示错误信息（如果有）
- ✅ 失败的对象不可点击放置

### 4. 前端修复 - GameCanvas.tsx

**文件**: `/Users/ray/Documents/claude/sora-universe/client/src/components/GameCanvas.tsx`

**新增功能**:
- ✅ 失败的对象在画布上显示为红色方块
- ✅ 显示 "❌ Failed" 文本
- ✅ 显示错误原因（如果有）

```typescript
const isFailed = gameObj?.status === 'failed';

<Rect
  fill={isFailed ? "#E74C3C" : "#F4D03F"}  // 红色表示失败
  // ...
/>

{isFailed && (
  <>
    <Text text="❌ Failed" />
    {gameObj.error && <Text text={gameObj.error} />}
  </>
)}
```

---

## 修复验证

### 自动生效

由于项目使用了 **`tsx watch`** 和 **Vite 热更新**，修复后：
1. ✅ 后端自动重新加载代码
2. ✅ 卡住的 worker 检测到 `FAILURE` 状态，正确标记为失败
3. ✅ 等待队列中的任务开始处理
4. ✅ 前端自动刷新，显示失败状态

### 验证结果

修复后观察到：
- **队列状态**: 等待 0 → 活跃 6 （之前是等待 3 → 活跃 3）
- **任务处理**: 所有 pending 任务都获得了 videoId，正在处理
- **失败任务**: 被正确标记为 `failed`，不再阻塞队列

---

## 失败任务显示效果

### ObjectDrawer（右侧抽屉）

**完成的对象**:
```
┌─────────────┐
│   [视频]    │  绿色边框
│   播放中    │  可点击
└─────────────┘
```

**失败的对象**:
```
┌─────────────┐
│     ❌      │  红色边框 + 红色背景
│   Failed    │  不可点击
│ 错误信息... │  显示原因
└─────────────┘
```

### GameCanvas（主画布）

**处理中的对象**:
```
┌─────────────┐
│             │  黄色方块
│    45%      │  显示进度
└─────────────┘
```

**失败的对象**:
```
┌─────────────┐
│  ❌ Failed  │  红色方块
│ 违反内容... │  显示错误
└─────────────┘
```

---

## 常见失败原因

根据 Sora API 文档和实际测试：

### 1. 内容政策违规
```
错误信息: "输入的提示词或视频的输出内容违反了OpenAI的相关服务政策，请调整提示词后进行重试"
```

**触发场景**:
- 版权角色（如路飞、悟空等动漫角色）
- 真人或高度相似真人
- 暴力、色情内容
- 活着的名人

### 2. 余额不足
```
错误信息: "预扣费额度失败, 用户剩余额度: $2.975482, 需要预扣费额度: $3.500000"
```

### 3. 技术错误
- 网络超时
- API 服务异常
- 图片 URL 无法访问

---

## 监控工具

创建了实时监控脚本: `/Users/ray/Documents/claude/sora-universe/monitor_tasks.sh`

### 使用方法
```bash
cd /Users/ray/Documents/claude/sora-universe
./monitor_tasks.sh
```

### 显示内容
- ✅ 所有处理中任务的实时状态
- ✅ 每个任务的进度百分比
- ✅ 失败任务的错误原因
- ✅ Bull 队列统计信息
- ✅ 数据库任务统计

### 刷新间隔
10秒自动刷新

---

## 预防措施

### 1. 后端健壮性

建议添加更多状态处理：
```typescript
// 建议在 videoWorker.ts 中添加超时机制
const MAX_POLL_TIME = 30 * 60 * 1000; // 30 分钟
const startTime = Date.now();

while (shouldContinuePolling(videoStatus.status)) {
  if (Date.now() - startTime > MAX_POLL_TIME) {
    throw new Error('Task timeout after 30 minutes');
  }
  // 轮询逻辑...
}
```

### 2. 状态标准化

建议创建状态映射表：
```typescript
const STATUS_MAP = {
  // API 状态 → 内部状态
  'PENDING': 'queued',
  'IN_PROGRESS': 'in_progress',
  'SUCCESS': 'completed',
  'FAILED': 'failed',
  'FAILURE': 'failed',
} as const;

function normalizeStatus(apiStatus: string) {
  return STATUS_MAP[apiStatus] || 'unknown';
}
```

### 3. 错误通知

建议在前端添加通知系统：
- 任务失败时弹出提示
- 显示失败原因和建议
- 提供"重试"按钮

---

## 总结

### 修改文件
1. ✅ `/server/src/services/soraService.ts` - API 状态转换
2. ✅ `/server/src/workers/videoWorker.ts` - 轮询逻辑
3. ✅ `/client/src/components/ObjectDrawer.tsx` - 抽屉显示
4. ✅ `/client/src/components/GameCanvas.tsx` - 画布显示

### 问题解决
- ✅ Worker 不再卡住
- ✅ 队列正常处理
- ✅ 失败任务可见
- ✅ 错误信息显示

### 用户体验改进
- ✅ 实时进度显示
- ✅ 失败原因提示
- ✅ 视觉区分状态
- ✅ 监控工具可用

---

**修复完成时间**: 2025-10-07
**Bug 严重程度**: 高（阻塞队列）
**影响范围**: 后端队列处理 + 前端状态显示
**修复状态**: ✅ 已完成并验证
