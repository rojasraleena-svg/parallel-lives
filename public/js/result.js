/**
 * 结果页逻辑 — 获取数据 + 渲染10条轨迹
 */

const SCORE_DIMS = ['income', 'achievement', 'happiness', 'health', 'relationships', 'self_actualization', 'life_satisfaction'];
const SCORE_LABELS = { income: '收入', achievement: '成就', happiness: '幸福', health: '健康', relationships: '关系', self_actualization: '自我实现', life_satisfaction: '满意度' };
const DIM_COLORS = [
  '#6c63ff', '#ff6b9d', '#4ade80', '#fbbf24', '#38bdf8',
  '#f472b6', '#a78bfa', '#34d399', '#fb923c', '#60a5fa'
];
const LOADING_TIPS = [
  '每条人生都是一次独特的实验',
  '有些轨迹会让你惊喜，有些会让你沉思',
  '你的人生不是一条直线，而是一棵可能性的树',
];

// ── 初始化 ──
(async function init() {
  const params = new URLSearchParams(window.location.search);
  const taskId = params.get('taskId');
  
  if (!taskId) {
    document.querySelector('.container').innerHTML = '<h2 style="text-align:center;padding:80px 20px;color:#888">⚠️ 缺少任务ID，请<a href="/" style="color:#6c63ff">返回首页</a>重新开始</h2>';
    return;
  }

  try {
    // 先检查状态
    let status = await fetch(`/api/status/${taskId}`).then(r => r.json());
    
    if (status.status === 'generating' || status.status === 'pending') {
      // 还在生成中，等待一下再获取结果
      await new Promise(r => setTimeout(r, 2000));
    }

    const res = await fetch(`/api/result/${taskId}`);
    if (!res.ok) throw new Error('获取结果失败');
    
    const data = await res.json();
    
    if (data.error || !data.trajectories) throw new Error(data.error || '无轨迹数据');

    renderResult(data);

  } catch (err) {
    console.error(err);
    document.querySelector('.container').innerHTML = `
      <div style="text-align:center;padding:80px 20px;color:#f87171">
        <h2>😢 加载失败</h2>
        <p style="color:#888;margin-top:12px">${err.message}</p>
        <a href="/" style="color:#6c63ff;display:inline-block;margin-top:16px">← 返回首页</a>
      </div>`;
  }
})();

// ── 渲染全部 ──
function renderResult(data) {
  const { profile, trajectories } = data;
  
  // 头部信息
  document.getElementById('userName').textContent = profile.name || '你';
  document.getElementById('metaInfo').textContent = 
    `${trajectories.length}条轨迹 · 多样性评分: ${(data.diversity_score * 100).toFixed(0)}% · 生成于 ${new Date(data.generated_at).toLocaleString()}`;

  // 汇总表
  renderSummary(trajectories);
  
  // 轨迹卡片（staggered动画）
  const listEl = document.getElementById('trajectoriesList');
  trajectories.forEach((t, i) => {
    const card = createTrajectoryCard(t, i, DIM_COLORS[i % DIM_COLORS.length]);
    card.style.animationDelay = `${i * 0.1}s`;
    listEl.appendChild(card);
  });
}

// ── 汇总对比表 ──
function renderSummary(trajectories) {
  const tbody = document.getElementById('summaryBody');
  tbody.innerHTML = '';

  trajectories.forEach((t, i) => {
    const scores = t.scores || {};
    const color = DIM_COLORS[i % DIM_COLORS.length];
    
    let html = `<tr><td style="color:${color};font-weight:600">#${i+1}</td>`;
    html += `<td style="text-align:left;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${t.label || '-'}</td>`;
    
    SCORE_DIMS.forEach(dim => {
      const val = scores[dim]?.value ?? '-';
      const cls = val >= 7 ? 'score-high' : val <= 4 ? 'score-low' : 'score-mid';
      html += `<td class="${cls}">${val}</td>`;
    });
    
    html += '</tr>';
    tbody.innerHTML += html;
  });
}

// ── 单张轨迹卡片 ──
function createTrajectoryCard(t, index, color) {
  const scores = t.scores || {};
  const timeline = t.timeline || {};
  const characters = t.key_characters || [];
  const scoreValues = SCORE_DIMS.map(d => scores[d]?.value ?? 5);

  const card = document.createElement('div');
  card.className = 'trajectory-card';

  card.innerHTML = `
    <div class="card-header">
      <div class="card-color-bar" style="background:linear-gradient(180deg, ${color}, transparent)"></div>
      <div class="card-main">
        <div class="card-label">${escapeHtml(t.label)}</div>
        <span class="card-factor">${escapeHtml(t.dominant_factor || '')}</span>
      </div>
      <canvas class="card-radar" id="radar${index}"></canvas>
    </div>

    <div class="timeline-section">
      <div class="timeline-toggle" onclick="toggleTimeline(this)">
        <span class="arrow">▶</span> 展开完整年表
      </div>
      <div class="timeline-content">
        ${Object.entries(timeline).map(([age, data]) => `
          <div class="timeline-item">
            <div class="timeline-age">${age}岁</div>
            <div class="timeline-text">${escapeHtml(data?.text || '(暂无)')}</div>
            ${(data?.events || []).length ? `
              <div class="timeline-events">
                ${data.events.map(e => `<span class="event-tag">${escapeHtml(e)}</span>`).join('')}
              </div>` : ''}
          </div>
        `).join('')}
      </div>
    </div>

    <div class="detail-grid">
      <div class="detail-block">
        <h4>👥 关键人物</h4>
        <div class="character-list">
          ${characters.map(c => `
            <div class="character-item">
              <span class="char-name">${escapeHtml(c.name)}</span>
              <span class="char-role">· ${escapeHtml(c.role)}</span>
              ${c.description ? `<div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px">${escapeHtml(c.description)}</div>` : ''}
            </div>
          `).join('') || '<span style="color:var(--text-muted)">—</span>'}
        </div>
      </div>
      <div class="reflection-box">
        <h4>💭 如果当初…</h4>
        <p class="reflection-text">${escapeHtml(t.reflection || '')}</p>
      </div>
    </div>

    <div class="scores-section">
      <div class="scores-grid">
        ${SCORE_DIMS.map(dim => `
          <div class="score-item">
            <div class="score-value" style="color:${getScoreColor(scores[dim]?.value)}">${scores[dim]?.value ?? '-'}</div>
            <div class="score-reason">${SCORE_LABELS[dim]}<br>${escapeHtml(scores[dim]?.reason || '')}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  // 渲染完DOM后初始化雷达图
  requestAnimationFrame(() => {
    const canvas = document.getElementById(`radar${index}`);
    if (canvas && window.RadarChart) {
      new RadarChart(canvas, { values: scoreValues, color });
    }
  });

  return card;
}

// ── 工具函数 ──
function toggleTimeline(el) {
  el.classList.toggle('open');
  const content = el.nextElementSibling;
  content.classList.toggle('show');
  el.querySelector('.arrow').textContent = el.classList.contains('open') ? '▼' : '▶';
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function getScoreColor(val) {
  if (val >= 8) return '#4ade80';
  if (val >= 6) return '#e8e8ed';
  if (val >= 4) return '#fbbf24';
  return '#f87171';
}
