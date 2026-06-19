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
  let mode = 'TALK';
  let talkIdx = 0;

  const talks = [
    "외계인: \"식량 팩 비닐이랑 구겨진 부스러기들이 날아다니고 있어. 시각 센서를 가려버리면 지구로 돌아갈 수 없지.\"",
    "외계인: \"마우스로 쓰레기들을 잡아서(Drag) 내 입으로 가져다줘. 내가 꼭꼭 씹어서 완전히 납작하게 고정해버릴 테니까!\""
  ];

  let selectedTrash = null;
  let isMouseDown = false;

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

  // 3. Class 패턴 도입: 구겨진 쓰레기 캡슐화
  class PaperTrash {
    constructor() {
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.12 + Math.random() * 0.18;
      this.x = 40 + (Math.random() - 0.5) * 15;
      this.y = 50 + (Math.random() - 0.5) * 15;
      this.vx = Math.cos(angle) * spd;
      this.vy = Math.sin(angle) * spd;
      this.active = true;
      this.isGrabbed = false;
      this.rot = Math.random() * Math.PI;
    }

    updateAndDraw(ctx) {
      if (!this.active) return;

      if (!this.isGrabbed) {
        this.x += this.vx; 
        this.y += this.vy;
        this.rot += 0.005; 
        
        if (this.x < 4 || this.x > PW - 4) this.vx *= -1;
        if (this.y < 4 || this.y > PH - 4) this.vy *= -1;
      }

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rot);
      
      ctx.fillStyle = '#333333'; ctx.fillRect(-3, -3, 6, 6); 
      ctx.fillStyle = '#555555'; ctx.fillRect(-2, -3, 5, 5); 
      ctx.fillStyle = '#888888'; ctx.fillRect(-3, -1, 2, 3);
      ctx.fillStyle = '#aaaaaa'; ctx.fillRect(-1, -2, 3, 3); 
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, -1, 1, 1);   
      
      ctx.restore();
    }
  }

  // 4. Class 패턴 도입: 외계인 캡슐화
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
      this.x = 106;
      this.y = 50;
    }

    draw(ctx, t, isChewing) {
      const alienBob = Math.sin(t * 1.5) * 0.4;
      const ps = 2;
      const ox = Math.floor(this.x - (ALIEN_MAP[0].length * ps) / 2);
      const oy = Math.floor(this.y - (ALIEN_MAP.length * ps) / 2);

      ALIEN_MAP.forEach((row, ry) => row.forEach((v, rx) => {
        if (!v) return;
        ctx.fillStyle = AC[v];
        
        let chewOffset = 0;
        if (isChewing && ry === 5) {
          chewOffset = Math.sin(t * 35) > 0 ? 2 : -1;
        }
        ctx.fillRect(ox + rx * ps, Math.floor(oy + ry * ps + alienBob + chewOffset), ps, ps);
      }));
    }
  }

  const alien = new Alien();
  let trashList = [];
  const TOTAL_TRASH = 6;
  
  function spawnTrash() {
    trashList = Array.from({ length: TOTAL_TRASH }, () => new PaperTrash());
  }

  root.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mx = Math.floor((e.clientX - r.left) / r.width  * PW);
    my = Math.floor((e.clientY - r.top)  / r.height * PH);
    
    if (mode === 'PLAY' && isMouseDown && selectedTrash) {
      selectedTrash.x = mx;
      selectedTrash.y = my;
    }
  });

  // 5. Switch문을 활용한 상태 관리 개선
  root.addEventListener('mousedown', () => {
    isMouseDown = true;
    switch (mode) {
      case 'TALK':
        talkIdx++;
        if (talkIdx < talks.length) {
          typeText(talks[talkIdx]);
        } else {
          mode = 'PLAY';
          statusEl.textContent = "ROUTINE: WASTE COMPACT";
          hintEl.textContent = "INTERACTION // 둥둥 뜬 구겨진 쓰레기를 마우스로 드래그해서 우측 외계인의 입으로 가져가세요.";
          typeText("펑-! 보관함이 열리며 구겨진 쓰레기들이 뿜어져 나왔다. 마우스로 잡아 외계인에게 전달하자.");
          spawnTrash(); 
        }
        break;

      case 'PLAY':
        for (let p of trashList) {
          if (p.active && Math.hypot(mx - p.x, my - p.y) < 7) {
            selectedTrash = p;
            p.isGrabbed = true;
            break;
          }
        }
        break;
    }
  });

  root.addEventListener('mouseup', () => {
    isMouseDown = false;
    if (selectedTrash) {
      selectedTrash.isGrabbed = false;
      selectedTrash = null;
    }
  });

  const COLOR_BG = '#111111';
  const COLOR_GRID = '#222222';

  let t = 0;
  let chewTimer = 0;
  let isChewing = false;
  let fixedTrashCount = 0;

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

    ctx.fillStyle = '#1c1c1c'; ctx.fillRect(10, PH - 14, 80, 10);
    ctx.strokeStyle = '#2d2d2d'; ctx.strokeRect(10, PH - 14, 80, 10);

    for (let k = 0; k < fixedTrashCount; k++) {
      ctx.fillStyle = '#555'; ctx.fillRect(15 + k * 12, PH - 12, 8, 6);
      ctx.fillStyle = '#888'; ctx.fillRect(16 + k * 12, PH - 11, 6, 1);
    }

    if (mode === 'PLAY') {
      trashList.forEach(p => {
        if (!p.active) return;
        p.updateAndDraw(ctx);

        if (p.isGrabbed && Math.hypot(p.x - 106, p.y - 44) < 14 && !isChewing) {
          p.active = false;
          isChewing = true;
          chewTimer = t;
          selectedTrash = null;
          isMouseDown = false;
          typeText("외계인이 구겨진 쓰레기를 낚아채 입에 넣고 우작우작 거칠게 씹기 시작한다.");
        }
      });

      if (isChewing) {
        if (t - chewTimer > 1.8) { 
          isChewing = false;
          fixedTrashCount++;
          
          if (fixedTrashCount >= TOTAL_TRASH) {
            mode = 'DONE';
            statusEl.textContent = "SYSTEM // VISION_RESTORED";
            hintEl.textContent = "SUCCESS // ALL SHAPE FIXED";
            
            // 6. async/await를 이용한 비동기 씬 전환 제어
            (async () => {
              await typeText("모든 구겨진 쓰레기들을 외계인이 씹어 납작한 조각으로 고정했다! 시야를 가리던 방해물들이 청소되자 항법 시각 센서에 선명한 푸른 불빛이 복귀한다.");
              await delay(5000);
              
              window.location.href = 'index6.html';
            })();
          } else {
            typeText(`쩍- 소리와 함께 쓰레기가 납작하게 찌그러져 바닥 궤도에 고정되었다. (남은 쓰레기: ${TOTAL_TRASH - fixedTrashCount}개)`);
          }
        }
      }
    }

    // 외계인 그리기 호출
    alien.draw(ctx, t, isChewing);

    ctx.fillStyle = isMouseDown ? '#444' : '#666';
    ctx.fillRect(mx - 1, my - 2, 3, 4);

    requestAnimationFrame(loop);
  }

  typeText(talks[0]);
  loop();
})();