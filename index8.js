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
  const bottomArea = document.getElementById('bottom-area');

  let mx = Math.floor(PW / 2), my = Math.floor(PH / 2);
  
  let mode = 'INTRO';
  let talkIdx = 0;
  let isEnded = false; 

  // 수정된 대사 흐름: 안부 확인 -> [휠 이벤트] -> 진실
  const talks = [
    "지구 관제소: \"우주인! 이제 통신이 된다. 살아있나?!\"",
    "우주인: \"네! 우주선이 알 수 없는 데브리와 충돌했지만, 간신히 버텼습니다.\"",
    "지구 관제소: \"다행이다. 혼자서 그 가혹한 비상 수동 루틴들을 다 해내고 살아남은 거니? 정말 대단하다!\"",
    "우주인: \"아니에요, 관제소님. 제 옆에 생존 노동을 매일 같이 돕고 조율해 준 친절한 초록색 외계인 친구가 있었어요. 그 애가 없었다면 전 정말 못 버텼을 거에요.\"",
    "지구 관제소: \"...우주인 대원, 무슨 소리를 하는 거니? 우리가 원격으로 전송받아 보고 있는 선내 실시간 CCTV 화면에는...\"",
    "지구 관제소: \"처음부터 끝까지, 우주복을 입은 너 혼자서 척척 모든 비상 루틴을 완벽하게 해내는 모습뿐이야... 선내엔 아무도 없어.\""
  ];

  const monologueTexts = [
    "'엇, 그 생존 활동들을 내가 전부 혼자 한 거라고...?'",
    "'외로움을 너무 잘 타는 성격이라...'",
    "'외계인 친구가 든든한 버팀목이 돼줬다 생각했는데.'",
    "'그 모든 게 내가 나를 지키기 위해 만들어낸 환상이었다니.'",
    "'...아니, 단순한 환상이 아니야.'",
    "'결국 이 모든 혹독한 시간을 나 혼자 이겨내고 버텨왔던 거잖아.'",
    "'나... 생각보다 훨씬 단단한 사람이었구나.'",
    "'나는 이제, 혼자서도 충분히 잘 살아갈 수 있는 힘을 가진 사람이야.'"
  ];
  let monoIdx = 0;

  const earthScenes = [
    { r: 4,  text: "마침내, 창밖으로 작고 푸른 점이 모습을 드러낸다." },
    { r: 15, text: "점점 형태가 또렷해진다. 나를 기다리는 따스한 유채색의 고향." },
    { r: 35, text: "이제 나는 안다. 어떤 짙은 고독 속에서도 흔들리지 않을 거라는 걸." },
    { r: 90, text: "단단해진 마음을 품고, 무사히 지구 궤도에 진입한다." }
  ];
  let earthIdx = 0;
  let targetR = 0;

  let frequency = 88.0;
  const TARGET_FREQ = 104.2;

  let overlayText = document.createElement('div');
  overlayText.style.position = 'absolute';
  overlayText.style.top = '45%';
  overlayText.style.left = '50%';
  overlayText.style.transform = 'translate(-50%, -50%)';
  overlayText.style.color = '#ddd';
  overlayText.style.fontSize = '24px'; 
  overlayText.style.textAlign = 'center';
  overlayText.style.whiteSpace = 'pre-wrap';
  overlayText.style.lineHeight = '2';
  overlayText.style.letterSpacing = '0.1em';
  overlayText.style.pointerEvents = 'none';
  root.appendChild(overlayText);

  let txtInterval = null;
  const delay = ms => new Promise(res => setTimeout(res, ms));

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

      nextSentence(); 
      if (sentenceIdx < sentences.length) {
        txtInterval = setInterval(nextSentence, 800); 
      }
    });
  }

  function playMonologue() {
    return new Promise(resolve => {
      let str = monologueTexts[monoIdx];
      overlayText.textContent = "";
      clearInterval(txtInterval);
      
      const sentences = str.match(/[^.!?\n]+[.!?\n]*/g) || [str];
      let sentenceIdx = 0;
      let currentText = "";

      function nextSentence() {
        if (sentenceIdx < sentences.length) {
          currentText += sentences[sentenceIdx];
          overlayText.textContent = currentText;
          sentenceIdx++;
        }
        if (sentenceIdx >= sentences.length) {
          clearInterval(txtInterval);
          resolve();
        }
      }

      nextSentence(); 
      if (sentenceIdx < sentences.length) {
        txtInterval = setInterval(nextSentence, 800); 
      }
    });
  }

  function playEarthScene() {
    targetR = earthScenes[earthIdx].r;
    typeText(earthScenes[earthIdx].text);
  }

  window.addEventListener('wheel', e => {
    if (mode === 'SIGNAL') {
      if (e.deltaY > 0) frequency = Math.min(108.0, frequency + 0.3);
      else frequency = Math.max(88.0, frequency - 0.3);
    }
  });

  root.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mx = Math.floor((e.clientX - r.left) / r.width  * PW);
    my = Math.floor((e.clientY - r.top)  / r.height * PH);
  });

  root.addEventListener('mousedown', () => {
    if (isEnded) return; 

    switch (mode) {
      case 'INTRO':
        talkIdx++;
        // 인덱스 1(우주인 안부)까지만 출력하고 주파수 튜닝으로 넘어감
        if (talkIdx < 2) {
          typeText(talks[talkIdx]);
        } else {
          mode = 'SIGNAL';
          statusEl.textContent = "ROUTINE: TUNING";
          hintEl.textContent = "INTERACTION // 마우스 휠을 굴려 주파수를 104.2 MHz (초록 영역)에 맞추세요.";
          typeText("갑자기 통신 주파수가 다시 흔들리기 시작한다. 마우스 휠을 굴려 지구 관제소의 신호를 선명하게 안정화하자.");
        }
        break;
        
      case 'SIGNAL':
        break;
        
      case 'TALK2':
        talkIdx++;
        if (talkIdx < talks.length) {
          typeText(talks[talkIdx]);
          if (talkIdx === 4) statusEl.textContent = "SYSTEM // LINK_CRITICAL";
        } else {
          mode = 'TRUTH';
          statusEl.textContent = "SYSTEM // DISTORTION_END";
          hintEl.textContent = "CLICK // 고개를 돌려 진실을 마주하세요.";
          typeText("지구 관제소의 무전 소리가 이명처럼 귓가를 때린다. 감사 인사를 전하려 다급히 우측을 돌아보았다.");
        }
        break;
        
      case 'TRUTH':
        if (alien.alpha <= 0) {
          mode = 'PANORAMA';
          bottomArea.style.display = 'none'; 
          playMonologue();
        }
        break;
        
      case 'PANORAMA':
        monoIdx++;
        if (monoIdx < monologueTexts.length) {
          playMonologue();
        } else {
          mode = 'EARTH';
          bottomArea.style.display = 'flex'; 
          overlayText.textContent = "";
          statusEl.textContent = "SYSTEM // APPROACHING_EARTH";
          hintEl.textContent = "CLICK // 궤도 진입을 위해 화면을 클릭하세요.";
          playEarthScene();
        }
        break;
        
      case 'EARTH':
        earthIdx++;
        if (earthIdx < earthScenes.length) {
          playEarthScene();
        } else {
          isEnded = true;
          hintEl.textContent = "SOLONAUT — TRUE ENDING";
          
          (async () => {
            await typeText("통신 종료. 수고하셨습니다, 무사 귀환을 환영합니다.");
            await delay(1500);
            
            hintEl.style.display = 'none';
            const restartBtn = document.createElement('button');
            restartBtn.textContent = "[ 처음으로 돌아가기 ]";
            restartBtn.style.background = 'transparent';
            restartBtn.style.border = '1px solid #1e3a28';
            restartBtn.style.color = '#3a7a52';
            restartBtn.style.fontFamily = "'Courier New', monospace";
            restartBtn.style.fontSize = '10px';
            restartBtn.style.letterSpacing = '0.15em';
            restartBtn.style.padding = '8px 24px';
            restartBtn.style.cursor = 'pointer';
            restartBtn.style.transition = 'all 0.3s';
            
            restartBtn.addEventListener('mouseenter', () => {
              restartBtn.style.borderColor = '#3a7a52';
              restartBtn.style.color = '#7abf94';
            });
            restartBtn.addEventListener('mouseleave', () => {
              restartBtn.style.borderColor = '#1e3a28';
              restartBtn.style.color = '#3a7a52';
            });
            
            restartBtn.addEventListener('click', (e) => {
              e.stopPropagation(); 
              window.location.href = 'index.html';
            });
            
            bottomArea.appendChild(restartBtn);
          })();
        }
        break;
    }
  });

  const COLOR_BG = '#111111';
  const COLOR_GRID = '#222222';

  function fillCircle(cx, cy, r, col) {
    ctx.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx*dx + dy*dy <= r*r) {
          ctx.fillRect(Math.floor(cx)+dx, Math.floor(cy)+dy, 1, 1);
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
  
  class AlienRenderer {
    constructor() {
      this.x = 106;
      this.y = 50;
      this.alpha = 1.0;
    }

    updateAndDraw(ctx, t, currentMode) {
      if (currentMode === 'TRUTH') {
        if (this.alpha > 0) this.alpha -= 0.007;
        else hintEl.textContent = "CLICK // 소멸된 흔적을 클릭하여 진실을 되짚어보세요.";
      }

      if (this.alpha > 0) {
        const alienBob = Math.sin(t * 1.5) * 0.4;
        const ps = 2;
        const ox = Math.floor(this.x - (ALIEN_MAP[0].length * ps) / 2);
        const oy = Math.floor(this.y - (ALIEN_MAP.length * ps) / 2);

        ALIEN_MAP.forEach((row, ry) => row.forEach((v, rx) => {
          if (!v) return;
          if (currentMode === 'TRUTH' && Math.random() > this.alpha) return;
          ctx.fillStyle = AC[v]; 
          ctx.globalAlpha = this.alpha;
          ctx.fillRect(ox + rx * ps, Math.floor(oy + ry * ps + alienBob), ps, ps);
        }));
        ctx.globalAlpha = 1.0;
      }
    }
  }

  class EarthRenderer {
    constructor() {
      this.animR = 0;
    }

    draw(ctx, targetR) {
      this.animR += (targetR - this.animR) * 0.05;
      const r = Math.max(1, Math.round(this.animR));
      const cx = Math.floor(PW / 2);
      const cy = Math.floor(PH / 2) - 10;

      if (r > 4) {
        drawCircleOutline(cx, cy, r + 2, '#0d1a2a');
        drawCircleOutline(cx, cy, r + 1, '#0f2035');
      }

      fillCircle(cx, cy, r, '#0d1520');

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
        for (let dy2 = -cr; dy2 <= cr; dy2++) {
          for (let dx2 = -cr; dx2 <= cr; dx2++) {
            if (dx2*dx2+dy2*dy2 <= cr*cr) {
              const px = ccx+dx2, py = ccy+dy2;
              const distE = (px-cx)*(px-cx)+(py-cy)*(py-cy);
              if (distE <= r*r) {
                ctx.fillStyle = '#1a2e1e';
                ctx.fillRect(px, py, 1, 1);
              }
            }
          }
        }
      });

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

      drawCircleOutline(cx, cy, r, '#1a3a5a');

      if (r > 15) {
        const fw = r + 6, fh = r + 5;
        ctx.strokeStyle = 'rgba(40,120,70,0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx-fw, cy-fh, fw*2, fh*2);
        const bl = 3;
        [[cx-fw,cy-fh,1,1],[cx+fw,cy-fh,-1,1],[cx-fw,cy+fh,1,-1],[cx+fw,cy+fh,-1,-1]].forEach(([x,y,dx,dy])=>{
          ctx.fillStyle='rgba(50,160,90,0.7)';
          ctx.fillRect(x,y,dx*bl,1);
          ctx.fillRect(x,y,1,dy*bl);
        });
      }

      if (r <= 6) {
        ctx.fillStyle = 'rgba(50,160,90,0.5)';
        for (let i = -8; i <= 8; i++) {
          if (i !== 0) ctx.fillRect(cx+i, cy, 1, 1);
          if (i !== 0) ctx.fillRect(cx, cy+i, 1, 1);
        }
        drawCircleOutline(cx, cy, r+4, 'rgba(50,160,90,0.2)');
      }
    }
  }

  const alien = new AlienRenderer();
  const earth = new EarthRenderer();
  let t = 0;

  function loop() {
    t += 0.016;

    if (mode === 'INTRO' || mode === 'SIGNAL' || mode === 'TALK2' || mode === 'TRUTH') {
      drawBg(t);
      ctx.fillStyle = '#161616'; 
      ctx.fillRect(10, 20, 64, 46);
      ctx.strokeStyle = '#333'; 
      ctx.strokeRect(10, 20, 64, 46);

      if (mode === 'SIGNAL') {
        ctx.strokeStyle = '#444'; 
        ctx.lineWidth = 1; 
        ctx.beginPath();
        let diff = Math.abs(frequency - TARGET_FREQ);
        for(let x=12; x<72; x++) {
          let y = 43 + Math.sin(x * 0.4 + t * 25) * Math.min(15, diff * 4);
          if (x === 12) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.fillStyle = '#222'; 
        ctx.fillRect(18, 24, 48, 4);
        ctx.fillStyle = '#4aaa4a'; 
        ctx.fillRect(18 + Math.floor((TARGET_FREQ - 88) * (48/20)) - 1, 23, 3, 6);
        let curX = 18 + (frequency - 88) * (48/20);
        ctx.fillStyle = '#fff'; 
        ctx.fillRect(Math.floor(curX), 22, 1, 8);

        if (diff < 0.2) {
          mode = 'TALK2'; 
          // 주파수를 맞추면 2번 대사("다행이다. 혼자서...")부터 시작
          talkIdx = 2;
          statusEl.textContent = "SYSTEM // CONNECTED";
          hintEl.textContent = "CLICK // 마우스를 탭하여 교신을 계속 이어가세요.";
          typeText(talks[talkIdx]);
        }
      } else {
        ctx.strokeStyle = '#4aaa4a'; 
        ctx.lineWidth = 1; 
        ctx.beginPath();
        for(let x=12; x<72; x++) {
          let y = 43 + Math.sin(x * 0.8 + t * 8) * 2;
          if (x === 12) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      alien.updateAndDraw(ctx, t, mode);
    }
    else if (mode === 'PANORAMA') {
      ctx.fillStyle = '#000000'; 
      ctx.fillRect(0, 0, PW, PH);
    }
    else if (mode === 'EARTH') {
      ctx.fillStyle = '#000000'; 
      ctx.fillRect(0, 0, PW, PH);
      earth.draw(ctx, targetR);
    }

    ctx.fillStyle = '#666'; 
    ctx.fillRect(mx - 1, my - 2, 3, 4);
    
    requestAnimationFrame(loop);
  }

  typeText(talks[0]);
  loop();
})();