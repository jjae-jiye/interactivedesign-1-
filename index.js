(function(){
  const canvas = document.getElementById('mainCanvas');
  const ctx = canvas.getContext('2d');

  // 저해상도 픽셀 캔버스
  const PW = 136, PH = 112; // 실제 픽셀 해상도 (5x 확대)
  canvas.width = PW;
  canvas.height = PH;

  // display size
  const root = document.getElementById('root');
  canvas.style.width = '100%';
  canvas.style.height = '100%';

  ctx.imageSmoothingEnabled = false;

  const textEl = document.getElementById('text-box');
  const btn = document.getElementById('btn');
  const hudAlt = document.getElementById('hud-alt');
  const sigEl = document.getElementById('signal');

  const scenes = [
    { text: "지구를 떠난다.", alt: "ALT: 120 km",   signal: "SIGNAL ██████████ 100%", earthR: 28 },
    { text: "대기권을 벗어난다.\n구름이 아래로.", alt: "ALT: 800 km",   signal: "SIGNAL ████████░░  78%", earthR: 20 },
    { text: "소중한 사람들이\n저 작은 구체 안에 있다.", alt: "ALT: 4,200 km", signal: "SIGNAL █████░░░░░  52%", earthR: 13 },
    { text: "지구가 손바닥만해졌다.\n아무 소리도 없다.", alt: "ALT: 18,000 km",signal: "SIGNAL ███░░░░░░░  28%", earthR: 7  },
    { text: "이제\n혼자다.",               alt: "ALT: ∞",         signal: "SIGNAL ░░░░░░░░░░  00%", earthR: 3  },
  ];

  let sceneIdx = 0;
  let charIdx = 0;
  let typingInterval = null;
  let animR = scenes[0].earthR;

  // 1. typeText 비동기(Promise) 패턴 적용 (문장 단위 출력으로 변경)
  function typeText(str) {
    return new Promise(resolve => {
      clearInterval(typingInterval);
      textEl.textContent = ""; 
      
      // 마침표, 느낌표, 물음표, 줄바꿈 단위로 문장 쪼개기
      const sentences = str.match(/[^.!?\n]+[.!?\n]*/g) || [str];
      let sentenceIdx = 0;
      let currentText = "";

      btn.style.opacity = "0"; btn.disabled = true;
      
      typingInterval = setInterval(() => {
        if (sentenceIdx < sentences.length) {
          currentText += sentences[sentenceIdx];
          textEl.textContent = currentText;
          sentenceIdx++;
        }
        
        if (sentenceIdx >= sentences.length) {
          clearInterval(typingInterval);
          btn.style.opacity = "1"; btn.disabled = false;
          if (sceneIdx >= scenes.length - 1) btn.textContent = "[ END ]";
          resolve();
        }
      }, 800); // 0.8초(800ms)마다 한 문장씩 출력
    });
  }

  function goScene(idx) {
    if (idx >= scenes.length) return;
    const s = scenes[idx];
    hudAlt.textContent = s.alt;
    sigEl.textContent = s.signal;
    typeText(s.text);
  }

  // 2. Class 패턴 적용 (별 객체를 더 구조적으로 생성)
  class Star {
    constructor() {
      this.x = Math.floor(Math.random() * PW);
      this.y = Math.floor(Math.random() * PH);
      this.bright = Math.random() > 0.7 ? 2 : 1;
      this.phase = Math.random() * Math.PI * 2;
      this.spd = 0.01 + Math.random() * 0.03;
    }

    draw(ctx, t, sceneIdx) {
      const vis = Math.min(1, sceneIdx * 0.35 + 0.2);
      const a = vis * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(this.phase + t * this.spd)));
      if (Math.random() > 0.98) return; // 가끔 깜빡임
      const c = Math.floor(180 * a + 40);
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.fillRect(this.x, this.y, this.bright, this.bright);
    }
  }

  const stars = Array.from({ length: 60 }, () => new Star());

  // 픽셀 원 그리기 (브레젠험 circle fill)
  function fillCircle(cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        if (x*x + y*y <= r*r) {
          ctx.fillRect(Math.floor(cx+x), Math.floor(cy+y), 1, 1);
        }
      }
    }
  }

  function drawCircleOutline(cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let angle = 0; angle < 360; angle += 1) {
      const rad = angle * Math.PI / 180;
      const px = Math.round(cx + r * Math.cos(rad));
      const py = Math.round(cy + r * Math.sin(rad));
      ctx.fillRect(px, py, 1, 1);
    }
  }

  function drawEarth(t) {
    const target = scenes[sceneIdx].earthR;
    animR += (target - animR) * 0.06;
    const r = Math.max(1, Math.round(animR));
    const cx = Math.floor(PW / 2);
    const cy = Math.floor(PH * 0.42);

    // 대기권 (1픽셀 테두리)
    if (r > 4) {
      drawCircleOutline(cx, cy, r + 2, '#0d1a2a');
      drawCircleOutline(cx, cy, r + 1, '#0f2035');
    }

    // 지구 본체
    fillCircle(cx, cy, r, '#0d1520');

    // 대륙 (작은 픽셀 덩어리들)
    const continents = [
      {ox: -0.3, oy: -0.2, rr: 0.38},
      {ox:  0.2, oy: -0.1, rr: 0.28},
      {ox: -0.1, oy:  0.3, rr: 0.25},
      {ox:  0.3, oy:  0.25,rr: 0.2 },
      {ox: -0.35,oy:  0.1, rr: 0.18},
    ];
    
    continents.forEach(c => {
      const cr = Math.max(1, Math.round(r * c.rr));
      const ccx = Math.floor(cx + c.ox * r);
      const ccy = Math.floor(cy + c.oy * r);
      
      // 클리핑: 지구 안에만
      for (let dy2 = -cr; dy2 <= cr; dy2++) {
        for (let dx2 = -cr; dx2 <= cr; dx2++) {
          if (dx2*dx2 + dy2*dy2 <= cr*cr) {
            const px = ccx + dx2, py = ccy + dy2;
            const distE = (px-cx)*(px-cx) + (py-cy)*(py-cy);
            if (distE <= r*r) {
              ctx.fillStyle = '#1a2e1e';
              ctx.fillRect(px, py, 1, 1);
            }
          }
        }
      }
    });

    // 구름 (흰 픽셀, 얇은 줄)
    if (r > 6) {
      const cloudY1 = Math.floor(cy - r * 0.15);
      const cloudY2 = Math.floor(cy + r * 0.2);
      for (let px = cx - r + 1; px < cx + r; px++) {
        const distE = (px-cx)*(px-cx);
        if (distE + (cloudY1-cy)*(cloudY1-cy) <= r*r) {
          ctx.fillStyle = 'rgba(180,180,200,0.25)';
          ctx.fillRect(px, cloudY1, 1, 1);
        }
        if (distE + (cloudY2-cy)*(cloudY2-cy) <= r*r) {
          ctx.fillStyle = 'rgba(180,180,200,0.2)';
          ctx.fillRect(px, cloudY2, 1, 1);
        }
      }
    }

    // 외곽선
    drawCircleOutline(cx, cy, r, '#1a3a5a');

    // 창문 프레임 (지구 클 때) - 구조 분해 할당
    if (r > 10) {
      const fw = r + 6, fh = r + 5;
      ctx.strokeStyle = 'rgba(40,120,70,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx-fw, cy-fh, fw*2, fh*2);
      // 코너 브라켓
      const bl = 3;
      [[cx-fw, cy-fh, 1, 1], [cx+fw, cy-fh, -1, 1], [cx-fw, cy+fh, 1, -1], [cx+fw, cy+fh, -1, -1]].forEach(([x, y, dx, dy]) => {
        ctx.fillStyle = 'rgba(50,160,90,0.7)';
        ctx.fillRect(x, y, dx * bl, 1);
        ctx.fillRect(x, y, 1, dy * bl);
      });
    }

    // 작아지면 십자선
    if (r <= 5) {
      ctx.fillStyle = 'rgba(50,160,90,0.5)';
      for (let i = -8; i <= 8; i++) {
        if (i !== 0) ctx.fillRect(cx+i, cy, 1, 1);
        if (i !== 0) ctx.fillRect(cx, cy+i, 1, 1);
      }
      drawCircleOutline(cx, cy, r+4, 'rgba(50,160,90,0.2)');
    }
  }

  // 와이어프레임 터널 (씬 진행될수록)
  function drawWireframe() {
    if (sceneIdx < 1) return;
    const cx = Math.floor(PW/2), cy = Math.floor(PH/2);
    const alpha = Math.min(1, (sceneIdx - 0.5) * 0.4);
    ctx.fillStyle = `rgba(40,120,70,${0.12 * alpha})`;
    // 사각형 레이어들
    [0.85, 0.65, 0.45, 0.28].forEach(z => {
      const hw = Math.floor(PW * 0.46 * z);
      const hh = Math.floor(PH * 0.44 * z);
      ctx.strokeStyle = `rgba(40,120,70,${0.15 * alpha * z})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx-hw, cy-hh, hw*2, hh*2);
    });
    // 대각선
    [[0,0], [PW,0], [0,PH], [PW,PH]].forEach(([px, py]) => {
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy);
      ctx.strokeStyle = `rgba(40,120,70,${0.06 * alpha})`;
      ctx.lineWidth = 1; ctx.stroke();
    });
  }

  function drawStars(t) {
    // Class 메서드를 호출하여 그리기 분리
    stars.forEach(s => s.draw(ctx, t, sceneIdx));
  }

  let t = 0;
  function loop() {
    t += 0.016;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, PW, PH);
    
    drawStars(t);
    drawWireframe();
    drawEarth(t);
    
    requestAnimationFrame(loop);
  }

  // 3. 중복 선언되었던 이벤트 리스너 통합 수정본
  btn.addEventListener('click', () => {
    if (sceneIdx < scenes.length - 1) { 
      sceneIdx++; 
      goScene(sceneIdx); 
    } else {
      // 마지막 씬에서 버튼을 누르면 다음 HTML로 이동
      window.location.href = 'index2.html';
    }
  });

  goScene(0);
  loop();
})();