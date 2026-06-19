(function(){
  const canvas = document.getElementById('mainCanvas');
  const ctx = canvas.getContext('2d');

  const PW = 136, PH = 112; 
  canvas.width = PW; canvas.height = PH;
  canvas.style.width = '100%'; canvas.style.height = '100%';
  ctx.imageSmoothingEnabled = false;

  const textEl = document.getElementById('text-box');
  const o2El = document.getElementById('hud-o2');
  const hintEl = document.getElementById('hint-txt');
  const root = document.getElementById('root');

  let mx = Math.floor(PW / 2), my = Math.floor(PH / 2);

  root.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mx = Math.floor((e.clientX - r.left) / r.width  * PW);
    my = Math.floor((e.clientY - r.top)  / r.height * PH);
  });

  // 파란색을 완전히 배제한 순수 무채색(흑백) 팔레트
  const COLOR_BG = '#111111';
  const COLOR_GRID = '#222222';
  const COLOR_TRAY = '#2a2a2a';
  const COLOR_PACK = '#555555';
  const COLOR_DARK = '#181818';

  let o2 = 35;
  let txtInterval = null;
  let isTransitioning = false;
  let isPackOpened = false;
  let blackoutAlpha = 0;

  // 식량 및 연기 파티클 데이터
  let foodParticles = [];
  let co2Smokes = []; 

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

  // 2. Class 패턴 도입: 별, 식량, 연기 객체화 및 렌더링 최적화
  class Star {
    constructor() {
      this.x = Math.floor(Math.random() * PW);
      this.y = Math.floor(Math.random() * PH);
      this.phase = Math.random() * Math.PI * 2;
      this.spd = 0.02;
    }
    draw(ctx, t) {
      const a = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(this.phase + t * this.spd));
      const c = Math.floor(a * 40 + 15);
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.fillRect(this.x, this.y, 1, 1);
    }
  }

  class FoodParticle {
    constructor() {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.4 + Math.random() * 0.8;
      this.x = PW / 2;
      this.y = PH / 2;
      this.vx = Math.cos(a) * spd;
      this.vy = Math.sin(a) * spd;
      this.type = Math.random() > 0.5 ? 'block' : 'tube'; 
      this.w = 4 + Math.floor(Math.random() * 3);
      this.h = 2 + Math.floor(Math.random() * 2);
    }
    updateAndDraw(ctx) {
      this.x += this.vx; 
      this.y += this.vy;
      if (this.x < 26 || this.x > PW - 26) this.vx *= -1;
      if (this.y < 32 || this.y > PH - 18) this.vy *= -1;
      
      const px = Math.floor(this.x);
      const py = Math.floor(this.y);
      
      ctx.fillStyle = COLOR_PACK;
      if (this.type === 'block') {
        ctx.fillRect(px, py, this.w, this.h);
        ctx.fillStyle = '#888'; 
        ctx.fillRect(px + 1, py + 1, 1, 1);
      } else {
        ctx.fillRect(px, py, this.w + 2, 2);
        ctx.fillStyle = '#111'; 
        ctx.fillRect(px, py, 1, 2); 
      }
    }
  }

  class Co2Smoke {
    constructor() {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.2 + Math.random() * 0.5;
      this.x = PW / 2 + (Math.random() - 0.5) * 10;
      this.y = PH / 2 + (Math.random() - 0.5) * 10;
      this.vx = Math.cos(a) * spd;
      this.vy = Math.sin(a) * spd;
      this.size = 2 + Math.floor(Math.random() * 3);
      this.alpha = 0.6 + Math.random() * 0.4;
    }
    updateAndDraw(ctx) {
      this.x += this.vx; 
      this.y += this.vy;
      this.size += 0.02;
      this.alpha = Math.max(0, this.alpha - 0.002);
      
      const px = Math.floor(this.x - this.size / 2);
      const py = Math.floor(this.y - this.size / 2);
      const s = Math.floor(this.size);
      
      ctx.fillStyle = `rgba(50, 110, 35, ${this.alpha})`;
      ctx.fillRect(px, py, s, s);
    }
  }

  const stars = Array.from({length: 25}, () => new Star());

  // 3. Array.from 적용으로 객체 생성 최적화
  function openSpacePack() {
    isPackOpened = true;
    foodParticles = Array.from({ length: 15 }, () => new FoodParticle());
  }

  function emitCo2Smoke() {
    const newSmokes = Array.from({ length: 8 }, () => new Co2Smoke());
    co2Smokes.push(...newSmokes);
  }

  root.addEventListener('mousedown', () => {
    if (isTransitioning) return;

    if (!isPackOpened) {
      openSpacePack();
      typeText("배식 보관함을 열었다. 밀봉이 풀리자 압축된 우주 식량 블록과 튜브들이 중력을 잃고 허공으로 둥둥 떠오른다.");
      hintEl.textContent = "ALERT // RESPIRATORY GASES ACCUMULATING";
    } else {
      o2 = Math.max(0, o2 - 5);
      o2El.textContent = `O2 LEVEL: ${o2}%`;
      emitCo2Smoke();
      typeText("잡으려고 손을 뻗을 때마다 관성 때문에 식량이 더 멀리 밀려난다. 허공에 가쁜 숨을 내뱉는다.");
    }
  });

  function drawBg(t) {
    ctx.fillStyle = COLOR_BG; 
    ctx.fillRect(0, 0, PW, PH);
    
    stars.forEach(s => s.draw(ctx, t));
    
    ctx.strokeStyle = COLOR_GRID; 
    ctx.lineWidth = 0.5;
    for(let i=0; i<PW; i+=12) { 
      ctx.beginPath(); 
      ctx.moveTo(i, 0); 
      ctx.lineTo(i, PH); 
      ctx.stroke(); 
    }
  }

  let t = 0;
  function loop() {
    t += 0.016;
    drawBg(t);

    // 흑백 기계식 배식대
    ctx.fillStyle = COLOR_TRAY; ctx.fillRect(24, 30, PW-48, PH-44);
    ctx.strokeStyle = COLOR_GRID; ctx.lineWidth = 1; ctx.strokeRect(24, 30, PW-48, PH-44);
    ctx.fillStyle = COLOR_DARK; ctx.fillRect(30, 36, PW-60, PH-56);

    if (!isPackOpened) {
      ctx.fillStyle = COLOR_PACK; ctx.fillRect(PW/2 - 14, PH/2 - 10, 28, 20);
      ctx.strokeStyle = COLOR_GRID; ctx.strokeRect(PW/2 - 14, PH/2 - 10, 28, 20);
      ctx.fillStyle = COLOR_BG; ctx.fillRect(PW/2 - 8, PH/2 - 2, 16, 2);
    } else {
      // 1. 식량이 중력 없이 화면 안을 유영
      foodParticles.forEach(p => p.updateAndDraw(ctx));

      // 2. 가만히 있어도 시간이 흐르면 이산화탄소 연기가 자동으로 조금씩 계속 뿜어짐
      if (t % 0.5 < 0.02) {
        emitCo2Smoke();
      }

      // 3. 녹색 연기 파티클들이 사방으로 확산되며 화면을 점차 메움
      co2Smokes.forEach(p => p.updateAndDraw(ctx));

      if (t % 1 < 0.02 && o2 > 0) {
        o2 = Math.max(0, o2 - 1);
        o2El.textContent = `O2 LEVEL: ${o2}%`;
      }
    }

    // 흑백 커서
    ctx.fillStyle = '#555'; ctx.fillRect(mx - 1, my - 2, 3, 4);

    // 트리거: 산소 고갈 및 질식 암전
    if (o2 <= 0 && !isTransitioning) {
      isTransitioning = true;
      hintEl.textContent = "EMERGENCY // OXYGEN DEPLETED";
      typeText("대류가 없다... 내뱉은 호흡이 가스 구름이 되어 내 얼굴을 가둔다. 시야가 녹색으로 흐려진ㄷ...");
    }

    // ===== 5번으로 넘어가는 핵심 로직 =====
    if (isTransitioning) {
      blackoutAlpha = Math.min(1, blackoutAlpha + 0.008);
      ctx.fillStyle = `rgba(0, 0, 0, ${blackoutAlpha})`;
      ctx.fillRect(0, 0, PW, PH);
      
      if (blackoutAlpha >= 1) {
        ctx.fillStyle = '#000'; ctx.fillRect(0,0,PW,PH);
        
        window.location.href = 'index4.html';
      }
    }
    // ==========================================================

    requestAnimationFrame(loop);
  }

  typeText("환풍기 정지. 중력이 없어 공기가 흐르지 않는 선내.\n내가 내뱉은 숨을 스스로 털어내지 않으면, 그 자리에 고인 이산화탄소에 질식하게 된다.");
  loop();
})();