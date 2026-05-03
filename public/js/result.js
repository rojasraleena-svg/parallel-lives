/**
 * 结果页 — 横向轮播展示 10 条平行人生轨迹
 */

const SCORE_DIMS = ['income', 'achievement', 'happiness', 'health', 'relationships', 'self_actualization', 'life_satisfaction'];
const SCORE_LABELS = { income: '收入', achievement: '成就', happiness: '幸福', health: '健康', relationships: '关系', self_actualization: '自我实现', life_satisfaction: '满意度' };
const DIM_COLORS = [
  '#6c63ff', '#ff6b9d', '#4ade80', '#fbbf24', '#38bdf8',
  '#f472b6', '#a78bfa', '#34d399', '#fb923c', '#60a5fa'
];

// ── 轮播状态 ──
let currentSlide = 0;
let totalSlides = 0;
let touchStartX = 0;
let touchEndX = 0;
let isDragging = false;

// ── 初始化 ──
(async function init() {
  const params = new URLSearchParams(window.location.search);
  const taskId = params.get('taskId');

  if (!taskId) {
    document.querySelector('.container').innerHTML = '<h2 style="text-align:center;padding:80px 20px;color:#888">⚠️ 缺少任务ID，请<a href="/" style="color:#6c63ff">返回首页</a>重新开始</h2>';
    return;
  }

  try {
    let status = await fetch(`/api/status/${taskId}`).then(r => r.json());
    if (status.status === 'generating' || status.status === 'pending') {
      await new Promise(r => setTimeout(r, 2000));
    }

    const res = await fetch(`/api/result/${taskId}`);
    if (!res.ok) throw new Error('获取结果失败');
    const data = await res.json();
    if (data.error || !data.trajectories) throw new Error(data.error || '无轨迹数据');

    renderResult(data);
    bindCarouselEvents();

  } catch (err) {
    console.error(err);
    document.querySelector('.container').innerHTML = `
      <div style="text-align:center;padding:80px 20px;color:#f87171">
        <h2>加载失败</h2>
        <p style="color:#888;margin-top:12px">${err.message}</p>
        <a href="/" style="color:#6c63ff;display:inline-block;margin-top:16px">← 返回首页</a>
      </div>`;
  }
})();

// ── 渲染全部 ──
function renderResult(data) {
  const { profile, trajectories } = data;

  // 头部
  document.getElementById('userName').textContent = profile.name || '你';
  document.getElementById('metaInfo').textContent =
    `${trajectories.length}条轨迹 · 多样性评分: ${(data.diversity_score * 100).toFixed(0)}% · 生成于 ${new Date(data.generated_at).toLocaleString()}`;

  // 汇总表
  renderSummaryTable(trajectories);

  // 轮播
  totalSlides = trajectories.length;
  document.getElementById('counterTotal').textContent = totalSlides;

  const track = document.getElementById('carouselTrack');
  const dotsContainer = document.getElementById('carouselDots');
  const labelPreview = document.getElementById('carouselLabelPreview');

  if (!track || !dotsContainer || !labelPreview) {
    console.error('[result] 轮播 DOM 元素缺失，请检查 result.html 是否为最新版本', { track: !!track, dotsContainer: !!dotsContainer, labelPreview: !!labelPreview });
    // 降级：回退到垂直列表
    renderFallbackList(trajectories);
    return;
  }

  track.innerHTML = '';
  dotsContainer.innerHTML = '';

  trajectories.forEach((t, i) => {
    const slide = document.createElement('div');
    slide.className = 'carousel-slide';
    slide.innerHTML = createTrajectoryCardHTML(t, i, DIM_COLORS[i % DIM_COLORS.length]);
    track.appendChild(slide);

    const dot = document.createElement('button');
    dot.className = 'carousel-dot';
    dot.dataset.index = i;
    dot.setAttribute('aria-label', `轨迹 ${i + 1}: ${t.label || ''}`);
    dot.addEventListener('click', () => goToSlide(i));
    dotsContainer.appendChild(dot);
  });

  labelPreview.innerHTML = trajectories.map((t, i) =>
    `<span class="label-chip" data-index="${i}" onclick="goToSlide(${i})">${escapeHtml(t.label || `#${i + 1}`)}</span>`
  ).join('');

  // 初始化到第 1 张
  goToSlide(0, false);

  // 延迟渲染雷达图（等 DOM 布局完成）
  requestAnimationFrame(() => {
    requestAnimationFrame(() => initRadars(trajectories));
  });
}

