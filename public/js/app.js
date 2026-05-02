/**
 * 首页逻辑 — 表单处理 + 标签选择 + 提交
 */

// ── 滑块实时显示 ──
document.querySelectorAll('input[type="range"]').forEach(slider => {
  const valEl = document.querySelector(`.slider-val[data-for="${slider.name}"]`);
  if (valEl) valEl.textContent = slider.value;
  slider.addEventListener('input', () => {
    if (valEl) valEl.textContent = slider.value;
  });
});

// ── 标签选择 ──
function setupTags(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.querySelectorAll('.tag-option').forEach(tag => {
    tag.addEventListener('click', () => {
      tag.classList.toggle('selected');
    });
  });

  // 自定义标签
  const customInput = container.parentElement.querySelector('#customTag');
  if (customInput) {
    customInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        const value = customInput.value.trim();
        if (!value) return;
        
        // 检查是否已存在
        const existing = [...container.querySelectorAll('.tag-option')].some(t => t.dataset.tag === value);
        if (existing) { customInput.value = ''; return; }

        const newTag = document.createElement('span');
        newTag.className = 'tag-option selected';
        newTag.dataset.tag = value;
        newTag.textContent = value;
        newTag.addEventListener('click', () => newTag.remove());
        container.appendChild(newTag);
        customInput.value = '';
      }
    });
  }
}

setupTags('personalityTags');
setupTags('interestTags');

// ── 预设填充 ──
const PRESETS_CACHE = {};

async function loadPreset(name) {
  if (PRESETS_CACHE[name]) return PRESETS_CACHE[name];
  
  try {
    const res = await fetch('/api/presets');
    // 直接用前端内置预设数据（避免额外请求）
  } catch {}

  // 内置预设数据
  const presets = {
    '小镇青年': {
      name: '小明', gender: '男', birth_year: 1998, birth_place: '湖北襄阳',
      academic_aptitude: 7, social_aptitude: 5, artistic_aptitude: 4,
      resilience: 8, risk_tolerance: 4,
      family_ses: '中', parenting_style: '权威型',
      personality_tags: ['内向', '执着', '理性', '独立'],
      interests: ['科学与技术', '哲学与思考'],
      dream_career: '做有意义的研究工作',
      key_experiences: '高中成绩年级前10%，高考发挥失常去了本地一本，大二接触编程后沉迷',
      fears_and_desires: '害怕平庸一生碌碌无为；渴望做出真正有价值的发现'
    },
    '一线城市中产子女': {
      name: '林萱', gender: '女', birth_year: 2000, birth_place: '上海',
      academic_aptitude: 8, social_aptitude: 7, artistic_aptitude: 6,
      resilience: 5, risk_tolerance: 5,
      family_ses: '中高', parenting_style: '民主型',
      personality_tags: ['外向', '理想主义', '有创造力', '竞争心强'],
      interests: ['艺术与创作', '社会服务', '教育与学术'],
      dream_career: '教育心理学家或艺术家',
      key_experiences: '从小被安排各种兴趣班，钢琴十级但不喜欢弹琴，大学选了心理学但父母希望读商科',
      fears_and_desires: '害怕让父母失望也害怕让自己失望；渴望找到真正属于自己的路'
    },
    '跨界探索者': {
      name: '阿飞', gender: '男', birth_year: 1996, birth_place: '广东深圳',
      academic_aptitude: 6, social_aptitude: 8, artistic_aptitude: 7,
      resilience: 7, risk_tolerance: 9,
      family_ses: '中低', parenting_style: '放任型',
      personality_tags: ['冒险', '独立', '有创造力', '乐观'],
      interests: ['科学与技术', '艺术与创作', '商业与金融', '媒体与传播'],
      dream_career: '不知道，想尝试所有有趣的事',
      key_experiences: '大学退学做过外卖、直播、摆摊、写代码，每份工作都不超过一年但认识了很多有意思的人',
      fears_and_desires: '害怕被困在格子间里过一模一样的每一天；渴望自由地探索世界的每一个角落'
    }
  };

  PRESETS_CACHE[name] = presets[name];
  return presets[name];
}

