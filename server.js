/**
 * Parallel Lives — 平行人生模拟器
 * Express 服务器
 */
import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { validateProfile, getPreset } from './lib/profile.js';
import { generateForkChoices, generateOpportunityEvents, getDominantFactor } from './lib/fork_generator.js';
import { validateTrajectory } from './lib/constraint.js';
import { generateTrajectory } from './lib/llm_client.js';
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, unlinkSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DATA_DIR = join(__dirname, 'data', 'tasks');

const app = express();
const PORT = process.env.PORT || 8501;

// 中间件
app.use(express.json({ limit: '10mb' }));
app.use(express.static(join(__dirname, 'public'), {
  maxAge: '1h',
  etag: true,
}));

// CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// ── 任务状态存储（生产应用应使用Redis等）──
const tasks = new Map();

// ── 任务持久化 ──
function getTaskPath(taskId) {
  return join(DATA_DIR, `${taskId}.json`);
}

function saveTask(task) {
  try {
    const data = {
      id: task.id,
      status: task.status,
      progress: task.progress || 0,
      createdAt: task.createdAt,
      profile: task.profile,
      result: task.result || null,
      error: task.error || null,
      savedAt: new Date().toISOString(),
    };
    writeFileSync(getTaskPath(task.id), JSON.stringify(data, null, 2), 'utf-8');
    console.log(`[持久化] 任务 ${task.id} 已保存`);
  } catch (err) {
    console.error(`[持久化] 保存失败:`, err.message);
  }
}

function loadTask(taskId) {
  const path = getTaskPath(taskId);
  if (!existsSync(path)) return null;
  try {
    const data = JSON.parse(readFileSync(path, 'utf-8'));
    // 恢复到内存
    tasks.set(taskId, data);
    return data;
  } catch (err) {
    console.error(`[加载] 任务 ${taskId} 读取失败:`, err.message);
    return null;
  }
}

function getHistoryList() {
  if (!existsSync(DATA_DIR)) return [];
  try {
    const files = readdirSync(DATA_DIR)
      .filter(f => f.endsWith('.json'))
      .map(f => {
        const path = join(DATA_DIR, f);
        const stat = statSync(path);
        return { file: f, path, mtime: stat.mtime.getTime(), size: stat.size };
      })
      .sort((a, b) => b.mtime - a.mtime); // 最新在前

    // 只读取摘要信息，不加载完整结果（节省内存）
    return files.map(({ file, mtime, size }) => {
      try {
        const raw = readFileSync(join(DATA_DIR, file), 'utf-8');
        const data = JSON.parse(raw);
        return {
          id: data.id,
          status: data.status,
          createdAt: data.createdAt,
          savedAt: data.savedAt,
          trajectoryCount: data.result?.trajectory_count || 0,
          diversityScore: data.result?.diversity_score || 0,
          userName: data.profile?.name || '匿名',
          label: `${data.profile?.name || '匿名'} 的 ${data.result?.trajectory_count || 0} 条平行人生`,
          hasError: !!data.error,
        };
      } catch {
        return { id: file.replace('.json', ''), status: 'corrupt', label: '(损坏的记录)' };
      }
    });
  } catch (err) {
    console.error('[历史] 列表读取失败:', err.message);
    return [];
  }
}

/**
 * 异步生成10条轨迹（并行：10条同时发起，完成一条就立即可查）
 */
