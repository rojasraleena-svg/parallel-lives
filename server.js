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

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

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

/**
 * 异步生成10条轨迹
 */
async function runGeneration(taskId, profile) {
  try {
    tasks.get(taskId).status = 'generating';
    
    const trajectories = [];
    const total = 10;

    for (let i = 0; i < total; i++) {
      // 更新进度
      const task = tasks.get(taskId);
      task.progress = Math.round((i / total) * 100);
      task.currentTrajectory = i + 1;
      
      // 生成分叉选择和机遇事件
      const forkChoices = generateForkChoices(i, profile);
      const events = generateOpportunityEvents(i);
      const dominantFactor = getDominantFactor(i, forkChoices);

      // 调用LLM生成叙事
      let trajectory = await generateTrajectory(profile, forkChoices, events, i);
      
      // 注入元数据
      trajectory.index = i;
      trajectory.dominant_factor = dominantFactor;
      trajectory.fork_choices = forkChoices;

      // 约束检查
      const validation = validateTrajectory(trajectory, profile, [...trajectories, trajectory]);
      trajectory.validation = validation.checks;

      trajectories.push(trajectory);

      // 短暂延迟避免API限速
      await new Promise(r => setTimeout(r, 500));
    }

    // 最终多样性检查
    const finalValidation = validateTrajectory({}, profile, trajectories);
    
    // 完成
    const task = tasks.get(taskId);
    task.status = 'done';
    task.progress = 100;
    task.result = {
      profile,
      generated_at: new Date().toISOString(),
      trajectory_count: trajectories.length,
      diversity_score: finalValidation.checks.diversityScore,
      trajectories
    };

    console.log(`[任务${taskId}] 生成完成: ${trajectories.length}条轨迹`);
  } catch (err) {
    console.error(`[任务${taskId}] 生成失败:`, err);
    const task = tasks.get(taskId);
    if (task) {
      task.status = 'error';
      task.error = err.message;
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
 * GET /api/result/:taskId — 获取结果
 */
app.get('/api/result/:taskId', (req, res) => {
  const task = tasks.get(req.params.taskId);
  if (!task) return res.status(404).json({ error: '任务不存在' });
  if (task.status !== 'done') return res.status(202).json({ 
    status: task.status, 
    message: task.status === 'error' ? task.error : '仍在生成中' 
  });
  
  res.json(task.result);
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

// 首页路由
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🔄 Parallel Lives running on http://localhost:${PORT}`);
});

export default app;
