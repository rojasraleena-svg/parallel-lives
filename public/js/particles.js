/**
 * 粒子背景 — 宇宙星尘效果
 * 模拟深空中缓慢漂浮的星尘与微弱星云连线
 */
(function() {
  const canvas = document.getElementById('particles');
  if (!canvas) return;
  
  const ctx = canvas.getContext('2d');
  let mouse = { x: -1000, y: -1000 };
  let particles = [];
  let rafId = null;

  const CONFIG = {
    count: 60,           // 粒子数量
    maxDist: 140,        // 连线最大距离
    mouseRadius: 180,     // 鼠标影响半径
    baseSpeed: 0.25,     // 基础速度（慢=优雅）
    colors: [
      [129, 140, 248],   // indigo
      [167, 139, 250],   // violet
      [244, 114, 182],   // pink
      [255, 255, 255],   // white
    ]
  };

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  class Particle {
    constructor(isStar = false) {
      this.isStar = isStar;
      this.reset(true);
    }

    reset(initial = false) {
      this.x = initial ? Math.random() * canvas.width : (Math.random() < 0.5 ? -5 : canvas.width + 5);
      this.y = Math.random() * canvas.height;
      
      if (this.isStar) {
        // 星星：更亮、更大、闪烁
        this.size = Math.random() * 1.8 + 0.8;
        this.opacity = Math.random() * 0.6 + 0.2;
        this.twinkleSpeed = Math.random() * 0.02 + 0.005;
        this.twinklePhase = Math.random() * Math.PI * 2;
        const c = CONFIG.colors[Math.floor(Math.random() * CONFIG.colors.length)];
        this.color = c;
      } else {
        // 星尘：暗淡、细小
        this.size = Math.random() * 1.2 + 0.3;
        this.opacity = Math.random() * 0.3 + 0.05;
        this.color = [200, 210, 255]; // 冷白色
      }
      
      this.vx = (Math.random() - 0.5) * CONFIG.baseSpeed;
      this.vy = (Math.random() - 0.5) * CONFIG.baseSpeed * 0.7;
    }

    update(time) {
      // 鼠标排斥
      const dx = this.x - mouse.x;
      const dy = this.y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < CONFIG.mouseRadius && dist > 0) {
        const force = (CONFIG.mouseRadius - dist) / CONFIG.mouseRadius;
        this.vx += (dx / dist) * force * 0.015;
        this.vy += (dy / dist) * force * 0.015;
      }

      // 速度衰减
      this.vx *= 0.998;
      this.vy *= 0.998;

      this.x += this.vx;
      this.y += this.vy;

      // 边界循环
      if (this.x < -10) this.x = canvas.width + 10;
      if (this.x > canvas.width + 10) this.x = -10;
      if (this.y < -10) this.y = canvas.height + 10;
      if (this.y > canvas.height + 10) this.y = -10;

      // 星星闪烁
      if (this.isStar) {
        this.currentOpacity = this.opacity * 
          (0.6 + 0.4 * Math.sin(time * this.twinkleSpeed + this.twinklePhase));
      } else {
        this.currentOpacity = this.opacity;
      }
    }

    draw() {
      const [r, g, b] = this.color;
      const o = this.currentOpacity ?? this.opacity;
      
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${o})`;
      ctx.fill();

      // 星星光晕
      if (this.isStar && this.size > 1.2) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * 3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${o * 0.08})`;
        ctx.fill();
      }
    }
  }

  function connectParticles() {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < CONFIG.maxDist) {
          const opacity = 0.04 * (1 - dist / CONFIG.maxDist);
          // 渐变连线
          const grad = ctx.createLinearGradient(
            particles[i].x, particles[i].y,
            particles[j].x, particles[j].y
          );
          const [r1, g1, b1] = particles[i].color;
          const [r2, g2, b2] = particles[j].color;
          grad.addColorStop(0, `rgba(${r1},${g1},${b1},${opacity})`);
          grad.addColorStop(1, `rgba(${r2},${g2},${b2},${opacity})`);
          
          ctx.beginPath();
          ctx.strokeStyle = grad;
          ctx.lineWidth = 0.6;
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }
  }

  function init() {
    resize();
    particles = [];
    // 约20%是星星，其余是星尘
    for (let i = 0; i < CONFIG.count; i++) {
      particles.push(new Particle(i > CONFIG.count * 0.8));
    }
  }

  function animate(time) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    connectParticles();
    particles.forEach(p => { p.update(time); p.draw(); });
    
    rafId = requestAnimationFrame(animate);
  }

  // 事件监听
  window.addEventListener('resize', () => { resize(); });
  document.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  document.addEventListener('mouseleave', () => { mouse.x = -1000; mouse.y = -1000; });

  init();
  animate(0);
})();