async function runGeneration(taskId, profile) {
  try {
    const task = tasks.get(taskId);
    task.status = 'generating';

    // 🔄 提前初始化 result，前端可以立即开始拉取已完成的轨迹
    task.result = {
      profile,
      generated_at: new Date().toISOString(),
      trajectory_count: 0,
      trajectories: [],
      _streaming: true
    };

    const total = 10;

    // 预先生成所有轨迹的分叉选择和机遇事件（纯本地计算，瞬间完成）
    const trajectoryConfigs = Array.from({ length: total }, (_, i) => ({
      index: i,
      forkChoices: generateForkChoices(i, profile),
      events: generateOpportunityEvents(i),
      dominantFactor: getDominantFactor(i, generateForkChoices(i, profile))
    }));

    // 🚀 并行发起所有10条轨迹的 LLM 调用
    console.log(`[任务${taskId}] 🚀 并行启动 ${total} 条轨迹生成...`);

    const generationPromises = trajectoryConfigs.map(async (config) => {
      const { index, forkChoices, events, dominantFactor } = config;

      try {
        let trajectory = await generateTrajectory(profile, forkChoices, events, index);

        // 注入元数据
        trajectory.index = index;
        trajectory.dominant_factor = dominantFactor;
        trajectory.fork_choices = forkChoices;

        // 约束检查
        const existing = task.result.trajectories;
        const validation = validateTrajectory(trajectory, profile, [...existing, trajectory]);
        trajectory.validation = validation.checks;

        // 🔄 立即追加到结果中（前端下一轮轮询就能看到）
        task.result.trajectories.push(trajectory);
        task.result.trajectory_count = task.result.trajectories.length;
        task.progress = Math.round((task.result.trajectory_count / total) * 100);
        task.currentTrajectory = task.result.trajectory_count;

        console.log(`[任务${taskId}] ✅ 轨迹${index + 1}/${total}完成: ${trajectory.label || '未命名'} (${task.result.trajectory_count}/${total})`);

        return trajectory;
      } catch (err) {
        console.error(`[任务${taskId}] ❌ 轨迹${index + 1}失败:`, err.message);
        task.result.trajectories.push({
          index,
          label: `轨迹${index + 1}（生成失败）`,
          error: err.message,
          scores: {},
          timeline: {}
        });
        task.result.trajectory_count = task.result.trajectories.length;
        task.progress = Math.round((task.result.trajectory_count / total) * 100);
        return null;
      }
    });

    // 等待全部完成（无论成功失败）
    await Promise.allSettled(generationPromises);

    // 按 index 排序（并行返回顺序不确定）
    task.result.trajectories.sort((a, b) => (a.index || 0) - (b.index || 0));

    // 最终多样性检查
    const finalValidation = validateTrajectory({}, profile, task.result.trajectories);
    task.result.diversity_score = finalValidation.checks.diversityScore;

    // 完成
    task.status = 'done';
    task.progress = 100;
    delete task.result._streaming;

    const elapsed = ((Date.now() - new Date(task.createdAt).getTime()) / 1000).toFixed(1);
    console.log(`[任务${taskId}] 🏁 全部完成: ${task.result.trajectories.length}条轨迹, 耗时 ${elapsed}s`);

    // 📁 持久化到磁盘
    saveTask(task);
  } catch (err) {
    console.error(`[任务${taskId}] 生成失败:`, err);
    const task = tasks.get(taskId);
    if (task) {
      task.status = 'error';
      task.error = err.message;
      if (task.result) delete task.result._streaming;
      saveTask(task);
    }
  }
}

// ── API 路由 ──

/**
 * POST /api/generate — 启动生成任务
 */
