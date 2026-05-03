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
      tag.classList.toggle('active');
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
        newTag.className = 'tag-option active';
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
      t.classList.toggle('active', data.personality_tags.includes(t.dataset.tag));
    });
  }

  if (data.interests) {
    document.querySelectorAll('#interestTags .tag-option').forEach(t => {
      t.classList.toggle('active', data.interests.includes(t.dataset.tag));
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
  data.personality_tags = [...document.querySelectorAll('#personalityTags .tag-option.active')].map(t => t.dataset.tag);
  data.interests = [...document.querySelectorAll('#interestTags .tag-option.active')].map(t => t.dataset.tag);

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

// ── 流式渲染：生成中的轨迹预览卡片 ──
let renderedCount = 0; // 已渲染的轨迹数量（避免重复渲染）

function createTrajectoryCard(t, index) {
  const scores = t.scores || {};
  const totalScore = Object.values(scores).reduce((s, v) => s + (v?.value || 0), 0);
  const tl = t.timeline || {};
  
  // 取第一段timeline作为预览
  const firstSegment = tl['0-18'] || tl['18-25'] || Object.values(tl)[0] || {};
  const preview = (firstSegment.text || '').slice(0, 120) + '...';

  return `
    <div class="stream-card" id="stream-card-${index}" style="animation: fadeSlideIn 0.5s ease-out both; animation-delay: ${index * 0.1}s">
      <div class="stream-card-header">
        <span class="stream-card-num">#${index + 1}</span>
        <h3 class="stream-card-label">${t.label || '未命名轨迹'}</h3>
        <span class="stream-card-factor">${t.dominant_factor || ''}</span>
      </div>
      <div class="stream-card-preview">${preview}</div>
      <div class="stream-card-scores">
        ${Object.entries(scores).map(([k, v]) => `
          <div class="score-dot" title="${k}: ${v?.value || '?'}" style="--score-val: ${(v?.value || 0) / 10}"></div>
        `).join('')}
        <span class="score-total">${totalScore}分</span>
      </div>
    </div>
  `;
}

function renderStreamingTrajectories(taskId) {
  fetch(`/api/result/${taskId}`)
    .then(r => r.json())
    .then(data => {
      if (!data.trajectories || data.trajectories.length === 0) return;
      
      const container = document.getElementById('streamCards');
      if (!container) return;
      
      // 只渲染新增的轨迹（从 renderedCount 开始）
      for (let i = renderedCount; i < data.trajectories.length; i++) {
        container.insertAdjacentHTML('beforeend', createTrajectoryCard(data.trajectories[i], i));
        renderedCount++;
      }
      
      // 更新计数器
      const counter = document.getElementById('streamCounter');
      if (counter) counter.textContent = `已生成 ${data.trajectories.length}/10 条`;
      
      // 滚动到最新卡片
      if (data.trajectories.length > 0 && data.trajectories.length < 10) {
        container.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    })
    .catch(() => {});
}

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

    // 轮询进度 + 流式渲染轨迹卡片
    let progressRes;
    do {
      await new Promise(r => setTimeout(r, 2000));
      progressRes = await fetch(`/api/status/${result.taskId}`).then(r => r.json());
      
      // 更新进度条
      const fill = document.getElementById('progressFill');
      const text = document.getElementById('progressText');
      const tip = document.getElementById('loadingTip');
      
      if (fill) fill.style.width = `${progressRes.progress}%`;
      if (text) text.textContent = `正在生成第 ${progressRes.currentTrajectory}/10 条轨迹... (${progressRes.progress}%)`;
      if (tip) tip.textContent = LOADING_TIPS[Math.floor(Date.now() / 4000) % LOADING_TIPS.length];
      
      // 🔄 流式核心：每轮都尝试拉取已完成的轨迹并渲染
      renderStreamingTrajectories(result.taskId);
      
    } while (progressRes.status === 'generating' || progressRes.status === 'pending');

    if (progressRes.status === 'error') throw new Error(progressRes.error);

    // 最终确保所有轨迹都已渲染（防止遗漏最后一条）
    renderedCount = 0; // 重置让最终渲染覆盖全部
    const finalData = await fetch(`/api/result/${result.taskId}`).then(r => r.json());
    const container = document.getElementById('streamCards');
    if (container && finalData.trajectories) {
      container.innerHTML = '';
      finalData.trajectories.forEach((t, i) => {
        container.insertAdjacentHTML('beforeend', createTrajectoryCard(t, i));
      });
      const counter = document.getElementById('streamCounter');
      if (counter) counter.textContent = `全部完成！共 ${finalData.trajectories.length} 条平行人生`;
    }

    // 显示"查看完整分析"按钮
    const btn = document.getElementById('viewFullBtn');
    if (btn) {
      btn.dataset.taskId = result.taskId;
      btn.classList.remove('hidden');
    }

  } catch (err) {
    console.error(err);
    alert('生成失败: ' + err.message);
    loadingPage.classList.add('hidden');
    submitBtn.querySelector('.btn-text').classList.remove('hidden');
    submitBtn.querySelector('.btn-loading').classList.add('hidden');
  }
});

// ── 滚动进度条 ──
(function() {
  const progressBar = document.getElementById('scrollProgress');
  if (!progressBar) return;

  let ticking = false;
  
  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        progressBar.style.width = `${Math.min(100, progress)}%`;
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
})();

// ── 移动端提交按钮同步 ──
(function() {
  const mainBtn = document.getElementById('submitBtn');
  const mobileBtn = document.getElementById('submitBtnMobile');
  if (!mainBtn || !mobileBtn) return;

  // 同步 loading 状态：主按钮 → 移动按钮
  const observer = new MutationObserver(() => {
    mobileBtn.classList.toggle('loading', mainBtn.classList.contains('loading'));
    mobileBtn.querySelector('.btn-text')?.classList.toggle('hidden', 
      mainBtn.querySelector('.btn-text')?.classList.contains('hidden'));
    mobileBtn.querySelector('.btn-loading')?.classList.toggle('hidden',
      mainBtn.querySelector('.btn-loading')?.classList.contains('hidden'));
  });

  observer.observe(mainBtn, { 
    attributes: true, 
    attributeFilter: ['class'],
    subtree: true 
  });
})();

// ══════════════════════════════════════
// 历史记录面板
// ══════════════════════════════════════

function openHistory() {
  const overlay = document.getElementById('historyOverlay');
  overlay.classList.add('active');
  document.body.style.overflow = 'hidden'; // 防止背景滚动
  loadHistory();
}

function closeHistory() {
  const overlay = document.getElementById('historyOverlay');
  overlay.classList.remove('active');
  document.body.style.overflow = '';
}

// 点击遮罩关闭
document.getElementById('historyOverlay')?.addEventListener('click', (e) => {
  if (e.target.id === 'historyOverlay') closeHistory();
});

// ESC 关闭
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeHistory();
});

