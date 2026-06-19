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
  let mode = 'DISASTER';
  let talkIdx = 0;

  const talks = [
    "시스템: [파지지지직—!! WARNING] 영양 액체 배관이 파손되어 다양한 크기의 물방울들이 천장에서 쏟아집니다!",
    "외계인: \"내가 머리 위에 양동이를 이고 네 마우스 움직임을 그대로 졸졸 따라다닐게!!\"",
    "외계인: \"마우스를 좌우로 움직여서 하늘에서 불규칙하게 뚝뚝 떨어지는 물방울들을 양동이로 안전하게 받아내자!\""
  ];

  // 1. 유틸리티 함수: 지연 대기
  const delay = ms => new Promise(res => setTimeout(res, ms));

  // 2. 비동기(Promise) 기반 텍스트 타이핑 효과 (문장 단위 출력으로 변경)
  let txtInterval = null;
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

  root.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mx = Math.floor((e.clientX - r.left) / r.width  * PW);
    my = Math.floor((e.clientY - r.top)  / r.height * PH);
  });

  // 3. Switch문을 활용한 상태 관리 개선
  root.addEventListener('mousedown', () => {
    switch (mode) {
      case 'TALK':
        talkIdx++;
        if (talkIdx < talks.length) {
          typeText(talks[talkIdx]);
        } else {
          mode = 'JUGGLING';
          statusEl.textContent = "ROUTINE: BUCKET CATCH";
          hintEl.textContent = "INTERACTION // 마우스를 좌우로 움직여 외계인의 양동이 위치를 맞추고 떨어지는 물방울을 수집하세요.";
          typeText("하늘에서 다양한 크기의 물방울들이 떨어진다! 마우스를 좌우로 움직여 외계인 머리 위 양동이로 쏙 받아내자!");
          liquidDrops = Array.from({ length: 4 }, () => new LiquidDrop(true));
        }
        break;
    }
  });

  const COLOR_BG = '#111111';
  const COLOR_GRID = '#222222';
  const COLOR_PANEL = '#262626';

  let t = 0;
  let score = 0;
  const GOAL_SCORE = 12; 

  function fillCircle(cx, cy, r, col) {
    ctx.fillStyle = col;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (dx*dx + dy*dy <= r*r)
          ctx.fillRect(Math.floor(cx)+dx, Math.floor(cy)+dy, 1, 1);
  }

  // 4. Class 패턴 도입: 물방울 객체화
  class LiquidDrop {
    constructor(isInitial = false) {
      this.x = 16 + Math.random() * (PW - 32);
      this.y = isInitial ? -10 - (Math.random() * 50) : -10;
      this.vy = 0.22 + Math.random() * 0.16;
      this.r = 3 + Math.floor(Math.random() * 4);
    }

    reset() {
      this.x = 16 + Math.random() * (PW - 32);
      this.y = -10;
      this.vy = 0.22 + Math.random() * 0.16;
      this.r = 3 + Math.floor(Math.random() * 4);
    }

    update() {
      this.y += this.vy;
    }

    draw(ctx, t) {
      const blobR = this.r + Math.sin(t * 5 + this.x) * 0.2;
      fillCircle(this.x, this.y, Math.floor(blobR) + 1, 'rgba(138, 180, 248, 0.25)');
      fillCircle(this.x, this.y, Math.floor(blobR), '#8ab4f8');
    }
  }

  // 5. Class 패턴 도입: 외계인 객체화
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

  class Alien {
    constructor() {
      this.x = PW / 2;
      this.y = PH - 24;
    }

    update(mx, currentMode) {
      if (currentMode === 'JUGGLING') {
        this.x += (mx - this.x) * 0.25; 
        this.x = Math.max(14, Math.min(PW - 14, this.x)); 
      }
    }

    draw(ctx, t) {
      const alienBob = Math.sin(t * 1.5) * 0.4;
      const ps = 2;
      const ox = Math.floor(this.x - (ALIEN_MAP[0].length * ps) / 2);
      const oy = Math.floor(this.y - (ALIEN_MAP.length * ps) / 2);

      ALIEN_MAP.forEach((row, ry) => row.forEach((v, rx) => {
        if (!v) return;
        ctx.fillStyle = AC[v];
        ctx.fillRect(ox + rx * ps, Math.floor(oy + ry * ps + alienBob), ps, ps);
      }));
    }
  }

  const alien = new Alien();
  let liquidDrops = [];

  function drawBg(t) {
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
  }

  function loop() {
    t += 0.016;
    drawBg(t);

    ctx.fillStyle = COLOR_PANEL; 
    ctx.fillRect(110, 16, 16, 16);
    ctx.strokeStyle = '#333'; 
    ctx.strokeRect(110, 16, 16, 16);

    alien.update(mx, mode);

    const alienBob = Math.sin(t * 1.5) * 0.4;
    const bX = Math.floor(alien.x) - 10;
    const bY = Math.floor(alien.y + alienBob) - 14; 
    const bW = 20;
    const bH = 10;

    if (mode === 'JUGGLING') {
      liquidDrops.forEach(p => {
        p.update();

        // 양동이 충돌 판정
        if (p.y >= bY && p.y <= bY + 4) {
          if (p.x >= bX && p.x <= bX + bW) {
            score++;
            p.reset();

            // 6. async/await를 이용한 비동기 씬 전환 제어
            if (score >= GOAL_SCORE && mode !== 'END') {
              mode = 'END';
              statusEl.textContent = "SYSTEM // PURIFY_STABLE";
              
              (async () => {
                await typeText("하늘에서 떨어지는 위험 액체들을 마우스를 움직여 양동이에 전부 모았다! 시스템이 안정화된다.");
                await delay(4000);
                
                window.location.href = 'index7.html';
              })();
            } else if (mode !== 'END') {
              typeText(`양동이에 물방울을 받았습니다! (수집 성공: ${score}/${GOAL_SCORE})`);
            }
          }
        }

        if (p.y > PH + p.r) {
          p.reset();
        }

        p.draw(ctx, t);
      });
    }

    if (mode === 'DISASTER') {
      const initBall = {x: 40, y: 35};
      fillCircle(initBall.x, initBall.y, 6, '#8ab4f8');
      if (t > 1.0) {
        mode = 'TALK';
        statusEl.textContent = "ALERT // HYDRO_DISRUPTION";
        typeText(talks[0]);
      }
    }

    alien.draw(ctx, t);

    if (mode === 'JUGGLING' || mode === 'END') {
      ctx.fillStyle = '#2d2d2d'; 
      ctx.fillRect(bX, bY, bW, bH); 
      ctx.strokeStyle = '#444'; 
      ctx.lineWidth = 1; 
      ctx.strokeRect(bX, bY, bW, bH); 
      
      if (score > 0 || mode === 'END') {
        ctx.fillStyle = '#8ab4f8';
        const waterFillH = mode === 'END' ? bH - 1 : Math.max(1, Math.floor((bH - 1) * (score / GOAL_SCORE)));
        ctx.fillRect(bX + 1, bY + bH - waterFillH, bW - 2, waterFillH);
      }
    }

    ctx.fillStyle = '#666'; 
    ctx.fillRect(mx - 1, my - 2, 3, 4);

    requestAnimationFrame(loop);
  }

  typeText("목이 너무 탄다. 배식관 압력 제어 미스로 무중력 허공 위로 소중한 수분 방울들이 새어 나가기 시작했다.");
  loop();
})();