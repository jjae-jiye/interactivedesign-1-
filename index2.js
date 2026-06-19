(function(){
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const PW = 136, PH = 112;
  canvas.width = PW; canvas.height = PH;
  ctx.imageSmoothingEnabled = false;

  const textEl = document.getElementById('text-box');
  const btn = document.getElementById('btn');
  const hudR = document.getElementById('hud-r');

  let phase = 'idle';
  let approachT = 0;
  let impactT = 0;
  let blackoutT = 0;
  let flashAlpha = 0;
  let shakeX = 0, shakeY = 0;
  let debris = [], smoke = [];
  let warnBlink = 0;

  // 운석 2.5초 만에 꽉 채움
  const APPROACH_DUR = 2.5;

  btn.addEventListener('click', () => {
    if (phase !== 'idle') return;
    phase = 'approach';
    btn.style.opacity = '0'; btn.disabled = true;
    hudR.textContent = '⚠ OBJECT DETECTED';
    hudR.style.color = '#7a6010';
    typeText('..어? 저게 뭐지—');
  });

  // 1. 유틸리티: Promise 기반 지연 함수
  const delay = ms => new Promise(res => setTimeout(res, ms));

  // 2. typeText를 비동기(Promise) 함수로 개선 (문장 단위 출력)
  let typingInterval = null;
  function typeText(str) {
    return new Promise(resolve => {
      clearInterval(typingInterval);
      textEl.textContent = ''; 
      
      // 마침표, 느낌표, 물음표, 줄바꿈 단위로 문장 쪼개기
      const sentences = str.match(/[^.!?\n]+[.!?\n]*/g) || [str];
      let sentenceIdx = 0;
      let currentText = "";

      function nextSentence() {
        if (sentenceIdx < sentences.length) {
          currentText += sentences[sentenceIdx];
          textEl.textContent = currentText;
          sentenceIdx++;
        }
        if (sentenceIdx >= sentences.length) {
          clearInterval(typingInterval);
          resolve();
        }
      }

      // 씬3의 폭발 연출 타이밍을 맞추기 위해 첫 문장은 즉시 출력
      nextSentence();
      
      // 다음 문장이 있다면 0.8초(800ms) 간격으로 이어서 출력
      if (sentenceIdx < sentences.length) {
        typingInterval = setInterval(nextSentence, 800);
      }
    });
  }

  // 3. Class 패턴 적용: 별, 파티클 객체화
  class Star {
    constructor() {
      this.x = Math.random() * PW;
      this.y = Math.random() * PH;
      this.ph = Math.random() * Math.PI * 2;
      this.sp = 0.01 + Math.random() * 0.02;
    }
    draw(ctx) {
      this.ph += this.sp;
      const c = Math.floor((0.3 + 0.7 * (0.5 + 0.5 * Math.sin(this.ph))) * 150 + 20);
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.fillRect(Math.floor(this.x), Math.floor(this.y), 1, 1);
    }
  }
  const stars = Array.from({length: 55}, () => new Star());

  class Particle {
    constructor(cx, cy, isSmoke) {
      const a = Math.random() * Math.PI * 2;
      this.isSmoke = isSmoke;
      this.life = 1;
      
      if (isSmoke) {
        const sp = 0.08 + Math.random() * 0.4;
        this.x = cx + (Math.random() - 0.5) * 6;
        this.y = cy + (Math.random() - 0.5) * 6;
        this.vx = Math.cos(a) * sp * 0.3;
        this.vy = -0.08 - Math.random() * 0.25;
        this.decay = 0.007 + Math.random() * 0.012;
        this.size = 2 + Math.floor(Math.random() * 5);
      } else {
        const sp = 0.4 + Math.random() * 1.8;
        this.x = cx;
        this.y = cy;
        this.vx = Math.cos(a) * sp;
        this.vy = Math.sin(a) * sp;
        this.decay = 0.018 + Math.random() * 0.035;
        this.size = Math.random() > 0.5 ? 2 : 1;
        this.c = 40 + Math.floor(Math.random() * 160);
      }
    }

    update() {
      this.x += this.vx;
      this.y += this.vy;
      if (!this.isSmoke) this.vy += 0.05; // 파편에만 중력 적용
      this.life -= this.decay;
    }

    draw(ctx) {
      const px = Math.floor(this.x);
      const py = Math.floor(this.y);
      
      if (this.isSmoke) {
        const c = Math.floor(45 * this.life);
        const s = Math.max(1, Math.floor(this.size * (0.4 + this.life * 0.6)));
        ctx.fillStyle = `rgb(${c},${c},${c})`;
        ctx.fillRect(Math.floor(px - s / 2), Math.floor(py - s / 2), s, s);
      } else {
        const c = Math.floor(this.c * this.life);
        ctx.fillStyle = `rgb(${c},${c},${c})`;
        ctx.fillRect(px, py, this.size, this.size);
      }
    }
  }

  function fillCircle(cx, cy, r, col) {
    ctx.fillStyle = col;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (dx*dx + dy*dy <= r*r)
          ctx.fillRect(Math.floor(cx+dx), Math.floor(cy+dy), 1, 1);
  }

  function drawMeteor(cx, cy, r) {
    if (r < 1) return;
    fillCircle(cx, cy, r, '#555');
    // 울퉁불퉁
    [[0.3,0.82], [1.0,0.88], [1.8,0.76], [2.6,0.86], [3.4,0.80], [4.2,0.88], [5.0,0.78], [5.8,0.86]].forEach(([a,d]) => {
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(
        Math.floor(cx + Math.cos(a) * r * d), 
        Math.floor(cy + Math.sin(a) * r * d), 
        Math.max(1, Math.floor(r * 0.22)), 
        Math.max(1, Math.floor(r * 0.18))
      );
    });
    // 하이라이트
    if (r > 2) fillCircle(cx - Math.floor(r * 0.28), cy - Math.floor(r * 0.28), Math.max(1, Math.floor(r * 0.26)), '#999');
    // 꼬리
    for (let i = 1; i <= Math.floor(r * 2); i++) {
      const tw = Math.max(1, Math.floor(r * (1 - i / (r * 2.2))));
      const tc = Math.floor(55 * (1 - i / (r * 2.2)));
      ctx.fillStyle = `rgb(${tc},${tc},${tc})`;
      ctx.fillRect(Math.floor(cx - tw / 2), Math.floor(cy - r - i), tw, 1);
    }
  }

  function spawnParticles() {
    const cx = PW / 2, cy = PH / 2;
    debris = Array.from({length: 50}, () => new Particle(cx, cy, false));
    smoke = Array.from({length: 30}, () => new Particle(cx, cy, true));
  }

  function updateAndDrawParticles() {
    debris.forEach(p => p.update());
    smoke.forEach(p => p.update());
    
    debris = debris.filter(p => p.life > 0);
    smoke = smoke.filter(p => p.life > 0);
    
    debris.forEach(p => p.draw(ctx));
    smoke.forEach(p => p.draw(ctx));
  }

  function loop() {
    shakeX *= 0.65; 
    shakeY *= 0.65;
    
    ctx.save();
    ctx.translate(Math.round(shakeX), Math.round(shakeY));
    ctx.fillStyle = '#000'; 
    ctx.fillRect(-8, -8, PW + 16, PH + 16);
    
    stars.forEach(s => s.draw(ctx));

    if (phase === 'approach') {
      approachT += 0.016;
      const progress = Math.min(1, approachT / APPROACH_DUR);
      // 지수 곡선 — 처음엔 작고 끝에 급격히 커짐
      const eased = Math.pow(progress, 2.5);
      const r = Math.max(1, Math.floor(eased * 58));

      drawMeteor(PW/2, PH/2, r);

      // 경고 깜빡
      warnBlink += 0.12;
      if (progress > 0.3) {
        hudR.style.color = Math.sin(warnBlink * 6) > 0 ? '#cc8820' : '#4a3008';
        hudR.textContent = '!!! COLLISION !!!';
      }
      if (progress > 0.6) {
        textEl.textContent = '피할 수가—';
        shakeX = (Math.random() - 0.5) * 2 * progress;
        shakeY = (Math.random() - 0.5) * 2 * progress;
      }

      if (r >= 55) {
        phase = 'impact'; 
        impactT = 0; 
        flashAlpha = 1;
        shakeX = 10; 
        shakeY = 8;
        
        spawnParticles();
        hudR.textContent = '!!! IMPACT !!!'; 
        hudR.style.color = '#cc3010';
        textEl.textContent = '';
        
        // 충돌 직후 연출
        setTimeout(() => typeText('꽝!!'), 80);
        setTimeout(() => { 
          textEl.textContent = ''; 
          hudR.textContent = ''; 
          phase = 'smoke'; 
          impactT = 0; 
        }, 1000);
      }
    }

    if (phase === 'impact') {
      impactT += 0.016;
      if (flashAlpha > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flashAlpha})`;
        ctx.fillRect(-8, -8, PW + 16, PH + 16);
        flashAlpha -= 0.07;
      }
      shakeX = (Math.random() - 0.5) * 14;
      shakeY = (Math.random() - 0.5) * 12;
      updateAndDrawParticles();
    }

    if (phase === 'smoke') {
      impactT += 0.016;
      shakeX = (Math.random() - 0.5) * Math.max(0, 5 - impactT * 3);
      shakeY = (Math.random() - 0.5) * Math.max(0, 4 - impactT * 3);
      updateAndDrawParticles();
      
      // ===== 4번으로 넘어가는 핵심 로직 (async/await 콜백 지옥 탈출) =====
      if (impactT > 2 && debris.length < 3 && smoke.length < 3) {
        phase = 'blackout'; 
        blackoutT = 0;
        
        // 동기적인 흐름처럼 자연스럽게 씬 전환
        (async () => {
          await delay(600);
          await typeText('...');
          await delay(1400); // 이전 대기 시간과 간격 맞춤
          await typeText('교신이\n끊겼다.');
          await delay(1500);
          window.location.href = 'index3.html';
        })();
      }
      // ==========================================================
    }

    if (phase === 'blackout') {
      blackoutT += 0.016;
      updateAndDrawParticles();
      
      // 노이즈
      if (blackoutT < 1.5 && Math.random() > 0.4) {
        for (let i = 0; i < 10; i++) {
          const c = Math.floor(Math.random() * 50 + 5);
          ctx.fillStyle = `rgb(${c},${c},${c})`;
          ctx.fillRect(
            Math.floor(Math.random() * PW), 
            Math.floor(Math.random() * PH), 
            Math.random() > 0.6 ? 2 : 1, 
            1
          );
        }
      }
      const ba = Math.min(1, blackoutT * 0.5);
      ctx.fillStyle = `rgba(0,0,0,${ba})`;
      ctx.fillRect(-8, -8, PW + 16, PH + 16);
    }

    ctx.restore();
    requestAnimationFrame(loop);
  }

  loop();
})();