function initRadars(trajectories) {
  trajectories.forEach((t, i) => {
    const canvas = document.getElementById(`radar${i}`);
    if (canvas && window.RadarChart) {
      const scoreValues = SCORE_DIMS.map(d => (t.scores || {})[d]?.value ?? 5);
      new RadarChart(canvas, { values: scoreValues, color: DIM_COLORS[i % DIM_COLORS.length] });
    }
  });
}

// ── 汇总表 ──
function renderSummaryTable(trajectories) {
  const tbody = document.getElementById('summaryTbody');
  tbody.innerHTML = '';
  trajectories.forEach((t, i) => {
    const scores = t.scores || {};
    const color = DIM_COLORS[i % DIM_COLORS.length];
    let html = `<tr><td style="color:${color};font-weight:600;cursor:pointer" onclick="goToSlide(${i})">#${i+1}</td>`;
    html += `<td style="text-align:left;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;color:var(--text-secondary)" onclick="goToSlide(${i})">${escapeHtml(t.label || '-')}</td>`;
    SCORE_DIMS.forEach(dim => {
      const val = scores[dim]?.value ?? '-';
      const cls = val >= 7 ? 'score-high' : val <= 4 ? 'score-low' : 'score-mid';
      html += `<td class="${cls}">${val}</td>`;
    });
    html += '</tr>';
    tbody.innerHTML += html;
  });
}

// ══════════════════════════════════════
// 轮播核心逻辑
// ══════════════════════════════════════

function goToSlide(index, animate = true) {
  if (index < 0) index = 0;
  if (index >= totalSlides) index = totalSlides - 1;
  currentSlide = index;

  const track = document.getElementById('carouselTrack');
  track.style.transition = animate ? 'transform 0.45s cubic-bezier(0.25, 1, 0.5, 1)' : 'none';
  track.style.transform = `translateX(-${currentSlide * 100}%)`;

  // 更新圆点
  document.querySelectorAll('.carousel-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === currentSlide);
  });

  // 更新标签预览高亮
  document.querySelectorAll('.label-chip').forEach((chip, i) => {
    chip.classList.toggle('active', i === currentSlide);
    if (i === currentSlide) {
      chip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  });

  // 更新计数器
  document.getElementById('counterCurrent').textContent = currentSlide + 1;

  // 箭头状态
  const prevBtn = document.getElementById('carouselPrev');
  const nextBtn = document.getElementById('carouselNext');
  prevBtn.disabled = currentSlide === 0;
  nextBtn.disabled = currentSlide === totalSlides - 1;
  prevBtn.style.opacity = currentSlide === 0 ? '0.3' : '1';
  nextBtn.style.opacity = currentSlide === totalSlides - 1 ? '0.3' : '1';

  // 当前 slide 内的雷达图确保可见（解决 display:none 时 canvas 尺寸问题）
  const activeSlide = track.children[currentSlide];
  if (activeSlide) {
    const radarCanvas = activeSlide.querySelector('.card-radar');
    if (radarCanvas && radarCanvas.offsetWidth === 0) {
      requestAnimationFrame(() => initRadarsFromData(activeSlide));
    }
  }
}

function initRadarsFromData(slide) {
  const canvas = slide.querySelector('.card-radar');
  if (!canvas || !window.RadarChart) return;
  const idx = parseInt(canvas.id.replace('radar', ''));
  // 从全局数据重新初始化 — 简化：直接用已存储的 values
  // radar-chart.js 会处理重绘
}

function nextSlide() { goToSlide(currentSlide + 1); }
function prevSlide() { goToSlide(currentSlide - 1); }

