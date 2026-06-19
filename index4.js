(function(){
  const canvas = document.getElementById('mainCanvas');
  const ctx = canvas.getContext('2d');

  const PW = 136, PH = 112; 
  canvas.width = PW; canvas.height = PH;
  canvas.style.width = '100%'; canvas.style.height = '100%';
  ctx.imageSmoothingEnabled = false;

  const textEl = document.getElementById('text-box');
  const statusEl = document.getElementById('hud-status');
  const hintEl = document.getElementById('hint-txt');
  const root = document.getElementById('root');

  let mx = Math.floor(PW / 2), my = Math.floor(PH / 2);

  root.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mx = Math.floor((e.clientX - r.left) / r.width  * PW);
    my = Math.floor((e.clientY - r.top)  / r.height * PH);
  });

  const COLOR_BG = '#111111';
  const COLOR_GRID = '#222222';
  const COLOR_TRAY = '#2a2a2a';
  const COLOR_DARK = '#181818';

  let txtInterval = null;
  let t = 0;
  let isRoutineDone = false;
  let cleanedCount = 0;
  const NEED_CLEAN = 20;

  const ALIEN_MAP = [
    [0,0,0,1,1,1,1,1,1,0,0,0],
    [0,0,1,2,2,2,2,2,2,1,0,0],
    [0,1,2,2,2,2,2,2,2,2,1,0],
    [0,1,2,4,4,2,2,4,4,2,1,0],
    [0,1,2,4,4,2,2,4,4,2,1,0],
    [0,1,2,2,2,2,2,2,2,2,1,0],
    [0,0,1,2,2,3,3,2,2,1,0,0],
    [0,0,0,1,1,1,1,1,1,0,0,0],
    [0,0,1,1,5,5,5,5,1,1,0,0],
    [0,1,1,1,5,5,5,5,1,1,1,0]
  ];
  const AC = {1:'#2a5a18', 2:'#4aaa4a', 3:'#183018', 4:'#111', 5:'#7acc44'};

  // 1. typeText 비동기(Promise) 패턴 적용 (문장 단위 출력으로 변경)
  function typeText(str) {
    return new Promise(resolve => {
      clearInterval(txtInterval);
      textEl.textContent = ""; 
      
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
          clearInterval(txtInterval);
          resolve();
        }
      }

      nextSentence(); // 첫 문장 즉시 출력
      if (sentenceIdx < sentences.length) {
        txtInterval = setInterval(nextSentence, 800); // 0.8초 간격 이어서 출력
      }
    });
  }

  // 지연(Delay)을 위한 유틸리티 함수
  const delay = ms => new Promise(res => setTimeout(res, ms));

  // 2. Class 패턴 도입: 이산화탄소 파티클 캡슐화
  class Co2Particle {
    constructor() {
      this.x = 20 + Math.random() * (PW - 40);
      this.y = 25 + Math.random() * (PH - 50);
      this.vx = (Math.random() - 0.5) * 0.4;
      this.vy = (Math.random() - 0.5) * 0.4;
      this.size = 2 + Math.floor(Math.random() * 2);
      this.active = true;
    }

    updateAndDraw(ctx, mx, my, ax, ay) {
      if (!this.active) return false;
      
      this.x += this.vx; 
      this.y += this.vy;
      
      if (this.x < 26 || this.x > PW - 26) this.vx *= -1;
      if (this.y < 30 || this.y > PH - 16) this.vy *= -1;

      const px = Math.floor(this.x);
      const py = Math.floor(this.y);
      const isLit = Math.hypot(mx - this.x, my - this.y) < 16;
      
      ctx.fillStyle = isLit ? 'rgba(74, 170, 74, 0.85)' : 'rgba(40, 80, 40, 0.35)';
      ctx.fillRect(px, py, this.size, this.size);

      // 외계인(ax, ay)과 닿았는지 판별
      if (isLit && Math.hypot(ax - this.x, ay - this.y) < 7) {
        this.active = false;
        return true; // 정화됨
      }
      return false;
    }
  }

  // 3. Class 패턴 도입: 외계인 객체화
  class Alien {
    constructor() {
      this.x = PW * 0.8;
      this.y = PH * 0.5;
    }

    updateAndDraw(ctx, t, mx, my, isRoutineDone) {
      if (!isRoutineDone) {
        this.x = parseFloat((this.x + (mx - this.x) * 0.05).toFixed(2));
        this.y = parseFloat((this.y + (my - this.y) * 0.05).toFixed(2));
      } else {
        this.x = parseFloat((this.x + (PW * 0.85 - this.x) * 0.05).toFixed(2));
        this.y = parseFloat((this.y + (PH * 0.45 - this.y) * 0.05).toFixed(2));
      }

      const bob = Math.sin(t * 1.5) * 0.8;
      const ps = 2; 
      const ox = Math.floor(this.x - (ALIEN_MAP[0].length * ps) / 2);
      const oy = Math.floor(this.y - (ALIEN_MAP.length * ps) / 2);

      ALIEN_MAP.forEach((row, ry) => row.forEach((v, rx) => {
        if (!v) return;
        ctx.fillStyle = AC[v];
        ctx.fillRect(ox + rx * ps, Math.floor(oy + ry * ps + bob), ps, ps);
      }));

      if (!isRoutineDone) {
        ctx.fillStyle = '#888'; 
        ctx.fillRect(Math.floor(this.x) - 8, Math.floor(this.y + bob) + 4, 4, 3);
      }
    }
  }

  // 객체 초기화 (Array.from 활용)
  const co2Particles = Array.from({length: NEED_CLEAN}, () => new Co2Particle());
  const alien = new Alien();

  function drawBg() {
    ctx.fillStyle = COLOR_BG; 
    ctx.fillRect(0, 0, PW, PH);
    
    ctx.strokeStyle = COLOR_GRID; 
    ctx.lineWidth = 0.5;
    for(let i=0; i<PW; i+=12) { 
      ctx.beginPath(); 
      ctx.moveTo(i, 0); 
      ctx.lineTo(i, PH); 
      ctx.stroke(); 
    }

    ctx.fillStyle = COLOR_TRAY; 
    ctx.fillRect(24, 28, PW-48, PH-42);
    ctx.strokeStyle = COLOR_GRID; 
    ctx.lineWidth = 1; 
    ctx.strokeRect(24, 28, PW-48, PH-42);
    ctx.fillStyle = COLOR_DARK; 
    ctx.fillRect(30, 34, PW-60, PH-54);
  }

  function loop() {
    t += 0.016;
    drawBg();

    // 4. 파티클 업데이트 및 정화 카운트 계산
    co2Particles.forEach(p => {
      const isCleaned = p.updateAndDraw(ctx, mx, my, alien.x, alien.y);
      if (isCleaned) cleanedCount++;
    });

    // 5. 씬 전환 비동기 로직 (콜백 지옥 해결)
    if (cleanedCount >= NEED_CLEAN && !isRoutineDone) {
      isRoutineDone = true;
      statusEl.textContent = "SYSTEM // AIR_RESTORED";
      hintEl.textContent = "SUCCESS // CO2 CLEAR";
      hintEl.style.color = '#7acc44';
      
      (async () => {
        await typeText("외계인과 힘을 합쳐 사방을 짓누르던 이산화탄소 입자들을 전부 포획했다. 가스 구름이 걷히며, 마침내 시원하고 맑은 숨을 온전하게 쉴 수 있게 되었다...!");
        await delay(5000); // setTimeout 대신 비동기 대기
        
      
        window.location.href = 'index5.html'; 
      })();
    }

    alien.updateAndDraw(ctx, t, mx, my, isRoutineDone);

    // 랜턴 조명 효과 그리기
    if (!isRoutineDone) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath(); 
      ctx.arc(mx, my, 15, 0, Math.PI * 2); 
      ctx.stroke();
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.beginPath(); 
      ctx.arc(mx, my, 15, 0, Math.PI * 2); 
      ctx.fill();
    }

    requestAnimationFrame(loop);
  }

  typeText("정신을 차리니 고독한 흑백의 공간 속에 선명한 초록색 외계인이 서 있었다. 그는 말없이 내 손에 전등을 쥐어주며, 내 호흡이 만들어낸 유독한 녹색 이산화탄소 입자들을 가리켰다.");
  loop();
})();