app.post('/api/generate', async (req, res) => {
  try {
    // 支持预设名称或完整画像
    let profileData;
    if (typeof req.body === 'string') {
      profileData = JSON.parse(req.body);
    } else if (req.body.preset) {
      profileData = getPreset(req.body.preset);
      if (!profileData) return res.status(400).json({ error: `预设 "${req.body.preset}" 不存在` });
    } else {
      profileData = req.body;
    }

    // 校验画像
    const validation = validateProfile(profileData);
    if (!validation.valid) {
      return res.status(400).json({ error: '画像校验失败', details: validation.errors });
    }

    // 创建任务
    const taskId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    tasks.set(taskId, {
      id: taskId,
      status: 'pending',
      progress: 0,
      createdAt: new Date().toISOString(),
      profile: validation.data
    });

    // 异步执行生成
    runGeneration(taskId, validation.data);

    res.json({ taskId, status: 'pending', message: '生成任务已启动' });
  } catch (err) {
    console.error('[/api/generate]', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/status/:taskId — 查询进度
 */
app.get('/api/status/:taskId', (req, res) => {
  const task = tasks.get(req.params.taskId);
  if (!task) return res.status(404).json({ error: '任务不存在' });
  
  res.json({
    status: task.status,
    progress: task.progress || 0,
    currentTrajectory: task.currentTrajectory || 0,
    error: task.error || null
  });
});

/**
 * GET /api/result/:taskId — 获取结果（支持流式：生成中返回已完成的部分）
 */
app.get('/api/result/:taskId', (req, res) => {
  let task = tasks.get(req.params.taskId);
  
  // 内存没有，尝试从磁盘加载
  if (!task) {
    task = loadTask(req.params.taskId);
  }
  
  if (!task) return res.status(404).json({ error: '任务不存在' });
  
  // 流式模式：生成中有部分结果就返回
  if (task.result && task.result.trajectories && task.result.trajectories.length > 0) {
    return res.json({
      status: task.status, // 'generating' | 'done' | 'error'
      ...task.result
    });
  }
  
  // 没有任何结果时
  if (task.status === 'error') {
    return res.status(500).json({ status: 'error', error: task.error });
  }
  return res.status(202).json({ status: task.status || 'pending', message: '仍在准备中...' });
});

/**
 * POST /api/generate-one — 单条轨迹生成（调试用）
 */
app.post('/api/generate-one', async (req, res) => {
  try {
    let profileData = req.body.profile || req.body;
    if (typeof profileData === 'string') profileData = JSON.parse(profileData);
    if (profileData.preset) profileData = getPreset(profileData.preset);
    
    const validation = validateProfile(profileData);
    if (!validation.valid) return res.status(400).json({ error: validation.errors });

    const index = req.body.index || 0;
    const forkChoices = generateForkChoices(index, validation.data);
    const events = generateOpportunityEvents(index);
    
    const trajectory = await generateTrajectory(validation.data, forkChoices, events, index);
    trajectory.dominant_factor = getDominantFactor(index, forkChoices);
    trajectory.fork_choices = forkChoices;
    trajectory.opportunity_events = events;

    res.json({ index, trajectory });
  } catch (err) {
    console.error('[/api/generate-one]', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/presets — 获取预设列表
 */
app.get('/api/presets', (req, res) => {
  res.json({
    presets: [
      { name: '小镇青年', description: '三线城市，成绩中上，家庭普通，内向但执着' },
      { name: '一线城市中产子女', description: '资源丰富但期望压力大，多条路可选反而迷茫' },
      { name: '跨界探索者', description: '有明确兴趣但不符合主流路径，冒险型人格' }
    ]
  });
});

// ── 历史记录 API ──

/**
 * GET /api/history — 获取历史任务列表（摘要）
 */
app.get('/api/history', (req, res) => {
  const list = getHistoryList();
  // 同时合并内存中尚未持久化的进行中任务
  const inMemory = Array.from(tasks.values())
    .filter(t => t.status === 'generating' || t.status === 'pending')
    .map(t => ({
      id: t.id,
      status: t.status,
      createdAt: t.createdAt,
      trajectoryCount: t.result?.trajectory_count || 0,
      progress: t.progress || 0,
      userName: t.profile?.name || '匿名',
      label: `${t.profile?.name || '匿名'} 的平行人生（生成中 ${t.progress || 0}%）`,
    }));
  
  res.json({ 
    total: list.length + inMemory.length, 
    history: [...inMemory, ...list] 
  });
});

/**
 * GET /api/history/:taskId — 获取历史任务的完整结果
 */
app.get('/api/history/:taskId', (req, res) => {
  let task = tasks.get(req.params.taskId);
  if (!task) task = loadTask(req.params.taskId);
  if (!task) return res.status(404).json({ error: '任务不存在' });
  
  if (task.result) {
    return res.json({ status: task.status, ...task.result });
  }
  return res.json({ status: task.status, error: task.error || null });
});

/**
 * DELETE /api/history/:taskId — 删除一条历史记录
 */
app.delete('/api/history/:taskId', (req, res) => {
  const path = getTaskPath(req.params.taskId);
  if (!existsSync(path)) {
    return res.status(404).json({ error: '记录不存在' });
  }
  try {
    unlinkSync(path);
    tasks.delete(req.params.taskId); // 也从内存移除
    console.log(`[删除] 任务 ${req.params.taskId} 已删除`);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 首页路由
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🔄 Parallel Lives running on http://localhost:${PORT}`);
});

export default app;