// ── 事件绑定 ──
function bindCarouselEvents() {
  const viewport = document.getElementById('carouselViewport');
  if (!viewport) return; // 降级模式不需要轮播事件

  const prevBtn = document.getElementById('carouselPrev');
  const nextBtn = document.getElementById('carouselNext');
  if (prevBtn) prevBtn.addEventListener('click', prevSlide);
  if (nextBtn) nextBtn.addEventListener('click', nextSlide);

  // 键盘
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') prevSlide();
    else if (e.key === 'ArrowRight') nextSlide();
  });

  // 触摸滑动
  viewport.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
    isDragging = true;
  }, { passive: true });

  viewport.addEventListener('touchend', (e) => {
    if (!isDragging) return;
    touchEndX = e.changedTouches[0].screenX;
    const diff = touchStartX - touchEndX;
    if (Math.abs(diff) > 50) {
      diff > 0 ? nextSlide() : prevSlide();
    }
    isDragging = false;
  }, { passive: true });

  // 鼠标拖拽（桌面端）
  let mouseStartX = 0;
  let mouseDown = false;
  viewport.addEventListener('mousedown', (e) => {
    mouseDown = true;
    mouseStartX = e.screenX;
    viewport.style.cursor = 'grabbing';
  });
  document.addEventListener('mouseup', () => {
    mouseDown = false;
    viewport.style.cursor = '';
  });
  document.addEventListener('mousemove', (e) => {
    if (!mouseDown) return;
    const diff = mouseStartX - e.screenX;
    if (Math.abs(diff) > 80) {
      diff > 0 ? nextSlide() : prevSlide();
      mouseDown = false;
      viewport.style.cursor = '';
    }
  });
}

// ── 汇总表折叠 ──
function toggleSummary() {
  const body = document.getElementById('summaryBody');
  const arrow = document.getElementById('summaryArrow');
  body.classList.toggle('collapsed');
  arrow.textContent = body.classList.contains('collapsed') ? '▶' : '▼';
}

// ── 降级：轮播 DOM 缺失时回退到垂直列表 ──
function renderFallbackList(trajectories) {
  const listEl = document.getElementById('trajectoriesList') || document.querySelector('.carousel-section');
  if (!listEl) return;

  listEl.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-muted);font-size:0.85rem">正在使用兼容模式展示</div>' +
    trajectories.map((t, i) => {
      const card = document.createElement('div');
      card.className = 'trajectory-card';
      card.style.cssText = 'margin-bottom:20px;opacity:1;transform:none;animation:fadeSlideIn 0.5s ease both;animation-delay:' + (i * 0.1) + 's';
      card.innerHTML = createTrajectoryCardHTML(t, i, DIM_COLORS[i % DIM_COLORS.length]);
      return card.outerHTML;
    }).join('');

  // 尝试渲染雷达图
  requestAnimationFrame(() => {
    trajectories.forEach((t, i) => {
      const canvas = document.getElementById(`radar${i}`);
      if (canvas && window.RadarChart) {
        const scoreValues = SCORE_DIMS.map(d => (t.scores || {})[d]?.value ?? 5);
        new RadarChart(canvas, { values: scoreValues, color: DIM_COLORS[i % DIM_COLORS.length] });
      }
    });
  });
}

// ══════════════════════════════════════
// 轨迹卡片 HTML 模板
// ══════════════════════════════════════

function createTrajectoryCardHTML(t, index, color) {
  const scores = t.scores || {};
  const timeline = t.timeline || {};
  const characters = t.key_characters || [];

  return `
    <div class="trajectory-card">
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
          <h4>关键人物</h4>
          <div class="character-list">
            ${characters.map(c => `
              <div class="character-item">
                <span class="char-name">${escapeHtml(c.name)}</span>
                <span class="char-role">· ${escapeHtml(c.role)}</span>
                ${c.description ? `<div class="char-desc">${escapeHtml(c.description)}</div>` : ''}
              </div>
            `).join('') || '<span style="color:var(--text-muted)">—</span>'}
          </div>
        </div>
        <div class="reflection-box">
          <h4>如果当初…</h4>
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
    </div>
  `;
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