function fillForm(data) {
  // 填充基础字段
  for (const [key, value] of Object.entries(data)) {
    const el = document.querySelector(`[name="${key}"]`);
    if (!el) continue;

    if (el.type === 'range') {
      el.value = value;
      const valEl = document.querySelector(`.slider-val[data-for="${key}"]`);
      if (valEl) valEl.textContent = value;
      el.dispatchEvent(new Event('input'));
    } else if (el.type === 'checkbox' || el.tagName === 'SELECT') {
      el.value = value;
    } else {
      el.value = value;
    }
  }

  // 填充标签
  if (data.personality_tags) {
    document.querySelectorAll('#personalityTags .tag-option').forEach(t => {
      t.classList.toggle('selected', data.personality_tags.includes(t.dataset.tag));
    });
  }

  if (data.interests) {
    document.querySelectorAll('#interestTags .tag-option').forEach(t => {
      t.classList.toggle('selected', data.interests.includes(t.dataset.tag));
    });
  }
}

// 绑定预设按钮
document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const presetName = btn.dataset.preset;
    const data = await loadPreset(presetName);
    fillForm(data);
    
    // 视觉反馈
    btn.style.transform = 'scale(0.95)';
    setTimeout(() => btn.style.transform = '', 150);
  });
});

// ── 收集表单数据 ──
function collectFormData() {
  const data = {};
  
  // 基础字段
  ['name','gender','birth_year','birth_place','dream_career','key_experiences','fears_and_desires',
   'family_ses','parenting_style'].forEach(key => {
    const el = document.querySelector(`[name="${key}"]`);
    if (el) data[key] = el.value.trim();
  });

  // 滑块
  ['academic_aptitude','social_aptitude','artistic_aptitude','resilience','risk_tolerance'].forEach(key => {
    const el = document.querySelector(`[name="${key}"]`);
    if (el) data[key] = Number(el.value);
  });

  // 标签
  data.personality_tags = [...document.querySelectorAll('#personalityTags .tag-option.selected')].map(t => t.dataset.tag);
  data.interests = [...document.querySelectorAll('#interestTags .tag-option.selected')].map(t => t.dataset.tag);

  data.birth_year = Number(data.birth_year);
  return data;
}

// ── 加载提示语 ──
const LOADING_TIPS = [
  '每条人生都是一次独特的实验',
  '正在穿越第 ' + Math.ceil(Math.random()*9+1) + ' 号平行宇宙...',
  '有些轨迹会让你惊喜，有些会让你沉思',
  '机遇和选择交织出无限可能',
  '你的人生不是一条直线，而是一棵可能性的树',
  '正在为每个分叉点掷骰子...',
  '量子态的你正在坍缩成10种确定性...',
];

// ── 表单提交 ──
const form = document.getElementById('profileForm');
const submitBtn = document.getElementById('submitBtn');
const loadingPage = document.getElementById('loadingPage');

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const data = collectFormData();

  // 前端基本校验
  if (!data.name || !data.birth_year || !data.birth_place) {
    alert('请填写完整的基础信息（名字、出生年份、出生地）');
    return;
  }

  // 显示加载页面
  loadingPage.classList.remove('hidden');
  submitBtn.querySelector('.btn-text').classList.add('hidden');
  submitBtn.querySelector('.btn-loading').classList.remove('hidden');

  try {
    // 启动生成任务
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    const result = await res.json();
    
    if (!result.taskId) throw new Error(result.error || '创建任务失败');

    // 轮询进度
    let progressRes;
    do {
      await new Promise(r => setTimeout(r, 1500));
      progressRes = await fetch(`/api/status/${result.taskId}`).then(r => r.json());
      
      // 更新进度条
      const fill = document.getElementById('progressFill');
      const text = document.getElementById('progressText');
      const tip = document.getElementById('loadingTip');
      
      if (fill) fill.style.width = `${progressRes.progress}%`;
      if (text) text.textContent = `正在生成第 ${progressRes.currentTrajectory}/10 条轨迹... (${progressRes.progress}%)`;
      if (tip) tip.textContent = LOADING_TIPS[Math.floor(Date.now() / 4000) % LOADING_TIPS.length];
      
    } while (progressRes.status === 'generating' || progressRes.status === 'pending');

    if (progressRes.status === 'error') throw new Error(progressRes.error);

    // 跳转到结果页
    window.location.href = `/result.html?taskId=${result.taskId}`;

  } catch (err) {
    console.error(err);
    alert('生成失败: ' + err.message);
    loadingPage.classList.add('hidden');
    submitBtn.querySelector('.btn-text').classList.remove('hidden');
    submitBtn.querySelector('.btn-loading').classList.add('hidden');
  }
});
