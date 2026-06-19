(function(){
  const canvas = document.getElementById('mainCanvas');
  const ctx = canvas.getContext('2d');

  const PW = 136, PH = 112; 
  canvas.width = PW; canvas.height = PH;
  canvas.style.width = '100%'; 
  canvas.style.height = '560px'; 
  ctx.imageSmoothingEnabled = false;

  const textEl = document.getElementById('text-box');
  const statusEl = document.getElementById('hud-status');
  const hintEl = document.getElementById('hint-txt');
  const root = document.getElementById('root');

  let mode = 'ORBIT'; 
  let t = 0;
  let txtInterval = null;
  let descentProgress = 0;
  
  let minedCount = 0;
  const GOAL_MINE = 5; 
  let isDraggingPlayer = false; // 마우스를 꾹 누르고 있는지 상태

  let mx = PW / 2, my = PH / 2;
  let blackoutAlpha = 0;

  // 지형의 기준 Y좌표
  const GY = 76; 

  const keys = {};
  window.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  // 1. 마우스 이동 (꾹 누른 상태에서만 우주인 이동)
  root.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mx = Math.floor((e.clientX - r.left) / r.width  * PW);
    my = Math.floor((e.clientY - r.top)  / r.height * PH);

    if (mode === 'MINE' && isDraggingPlayer) {
      player.x = mx;
      player.y = my;
    }
  });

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

  const PILOT_MAP = [
    [0,1,1,1,1,0],
    [1,1,3,3,1,1],
    [1,1,3,3,1,1],
    [0,1,1,1,1,0],
    [1,1,1,1,1,1],
    [0,1,1,1,1,0],
    [0,1,1,1,1,0],
    [0,1,0,0,1,0],
    [1,1,0,0,1,1]
  ];
  const PC = {1: '#dddddd', 3: '#444455'}; 

  class SpaceStar {
    constructor() {
      this.x = Math.floor(Math.random() * PW);
      this.y = Math.floor(Math.random() * PH);
      this.v = 0.1 + Math.random() * 0.3;
    }
    updateAndDraw(ctx) {
      if (mode === 'DESCENT') this.y += this.v * 4; 
      else this.y += this.v * 0.2;
      if (this.y > PH) this.y = 0;
      ctx.fillStyle = '#555';
      ctx.fillRect(Math.floor(this.x), Math.floor(this.y), 1, 1);
    }
  }
  const stars = Array.from({length: 25}, () => new SpaceStar());

  class FloatingMineral {
    constructor(x) {
      this.x = x;
      this.y = GY + 4; 
      this.state = 'ground'; 
      this.vx = 0;
      this.vy = 0;
      this.rot = 0; 
    }
    release() {
      this.state = 'floating';
      this.vx = (Math.random() - 0.5) * 0.4; 
      this.vy = -0.3 - Math.random() * 0.2; // 부드럽게 떠오름
    }
    update() {
      if (this.state === 'floating') {
        this.x += this.vx;
        this.y += this.vy;
        this.rot += 0.01; 
        
        // 2. 광물이 프레임 밖으로 절대 나가지 못하도록 가둠 (화면 테두리 튕기기)
        if (this.x < 8) { this.x = 8; this.vx *= -1; }
        if (this.x > PW - 8) { this.x = PW - 8; this.vx *= -1; }
        if (this.y < 8) { this.y = 8; this.vy *= -1; } // 천장 막음
        if (this.y > GY - 14) { this.y = GY - 14; this.vy *= -1; } // 바닥 막음
      }
    }
    draw(ctx) {
      if (this.state === 'caught') return;
      
      ctx.save();
      ctx.translate(this.x, this.y);
      if (this.state === 'floating') ctx.rotate(this.rot);

      ctx.fillStyle = '#9e6f1d'; ctx.fillRect(-4, -6, 8, 12);
      ctx.fillStyle = '#ffcc00'; ctx.fillRect(-2, -5, 4, 10);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -4, 2, 2);

      ctx.restore();
    }
  }
  
  const ores = [
    new FloatingMineral(16), new FloatingMineral(42), new FloatingMineral(PW/2),
    new FloatingMineral(PW - 42), new FloatingMineral(PW - 16)
  ];

  class MineSpark {
    constructor(x, y) {
      this.x = x; this.y = y;
      const a = Math.random() * Math.PI * 2;
      const spd = 0.5 + Math.random() * 1.0;
      this.vx = Math.cos(a) * spd;
      this.vy = Math.sin(a) * spd - 0.5;
      this.life = 1.0;
    }
    updateAndDraw(ctx) {
      this.x += this.vx; this.y += this.vy;
      this.vy += 0.05; 
      this.life -= 0.05;
      if (this.life > 0) {
        ctx.fillStyle = `rgba(255, 204, 0, ${this.life})`;
        ctx.fillRect(Math.floor(this.x), Math.floor(this.y), 1, 1);
        return true;
      }
      return false;
    }
  }
  let sparks = [];

  const player = { x: PW * 0.5, y: GY - 9 };
  const alien = { x: PW * 0.3, y: GY - 10 };

  function startDescent() {
    if (mode !== 'ORBIT') return;
    mode = 'DESCENT';
    statusEl.textContent = "ROUTINE: LANDING";
    hintEl.textContent = "ALERT // APPROACHING PLANET SURFACE";
    typeText("우주선이 미지의 행성 궤도를 이탈하여 표면으로 슉- 강하하기 시작했다!");
  }

  window.addEventListener('keydown', e => {
    if (e.key === ' ' && mode === 'ORBIT') startDescent();
  });

  // 3. 우주인을 마우스로 클릭했을 때 드래그 시작 (꾹 누르기)
  root.addEventListener('mousedown', () => {
    if (mode === 'ORBIT') startDescent();
    else if (mode === 'MINE') {
      
      // 1순위: 우주인을 잡았는지 가장 먼저 확인
      if (Math.hypot(mx - player.x, my - player.y) < 20) {
        isDraggingPlayer = true;
        return; 
      }
      
      // 2순위: 우주인이 아니라면 광물을 클릭했는지 확인
      let clickedOre = null;
      ores.forEach(ore => {
        if (ore.state === 'ground' && Math.abs(mx - ore.x) < 14 && Math.abs(my - ore.y) < 20) {
          clickedOre = ore;
        }
      });

      if (clickedOre) {
        if (Math.abs(alien.x - clickedOre.x) < 20) {
          clickedOre.release();
          for(let i=0; i<4; i++) sparks.push(new MineSpark(clickedOre.x, clickedOre.y));
          typeText("외계인이 광물을 캐내어 무중력 허공으로 띄웠습니다! 우주인을 마우스로 꾹 눌러 잡아 끌어당기세요!");
        } else {
          typeText("외계인이 너무 멀리 있습니다. ◀ ▶ 방향키로 외계인을 광물 가까이 이동시키세요.");
        }
      } 
    }
    else if (mode === 'RETURN') startReturnOrbit();
  });
  // 4. 마우스 클릭을 떼거나 화면 밖으로 나가면 우주인을 놓음 (드래그 종료)
  window.addEventListener('mouseup', () => {
    isDraggingPlayer = false;
  });
  root.addEventListener('mouseleave', () => {
    isDraggingPlayer = false;
  });

  function startReturnOrbit() {
    mode = 'LEAVE';
    statusEl.textContent = "ROUTINE: DEPARTURE";
    typeText("에너지를 가득 실은 하강선 엔진이 점화된다. 행성의 중력을 뿌리치고 메인 우주선 궤도로 재진입합니다.");
  }

  function drawSprite(map, colors, ox, oy, scale=1) {
    map.forEach((row, ry) => row.forEach((v, rx) => {
      if (!v) return;
      ctx.fillStyle = colors[v];
      ctx.fillRect(Math.floor(ox + rx*scale), Math.floor(oy + ry*scale), scale, scale);
    }));
  }

  function drawBg(t) {
    ctx.fillStyle = '#111111'; 
    ctx.fillRect(0, 0, PW, PH);
    
    stars.forEach(s => s.updateAndDraw(ctx));

    ctx.strokeStyle = '#222222'; 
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

    if (mode === 'ORBIT') {
      ctx.fillStyle = '#bd5d24'; 
      ctx.beginPath(); ctx.arc(PW/2, PH/2 - 8, 24, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#de8643'; 
      ctx.fillRect(PW/2 - 14, PH/2 - 16, 20, 6);
      ctx.fillRect(PW/2 - 4, PH/2, 22, 5);

      drawSprite(PILOT_MAP, PC, player.x - 3, player.y - 12 + Math.sin(t*3)*2, 1);
      drawSprite(ALIEN_MAP, AC, alien.x - 5, alien.y - 14 + Math.sin(t*2)*3, 1);
    } 
    else if (mode === 'DESCENT') {
      descentProgress += 0.015;
      
      const size = 24 + descentProgress * 80;
      ctx.fillStyle = '#bd5d24';
      ctx.beginPath(); ctx.arc(PW/2, PH/2 - 8 - descentProgress*40, size, 0, Math.PI*2); ctx.fill();

      drawSprite(PILOT_MAP, PC, player.x - 3, player.y - 12 + descentProgress * 100, 1);

      if (descentProgress >= 1.0) {
        mode = 'MINE';
        player.y = GY - 9; 
        alien.y = GY - 10;
        statusEl.textContent = "ROUTINE: CO-OP MINING";
        hintEl.textContent = "INTERACTION // ◀ ▶ 키로 외계인을 조작해 파내고, 우주인을 꾹 눌러 잡아 띄우세요.";
        typeText("주황색 행성 표면에 착륙했다! [방향키]로 외계인을 움직여 광물을 캐고, 우주인을 마우스로 [꾹 눌러 잡아] 광물을 낚아채자!");
      }
    } 
    else if (mode === 'MINE' || mode === 'RETURN') {
      ctx.fillStyle = '#bd5d24'; 
      ctx.fillRect(0, GY, PW, PH - GY);
      ctx.strokeStyle = '#de8643'; 
      ctx.lineWidth = 1; 
      ctx.strokeRect(0, GY, PW, 1);

      ctx.fillStyle = '#a6511f'; 
      ctx.fillRect(20, GY + 10, 15, 2);
      ctx.fillRect(80, GY + 25, 20, 2);

      if (keys['arrowleft']) alien.x = Math.max(6, alien.x - 0.6);
      if (keys['arrowright']) alien.x = Math.min(PW - 10, alien.x + 0.6);

      ores.forEach(ore => {
        ore.update();
        ore.draw(ctx);
        
        // 5. 꾹 눌러서 움직이는 우주인과 광물이 스치면 포획
        if (ore.state === 'floating') {
          if (Math.hypot(player.x - ore.x, player.y - ore.y) < 16) {
            ore.state = 'caught';
            minedCount++;
            for(let i=0; i<6; i++) sparks.push(new MineSpark(ore.x, ore.y));
            
            if (minedCount >= GOAL_MINE) {
              mode = 'RETURN';
              isDraggingPlayer = false; // 완료 시 손 놓음
              statusEl.textContent = "SYSTEM // CLEAR_EXTRACTION";
              hintEl.textContent = "SUCCESS // 잠시 후 궤도선으로 자동 복귀합니다.";
              typeText("허공에 떠오른 5개의 광물을 모두 낚아챘다! 외계인이 에너지 팩을 꼭 끌어안고 만족스럽게 끄덕인다.");
              
              setTimeout(startReturnOrbit, 4000);
            } else {
              typeText(`직접 포획 성공! 보관함에 안전하게 수납했다. (진행도: ${minedCount}/${GOAL_MINE})`);
            }
          }
        }
      });
      
      sparks = sparks.filter(s => s.updateAndDraw(ctx));

      // 6. 우주인이 딱 잡혔을 때의 시각적 피드백 (하이라이트 링)
      if (isDraggingPlayer) {
        ctx.strokeStyle = '#4aaa4a'; // 초록색 테두리로 '꽉 잡았다'는 느낌 강조
        ctx.beginPath(); ctx.arc(player.x, player.y, 12, 0, Math.PI*2); ctx.stroke();
      }
      
      let floatOffset = isDraggingPlayer ? 0 : Math.sin(t * 2) * 1.5;
      drawSprite(PILOT_MAP, PC, player.x - 3, player.y + floatOffset, 1);
      drawSprite(ALIEN_MAP, AC, alien.x - 5, alien.y, 1);
    }
    else if (mode === 'LEAVE') {
      blackoutAlpha = Math.min(1, blackoutAlpha + 0.012);
      ctx.fillStyle = `rgba(0, 0, 0, ${blackoutAlpha})`;
      ctx.fillRect(0, 0, PW, PH);

      if (blackoutAlpha >= 1) {
        ctx.fillStyle = '#000'; ctx.fillRect(0,0,PW,PH);
        
        window.location.href = 'index8.html'; 
      }
    }

    requestAnimationFrame(loop);
  }

  typeText("[Space]를 누르면 하강합니다.");
  loop();
})();