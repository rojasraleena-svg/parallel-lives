/**
 * Canvas 雷达图组件
 */
class RadarChart {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
    
    // 默认配置
    this.config = {
      labels: ['收入', '成就', '幸福', '健康', '关系', '自我实现', '满意度'],
      values: [5, 5, 5, 5, 5, 5, 5],
      maxValue: 10,
      levels: 4,
      color: '#6c63ff',
      fillColor: 'rgba(108, 99, 255, 0.15)',
      strokeColor: '#6c63ff',
      glowColor: 'rgba(108, 99, 255, 0.4)',
      labelColor: '#8888a0',
      gridColor: 'rgba(255,255,255,0.06)',
      fontSize: 11,
      animationDuration: 800,
      ...options
    };

    this.animationProgress = 0;
    this.resize();
    this.animate();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * this.dpr;
    this.canvas.height = rect.height * this.dpr;
    this.ctx.scale(this.dpr, this.dpr);
    this.width = rect.width;
    this.height = rect.height;
    this.centerX = this.width / 2;
    this.centerY = this.height / 2;
    this.radius = Math.min(this.width, this.height) / 2 - 28;
  }

  animate() {
    const start = performance.now();
    const duration = this.config.animationDuration;

    const tick = (now) => {
      const elapsed = now - start;
      this.animationProgress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      this.animationProgress = 1 - Math.pow(1 - this.animationProgress, 3);
      this.draw();
      if (this.animationProgress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  draw() {
    const { ctx, config, centerX, centerY, radius } = this;
    const { labels, values, maxValue, levels } = config;
    const sides = labels.length;
    const angleStep = (Math.PI * 2) / sides;

    ctx.clearRect(0, 0, this.width, this.height);

    // 绘制网格
    for (let level = 1; level <= levels; level++) {
      const r = (radius / levels) * level;
      ctx.beginPath();
      for (let i = 0; i <= sides; i++) {
        const angle = i * angleStep - Math.PI / 2;
        const x = centerX + Math.cos(angle) * r;
        const y = centerY + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = config.gridColor;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 绘制轴线
    for (let i = 0; i < sides; i++) {
      const angle = i * angleStep - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius);
      ctx.strokeStyle = config.gridColor;
      ctx.stroke();

      // 标签
      const labelRadius = radius + 16;
      const lx = centerX + Math.cos(angle) * labelRadius;
      const ly = centerY + Math.sin(angle) * labelRadius;
      ctx.fillStyle = config.labelColor;
      ctx.font = `${config.fontSize}px -apple-system, "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[i], lx, ly);
    }

    // 绘制数据区域
    ctx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const idx = i % sides;
      const value = values[idx] || 0;
      const animatedValue = value * this.animationProgress;
      const r = (animatedValue / maxValue) * radius;
      const angle = idx * angleStep - Math.PI / 2;
      const x = centerX + Math.cos(angle) * r;
      const y = centerY + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();

    // 填充
    ctx.fillStyle = config.fillColor;
    ctx.fill();

    // 描边（发光效果）
    ctx.save();
    ctx.shadowColor = config.glowColor;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = config.strokeColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 数据点
    for (let i = 0; i < sides; i++) {
      const value = values[i] || 0;
      const animatedValue = value * this.animationProgress;
      const r = (animatedValue / maxValue) * radius;
      const angle = i * angleStep - Math.PI / 2;
      const x = centerX + Math.cos(angle) * r;
      const y = centerY + Math.sin(angle) * r;

      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = config.color;
      ctx.fill();
    }
  }

  update(newValues) {
    this.config.values = newValues;
    this.animationProgress = 0;
    this.animate();
  }
}

// 导出供全局使用
window.RadarChart = RadarChart;