async function loadHistory() {
  const listEl = document.getElementById('historyList');
  if (!listEl) return;
  
  listEl.innerHTML = '<div class="history-loading">⏳ 加载中...</div>';
  
  try {
    const res = await fetch('/api/history');
    const data = await res.json();
    
    if (!data.history || data.history.length === 0) {
      listEl.innerHTML = `
        <div class="history-empty">
          <div class="empty-icon">📭</div>
          <p>还没有历史记录</p>
          <p style="font-size:0.8rem;margin-top:6px">提交一次生成后，结果会保存在这里</p>
        </div>`;
      return;
    }
    
    listEl.innerHTML = data.history.map(item => renderHistoryItem(item)).join('');
    
    // 绑定事件
    listEl.querySelectorAll('.btn-history-view').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        viewHistoryTask(btn.dataset.id);
      });
    });
    
    listEl.querySelectorAll('.btn-history-del').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await deleteHistoryTask(btn.dataset.id, btn.closest('.history-item'));
      });
    });
    
    // 点击整行也可以查看
    listEl.querySelectorAll('.history-item').forEach(el => {
      el.addEventListener('click', () => {
        viewHistoryTask(el.dataset.id);
      });
    });
    
  } catch (err) {
    listEl.innerHTML = `<div class="history-empty"><p>❌ 加载失败: ${err.message}</p></div>`;
  }
}

function renderHistoryItem(item) {
  const statusIcon = item.status === 'done' ? '✅' : 
                     item.status === 'error' ? '❌' : 
                     item.status === 'generating' ? '⏳' : '📋';
  const statusClass = item.status || 'pending';
  
  // 格式化时间
  let timeStr = '未知时间';
  if (item.createdAt) {
    try {
      const d = new Date(item.createdAt);
      timeStr = d.toLocaleString('zh-CN', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
    } catch {}
  }
  
  const score = item.diversityScore > 0 ? item.diversityScore.toFixed(1) : '-';
  const count = item.trajectoryCount || 0;
  const isGenerating = item.status === 'generating' || item.status === 'pending';
  
  return `
    <div class="history-item" data-id="${item.id}">
      <div class="history-item-icon ${statusClass}">${statusIcon}</div>
      <div class="history-item-info">
        <div class="history-item-label">${escapeHtml(item.label)}</div>
        <div class="history-item-meta">
          <span>🕐 ${timeStr}</span>
          <span>📊 ${count}条轨迹</span>
          ${isGenerating ? '<span style="color:var(--accent)">生成中 ' + (item.progress||0) + '%</span>' : ''}
        </div>
      </div>
      <div class="history-item-score">
        <div class="history-score-val">${score}</div>
        <div class="history-score-label">多样性</div>
      </div>
      <div class="history-item-actions">
        ${item.status === 'done' ? `<button class="btn-history-view" data-id="${item.id}">查看</button>` : ''}
        <button class="btn-history-del" data-id="${item.id}">删除</button>
      </div>
    </div>`;
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function viewHistoryTask(taskId) {
  // 跳转到结果页（复用现有 result.html）
  window.location.href = `/result.html?taskId=${taskId}`;
}

async function deleteHistoryTask(taskId, itemEl) {
  if (!confirm('确定删除这条记录？删除后无法恢复。')) return;
  
  try {
    const res = await fetch(`/api/history/${taskId}`, { method: 'DELETE' });
    if (res.ok) {
      itemEl?.style.setProperty('transition', 'all 0.3s ease');
      itemEl?.style.setProperty('opacity', '0');
      itemEl?.style.setProperty('transform', 'translateX(20px)');
      setTimeout(() => itemEl?.remove(), 300);
    }
  } catch (err) {
    alert('删除失败: ' + err.message);
  }
}
