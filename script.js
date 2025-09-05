
const winSound = new Audio();
winSound.src = 'win.mp3'; // seu arquivo de áudio
const cvs = document.getElementById('game');
const winImage = new Image();
winImage.src = 'win.png';
  const ctx = cvs.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  let lastAmbientSound = 0;
let lastBatSound = 0;

  const SCALE = 4;
  const W = cvs.width / SCALE;
  const H = cvs.height / SCALE;

  const GROUND_HEIGHT = 2;
  const GROUND_Y = H - GROUND_HEIGHT;
  const MAX_SCORE = 50;

  let running = true, over = false, frame = 0, score = 0;
  let screenShake = 0;
  let obstacles = [];
  let obstacleCooldown = 0;
  let particles = [];
  let gameSpeed = 2;

  const rand = (a,b)=>Math.random()*(b-a)+a;
  const randi = (a,b)=>Math.floor(rand(a,b));
  const fract = x => x - Math.floor(x);
  const seeded = n => fract(Math.sin(n*78.233+1.234)*43758.5453);

  const STARS = Array.from({length: 40}, (_,i) => ({ x: randi(0, W), y: randi(0, H/2), tw: rand(0, 6.28), i }));
  let moonX = W - 22;

  const parallax = { far: 0, mid: 0, near: 0, fog: 0 };

function playSound(frequency, duration, type = 'sine') {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    
    // Fade out suave
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration/1000);
    
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + duration/1000);
  } catch(e) {
    // Silencioso se não suportar áudio
  }
}
  function rect(x,y,w,h,c){
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x*SCALE), Math.round(y*SCALE), Math.round(w*SCALE), Math.round(h*SCALE));
  }
  function vline(x, y1, y2, c){ rect(x, y1, 1, y2-y1, c); }
  function text(t, x, y, s=6){
    ctx.fillStyle = '#fff';
    ctx.font = `${s*SCALE}px monospace`;
    ctx.fillText(t, x, y);
  }

function drawStars(){
  for(const s of STARS){
    // Brilho base com variação sinusoidal
    let baseAlpha = 0.3 + Math.abs(Math.sin((frame/20) + s.tw)) * 0.7;

    // Piscada aleatória leve
    if(Math.random() < 0.002) baseAlpha = Math.random(); 

    // Variação de tamanho (1 a 2 pixels)
    const size = 1 + Math.floor(seeded(s.i + frame) * 2);

    // Efeito de camada de profundidade: estrelas mais "longe" brilham menos
    const layerFactor = 0.5 + 0.5 * seeded(s.i + 100);
    const alpha = Math.min(1, baseAlpha * layerFactor);

    ctx.fillStyle = `rgba(255,255,255,${alpha})`;

    // Desenhar estrela central
    rect(s.x, s.y, size, size, ctx.fillStyle);

    // Pequenos "raios" ou halo ao redor, com chance
    if(Math.random() < 0.1){
      ctx.fillStyle = `rgba(255,255,255,${alpha*0.3})`;
      rect(s.x-1, s.y, 1,1, ctx.fillStyle);
      rect(s.x+1, s.y, 1,1, ctx.fillStyle);
      rect(s.x, s.y-1, 1,1, ctx.fillStyle);
      rect(s.x, s.y+1, 1,1, ctx.fillStyle);
    }

    // Pequenos clusters próximos para efeito de galáxia
    if(Math.random() < 0.05){
      const cx = s.x + randi(-2,2);
      const cy = s.y + randi(-2,2);
      const cAlpha = alpha * 0.5;
      rect(cx, cy, 1,1, `rgba(255,255,255,${cAlpha})`);
    }
  }
}


  function drawMoon(){
    const y = 14, r = 8;
    for(let dy=-r; dy<=r; dy++){
      for(let dx=-r; dx<=r; dx++){
        if(dx*dx+dy*dy<=r*r) rect(moonX+dx, y+dy, 1,1, '#f1f0c8');
      }
    }
    rect(moonX-2, y-1, 2,3, '#d8d6a0');
    rect(moonX+1, y+2, 3,2, '#d8d6a0');
  }

function drawMountains(){
  const baseY = GROUND_Y - 24;
  let start = Math.floor(parallax.far / 22);
  let x = - (parallax.far % W);

  while(x < W){
    const idx = start++;

    // Pico principal da montanha
    const peakOffset = 8 + Math.floor(seeded(idx) * 12); 
    const peak = baseY - peakOffset;

    // Largura variável do pico
    const peakWidth = 16 + Math.floor(seeded(idx+50) * 12);

    // Cor base e sombras para dar volume
    const baseColor = '#1a1f23';
    const shadowColor = '#15181c';
    const highlightColor = '#20252b';

    // Desenhar pico principal com relevo irregular
    for(let i=0; i<peakWidth; i++){
      const variance = Math.floor((seeded(idx + i*10) - 0.5) * 6);
      const yTop = peak + Math.abs(i - peakWidth/2) + variance;

      // Sombras laterais
      if(i < peakWidth/3) vline(x+i, yTop, baseY, shadowColor);
      else if(i > peakWidth*2/3) vline(x+i, yTop, baseY, highlightColor);
      else vline(x+i, yTop, baseY, baseColor);
    }

    // Detalhes de relevo adicionais
    const cliffChance = seeded(idx+100);
    if(cliffChance > 0.6){
      const cliffHeight = 2 + Math.floor(seeded(idx+200)*5);
      for(let i=0; i<5; i++){
        const cliffY = baseY - cliffHeight - Math.floor(seeded(idx+300+i)*2);
        vline(x + peakWidth + i, cliffY, baseY, shadowColor);
      }
    }

    // Pequenos picos secundários para quebrar padrão
    const secondaryPeakCount = 1 + Math.floor(seeded(idx+400)*2);
    for(let s=0; s<secondaryPeakCount; s++){
      const secWidth = 6 + Math.floor(seeded(idx+500+s)*6);
      const secHeight = 3 + Math.floor(seeded(idx+600+s)*6);
      const secBase = baseY - Math.floor(seeded(idx+700+s)*6);
      for(let i=0; i<secWidth; i++){
        const yTop = secBase - secHeight + Math.abs(i - secWidth/2);
        vline(x + i + Math.floor(seeded(idx+800+s)*6), yTop, baseY, '#1c2127');
      }
    }

    // Próximo pico começa após pico principal + algum espaçamento aleatório
    x += peakWidth + 4 + Math.floor(seeded(idx+900)*6);
  }
}

function drawForest(layerColor, step, jitter, off){
  const baseY = GROUND_Y - 8;
  let start = Math.floor(off / step);
  let x = - (off % W);

  while(x < W){
    const idx = start++;

    // Altura da árvore com variação
    const h = 5 + Math.floor(seeded(idx)*8);

    // Tronco
    const trunkWidth = 1 + Math.floor(seeded(idx+50)*2); // tronco fino ou grosso
    vline(x, baseY-h, baseY, '#0f140f');

    // Folhagem principal
    const foliageWidth = 3 + Math.floor(seeded(idx+200)*4);
    const foliageHeight = 2 + Math.floor(seeded(idx+300)*3);
    const foliageX = x - Math.floor(foliageWidth/2);
    const foliageY = baseY - h - foliageHeight;
    for(let fx=0; fx<foliageWidth; fx++){
      for(let fy=0; fy<foliageHeight; fy++){
        rect(foliageX+fx, foliageY+fy, 1,1, layerColor);
      }
    }

    // Folhagem extra ou arbustos
    if(seeded(idx+400) > 0.5){
      const bushW = 2 + randi(0,2);
      const bushH = 1 + randi(0,2);
      for(let bx=0; bx<bushW; bx++){
        for(let by=0; by<bushH; by++){
          rect(foliageX+bx-1, foliageY+foliageHeight+by, 1,1, '#0d2a0f');
        }
      }
    }

    // Pequena variação horizontal para quebrar padrão
    const j = Math.floor((seeded(idx+100)*2-1)*jitter);
    x += step + j;
  }
}

function drawFog(){
  // Névoa sinistra com tons esverdeados
  for(let layer=0; layer<4; layer++){
    const baseAlpha = 0.06 + layer*0.02;
    const speed = 0.5 + layer*0.3;
    const height = 6 + layer*3;
    
    // Névoa normal
    ctx.fillStyle = `rgba(100,140,120,${baseAlpha})`;
    for(let i=0; i<5+layer; i++){
      const wave = Math.sin((frame/30)+i*0.7+layer);
      const y = GROUND_Y-12 + wave*4;
      const offset = (parallax.fog * speed + i*40) % (W*2);
      ctx.fillRect(
        Math.round((-offset) * SCALE), 
        Math.round(y * SCALE) + i*3, 
        cvs.width*2.5, 
        height * SCALE
      );
    }
  }
  
  // Névoa pulsante (efeito de respiração)
  const pulse = Math.sin(frame/20) * 0.03;
  if(pulse > 0.01){
    ctx.fillStyle = `rgba(200,240,220,${0.08 + pulse})`;
    ctx.fillRect(0, (GROUND_Y-8)*SCALE, cvs.width, 12*SCALE);
  }
}

  function drawBackground(){
  // ===== 1. Céu =====
  const skyGradient = ctx.createLinearGradient(0, 0, 0, H*SCALE);
  skyGradient.addColorStop(0, '#0a0a0f'); // topo
  skyGradient.addColorStop(0.5, '#111118'); // meio
  skyGradient.addColorStop(1, '#1a1a1e'); // horizonte
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, cvs.width, cvs.height);

  // ===== 2. Estrelas =====
  for(const s of STARS){
    // parallax leve para cada camada de estrela
    const layer = s.i % 3;
    const speedFactor = 0.05 + layer*0.05;
    const alpha = 0.3 + Math.abs(Math.sin((frame*speedFactor)+s.tw))*0.7;
    rect(s.x - parallax.far*speedFactor, s.y, 1, 1, `rgba(255,255,255,${alpha})`);
  }

  // ===== 3. Lua =====
  const moonY = 14;
  const moonRadius = 8;
  for(let dy=-moonRadius; dy<=moonRadius; dy++){
    for(let dx=-moonRadius; dx<=moonRadius; dx++){
      if(dx*dx + dy*dy <= moonRadius*moonRadius){
        rect(moonX+dx, moonY+dy, 1, 1, '#f1f0c8'); // corpo da lua
      }
    }
  }
  // crateras
  rect(moonX-2, moonY-1, 2,3, '#d8d6a0');
  rect(moonX+1, moonY+2, 3,2, '#d8d6a0');

  // ===== 4. Montanhas =====
  const mountainBase = GROUND_Y - 24;
  let start = Math.floor(parallax.far / 22);
  let x = -(parallax.far % W);
  while(x < W){
    const idx = start++;
    const peakHeight = 8 + Math.floor(seeded(idx)*12);
    const peak = mountainBase - peakHeight;
    const color = `rgb(${26+idx%5}, ${31+idx%6}, ${35+idx%5})`; // variação leve
    for(let i=0; i<20; i++){
      vline(x+i, peak + Math.abs(i-10), mountainBase, color);
    }
    x += 22;
  }

  // ===== 5. Floresta =====
  drawForest('#163019', 10, 3, parallax.mid);  // camada média
  drawForest('#1d3d22', 7, 2, parallax.near); // camada próxima

  // ===== 6. Solo intermediário =====
  rect(0, GROUND_Y-8, W, 6, '#242424');
  rect(0, GROUND_Y-6, W, 4, '#2c2c2c');

  // ===== 7. Névoa dinâmica =====
  ctx.fillStyle = 'rgba(200,200,200,0.06)';
  for(let i=0; i<6; i++){
    const fogY = GROUND_Y-10 + Math.sin((frame/30)+i)*2;
    ctx.fillRect(Math.round((-(parallax.fog*1.5) % W)*SCALE), Math.round(fogY*SCALE)+i*3, cvs.width*2, 6);
  }

  // ===== 8. Partículas de fundo opcionais =====
  if(frame % 30 === 0){ // piscando de luz de fundo
    for(let i=0;i<3;i++){
      const px = randi(0,W);
      const py = randi(0,H/2);
      particles.push({x:px, y:py, vx:0, vy:0, life: randi(15,30)});
    }
  }
}
function drawGround(){
  // Base do chão
  rect(0, GROUND_Y, W, GROUND_HEIGHT, '#3f3f3f');

  // Grama irregular
  for(let i=0; i<W; i++){
    if(Math.random() < 0.2){ // 20% chance de pixel de grama
      const h = randi(1,3); // altura irregular
      const green = ['#2aa42a','#28a228','#30b030'][randi(0,3)]; // variação de cor
      rect(i, GROUND_Y - h, 1, h, green);
    }
  }

  // Pedregulhos e detalhes escuros
  for(let i=0; i<W; i+=4){
    if(Math.random() < 0.15){ // 15% chance de pedra
      const gray = ['#555','#666','#444'][randi(0,3)];
      rect(i, GROUND_Y - 1, 1, 1, gray);
    }
  }

  // Pequeno sombreamento no topo do chão para profundidade
  for(let i=0;i<W;i+=5){
    rect(i, GROUND_Y-1, 1,1, 'rgba(0,0,0,0.2)');
  }
}


  const wolf = {
    x: 6, y: GROUND_Y-32, w: 16, h: 32,
    vy: 0, g: 0.35, jump: -6.6,
    onGround: true,
    state: 'run',
    runFrame: 0,
    runTick: 0
  };

  // === LOBISOMEM REFEITO (mais coerente e ameaçador, mantém 16x32) ===
function drawPixelWolf(x, y, frame, state) {
    // --- Paleta de cores ---
    const COLORS = {
        OUT:   '#2b2b33', // contorno escuro
        FUR:   '#6b6b78', // pelo médio
        FUR2:  '#555560', // sombra de pelo
        SHAD:  '#3a3a44', // sombra forte
        BELLY: '#8a8a95', // peito claro
        EYE:   '#ffd166', // olho
        CLAW:  '#d7d7de', // garra
        NOSE:  '#2b2b31'  // nariz
    };

    // Helper functions
    const px = (dx, dy, c) => rect(x + dx, y + dy, 1, 1, c);
    const fillArea = (startX, startY, width, height, color) => {
        for (let i = startX; i < startX + width; i++) {
            for (let j = startY; j < startY + height; j++) {
                px(i, j, color);
            }
        }
    };

    // --- Sombra projetada no chão ---
    rect(x + 2, y + 31, 12, 1, 'rgba(0,0,0,0.35)');

    // --- Cabeça e orelhas triangulares ---
    fillArea(3, 3, 10, 8, COLORS.FUR);
    
    // contorno topo
    px(4, 2, COLORS.OUT); px(11, 2, COLORS.OUT);
    
    // orelhas altas, com interior sombreado
    px(4, 1, COLORS.OUT); px(5, 0, COLORS.OUT); px(5, 1, COLORS.FUR2);
    px(10, 1, COLORS.OUT); px(9, 0, COLORS.OUT); px(9, 1, COLORS.FUR2);

    // --- Focinho alongado com detalhes ---
    fillArea(6, 10, 5, 1, COLORS.FUR2);
    px(10, 11, COLORS.FUR2); px(11, 11, COLORS.SHAD); px(12, 11, COLORS.NOSE);
    px(10, 12, COLORS.SHAD); px(11, 12, COLORS.FUR2);

    // --- Sobrancelhas e testa ---
    px(6, 6, COLORS.SHAD); px(9, 6, COLORS.SHAD);
    px(7, 5, COLORS.SHAD); px(8, 5, COLORS.SHAD);

    // --- Olhos com brilho e expressão feroz ---
    const shouldBlink = (frame % 8 === 0) && state === 'run';
    if (!shouldBlink) {
        px(6, 7, COLORS.EYE); px(9, 7, COLORS.EYE);
        px(6, 8, COLORS.SHAD); px(9, 8, COLORS.SHAD);
    }

    // --- Pescoço e tronco detalhados ---
    fillArea(4, 11, 8, 11, COLORS.FUR2);

    // --- Peito em "W" com pelo claro ---
    fillArea(5, 13, 6, 5, COLORS.BELLY);
    px(6, 18, COLORS.FUR2); px(9, 18, COLORS.FUR2);

    // --- Costas e crina em serrilha para volume ---
    const spinePoints = [
        [12, 14, COLORS.FUR], [13, 15, COLORS.FUR], [14, 16, COLORS.FUR],
        [12, 16, COLORS.SHAD], [13, 17, COLORS.SHAD], [14, 17, COLORS.SHAD]
    ];
    spinePoints.forEach(([dx, dy, color]) => px(dx, dy, color));

    // --- Braços com garra alternando movimento ---
    const isArmUp = frame % 2 === 0;
    
    // braço esquerdo
    fillArea(3, 13, 1, 6, COLORS.FUR);
    px(3, isArmUp ? 12 : 19, COLORS.CLAW);
    
    // braço direito
    fillArea(12, 13, 1, 6, COLORS.FUR);
    px(12, isArmUp ? 19 : 12, COLORS.CLAW);

    // --- Pernas digitígradas ---
    const getLegSwing = () => {
        if (state === 'run') return [-1, 1, 1, -1][frame % 4];
        if (state === 'jump') return 1;
        if (state === 'fall') return -1;
        return 0;
    };

    const drawLeg = (ox, swing) => {
        px(ox, 22, COLORS.FUR2); px(ox, 23, COLORS.FUR2);
        const calfOffset = swing > 0 ? 1 : 0;
        for (let j = 24; j < 29; j++) px(ox + calfOffset, j, COLORS.FUR);
        px(ox + (swing > 0 ? 2 : -1), 28, COLORS.FUR);
        px(ox + (swing > 0 ? 2 : 0), 31, COLORS.CLAW);
    };

    const swing = getLegSwing();
    drawLeg(6, swing);
    drawLeg(9, -swing);

    // --- Cauda farta, curvada ---
    const tailPoints = [
        [12, 19, COLORS.FUR2], [13, 20, COLORS.FUR2], [14, 21, COLORS.FUR],
        [15, 22, COLORS.FUR], [16, 22, COLORS.FUR], [16, 23, COLORS.SHAD],
        [17, 24, COLORS.FUR2], [18, 25, COLORS.FUR2], [19, 25, COLORS.SHAD]
    ];
    tailPoints.forEach(([dx, dy, color]) => px(dx, dy, color));

    // --- Detalhes adicionais de textura ---
    const texturePoints = [
        [5, 12, COLORS.FUR], [7, 13, COLORS.SHAD], [8, 14, COLORS.FUR2],
        [10, 15, COLORS.SHAD], [11, 16, COLORS.FUR]
    ];
    texturePoints.forEach(([dx, dy, color]) => px(dx, dy, color));
}

  function updateWolf(){
    wolf.vy += wolf.g;
    wolf.y += wolf.vy;
    const floor = currentFloorForWolf();
    wolf.onGround = wolf.y >= floor;
    if(wolf.onGround){
      if(wolf.vy>2) spawnDust();
      wolf.y = floor;
      wolf.vy = 0;
    }
    if(!wolf.onGround){
      wolf.state = wolf.vy < 0 ? 'jump' : 'fall';
    } else {
      wolf.state = 'run';
      wolf.runTick++;
      const animRate = Math.max(4, 10 - Math.floor(gameSpeed));
      if(wolf.runTick % animRate === 0){
        wolf.runFrame = (wolf.runFrame + 1) % 4;
      }
    }
    if(wolf.y > H) endGame(false);
  }

  function currentFloorForWolf(){
    let floor = GROUND_Y - wolf.h;
    for(const o of obstacles){
      if(o.type==='pit'){
        const cx = wolf.x + wolf.w/2;
        if(cx > o.x && cx < o.x + o.w){
          floor = H + 999;
        }
      }
      if(o.type==='platform'){
        const withinX = wolf.x + wolf.w > o.x && wolf.x < o.x + o.w;
        const top = o.y - wolf.h;
        const touchingTop = wolf.vy >= 0 && wolf.y <= top && wolf.y + Math.max(2, gameSpeed*0.6) >= top;
        if(withinX && touchingTop){
          floor = Math.min(floor, top);
          o.triggered = true;
        }
      }
    }
    return floor;
  }

  function spawnDust(){
    for(let i=0;i<6;i++){
      particles.push({ x: wolf.x+rand(4,12), y: GROUND_Y-1, vx: rand(-0.3,0.3), vy: rand(-0.6,-0.2), life: randi(14,22) });
    }
  }
function updateParticles(){
  // Limitar número de partículas pra evitar lag
  if(particles.length > 100){
    particles = particles.slice(-100); // manter só as 100 mais recentes
  }
  
  // Atualizar partículas de trás pra frente (mais seguro)
  for(let i = particles.length - 1; i >= 0; i--){
    const p = particles[i];
    
    // Verificar se partícula existe
    if(!p) continue;
    
    // Atualizar física
    p.x += p.vx || 0;
    p.y += p.vy || 0;
    p.vy = (p.vy || 0) + 0.03;
    p.life = (p.life || 0) - 1;
    
    // Remover partículas mortas
    if(p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function drawParticles(){
  // Desenhar só partículas válidas
  for(const p of particles){
    if(p && typeof p.x === 'number' && typeof p.y === 'number'){
      rect(p.x, p.y, 1, 1, 'rgba(200,200,200,0.5)');
    }
  }
}

function baseObs(x,y,w,h,color,detail,type){
  return { 
    x: x || 0, 
    y: y || 0, 
    w: w || 0, 
    h: h || 0, 
    color: color || '#000', 
    detail: detail || '#000', 
    type: type || 'static', 
    vy: 0, 
    triggered: false 
  };
}

const OBSTACLE_PALETTE = {
  wood: { base:'#8B5A2B', det:'#A77035' },
  rock: { base:'#5a5a5a', det:'#7a7a7a' },
  bush: { base:'#1e7a31', det:'#135022' },
  fence: { base:'#7e593a', det:'#b38358' },
  spike: { base:'#9aa0a6', det:'#c8ccd1' }
};

function makeObstacle(kind){
  switch(kind){
    // TRONCO CAÍDO - mais sinistro
    case 'log': { 
      const w=8,h=15; 
      return baseObs(W+2, GROUND_Y-h, w,h, '#5a3a2a', '#7a5a4a', 'static'); 
    }
    
    // PEDRA AFIADA - mais perigosa
    case 'rock': { 
      const w=9,h=13; 
      return baseObs(W+2, GROUND_Y-h, w,h, '#4a4a4a', '#6a6a6a', 'static'); 
    }
    
    // TOCO ASSOMBRADO - com cara de monstro
    case 'stump': { 
      const w=7,h=11; 
      return baseObs(W+2, GROUND_Y-h, w,h, '#6a4a3a', '#8a6a5a', 'static'); 
    }
    
    // ARBUSTO ESPIRITUAL - mais alto e denso
    case 'bush': { 
      const w=14,h=12; 
      return baseObs(W+2, GROUND_Y-h, w,h, '#1a5a2a', '#2a7a3a', 'static'); 
    }
    
    // CERCA QUEBRADA - mais sinistra
    case 'fence': { 
      const w=6,h=24; 
      return baseObs(W+2, GROUND_Y-h, w,h, '#5a4a3a', '#7a6a5a', 'static'); 
    }
    
    // ESPINHOS MÁGICOS - brilhando
    case 'spikes': { 
      const w=12,h=8; 
      return baseObs(W+2, GROUND_Y-h, w,h, '#7a8a7a', '#aabb9a', 'static'); 
    }
    
    // MORCEGO ASSOMBRADO - mais detalhado
    case 'bat': { 
      const w=14,h=8; 
      const o = baseObs(W+2, GROUND_Y-randi(25,45), w,h, '#1a1a2a', '#3a3a4a', 'flying'); 
      o.vy = rand(-0.7,0.7); 
      o.wingFrame = 0; 
      o.glow = true; // brilho sinistro
      return o; 
    }
    
    // ÁRVORE CAÍDA - novo obstáculo maior
    case 'fallenTree': { 
      const w=20,h=6; 
      return baseObs(W+2, GROUND_Y-h, w,h, '#4a2a1a', '#6a4a3a', 'static'); 
    }
    
    // RAÍZES - obstáculo rasteiro
    case 'roots': { 
      const w=16,h=4; 
      return baseObs(W+2, GROUND_Y-h, w,h, '#3a2a1a', '#5a4a3a', 'static'); 
    }
    
    // PLATAFORMA DE MADEIRA PODRE
    case 'platform': { 
      const w=16,h=3; 
      return baseObs(W+2, GROUND_Y-randi(20,35), w,h, '#5a4a3a', '#3a2a1a', 'platform'); 
    }
    
    // BURACO ENTRE RAÍZES
    case 'pit': { 
      const w= randi(12,20); 
      return baseObs(W+2, GROUND_Y, w, GROUND_HEIGHT, '#0a0a0a', '#000', 'pit'); 
    }
  }
}
function drawObstacle(o){
  if(o.type==='pit'){
    rect(o.x, GROUND_Y-1, o.w, 1, '#0a0a0a');
    rect(o.x, GROUND_Y, o.w, 2, '#000');
    rect(o.x-1, GROUND_Y-1, 1, 1, '#2aa42a');
    rect(o.x+o.w, GROUND_Y-1, 1, 1, '#2aa42a');
    return;
  }
  
  if(o.type==='flying'){ // MORCEGO MELHORADO
    // Animação das asas
    o.wingFrame = (o.wingFrame || 0) + 0.3;
    const wingFlap = Math.sin(o.wingFrame) * 1.5;
    
    // Cabeça arredondada
    rect(o.x+4, o.y+1, 4, 2, '#1a1a1a');
    
    // Orelhas pontudas
    rect(o.x+3, o.y, 1, 2, '#111');
    rect(o.x+8, o.y, 1, 2, '#111');
    
    // Corpo
    rect(o.x+3, o.y+3, 6, 2, '#222');
    
    // Asas principais (grandes e batendo)
    rect(o.x, o.y+2+wingFlap, 4, 2, '#0a0a0a');
    rect(o.x+8, o.y+2-wingFlap, 4, 2, '#0a0a0a');
    
    // Membranas das asas
    rect(o.x+1, o.y+4+wingFlap, 2, 1, '#080808');
    rect(o.x+9, o.y+4-wingFlap, 2, 1, '#080808');
    
    // Cauda
    rect(o.x+5, o.y+5, 2, 1, '#111');
    
    // Olhos brilhantes
    rect(o.x+5, o.y+1, 1, 1, '#ff3333');
    rect(o.x+6, o.y+1, 1, 1, '#ff3333');
    
    // Boca pequena
    rect(o.x+5, o.y+2, 2, 1, '#8B0000');
    
    return;
  }
  
  // Desenho normal para outros obstáculos
  rect(o.x, o.y, o.w, o.h, o.color);
  for(let i=1;i<o.w;i+=3){ rect(o.x+i, o.y+1, 1, o.h-2, o.detail); }
  
  if(o.type==='platform'){
    rect(o.x, o.y-1, o.w, 1, '#9a9ab0');
    rect(o.x, o.y+o.h, o.w, 1, '#30303a');
  }
  
  if(o.type==='static' && o.h<=7){
    for(let i=0;i<o.w;i+=2){ rect(o.x+i, o.y-2, 1,2, '#cfd4d8'); }
  }
}

function collide(a,b){
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function updateObstacles(){
  for(let i=obstacles.length-1;i>=0;i--){
    const o = obstacles[i];
    o.x -= gameSpeed;
    
    if(o.type==='flying'){
      o.y += o.vy;
      if(o.y < GROUND_Y-52 || o.y > GROUND_Y-10) o.vy*=-1;
      o.wingFrame = (o.wingFrame || 0) + 0.3;
      
      // Som ocasional de morcego
      if(frame % 45 === 0 && Math.random() < 0.3){
        playSound(rand(700, 1100), 80, 'sine');
      }
    }
    
    if(o.type==='platform'){
      if(o.triggered) {
        o.y += 0.6;
        // Som suave quando plataforma cai
        if(Math.floor(o.y) % 5 === 0 && o.y > GROUND_Y-15){
          playSound(180, 50, 'sine');
        }
      }
    }
    
    // Efeito visual quando obstáculo passa
    if(o.x + o.w < 0){
      obstacles.splice(i,1);
      score++;
      
      // Som de obstáculo passado
      playSound(150 + score*15, 80, 'sine');
      
      // Efeito de partículas
      for(let p=0; p<3; p++){
        particles.push({
          x: 5,
          y: GROUND_Y-5,
          vx: rand(-0.5, 0.5),
          vy: rand(-1, -0.2),
          life: randi(20, 40)
        });
      }
      
      if(score>=MAX_SCORE) {
        endGame(true);
        // Melodia de vitória mais elaborada
        setTimeout(() => playSound(523, 150, 'sine'), 100); // C5
        setTimeout(() => playSound(659, 150, 'sine'), 250); // E5
        setTimeout(() => playSound(784, 150, 'sine'), 400); // G5
        setTimeout(() => playSound(1047, 300, 'sine'), 550); // C6
      }
      continue;
    }
    
    if(o.type!=='pit'){
      if(collide(wolf, o)) { 
        screenShake = 12; 
        
        // Efeitos sonoros mais dramáticos
        playSound(200, 400, 'sawtooth'); // hit agudo
        setTimeout(() => playSound(120, 600, 'sine'), 100); // ressonância grave
        setTimeout(() => playSound(80, 800, 'sine'), 300); // fade out
        
        // Efeitos visuais de impacto
        for(let p=0; p<8; p++){
          particles.push({
            x: wolf.x + rand(0, wolf.w),
            y: wolf.y + rand(0, wolf.h),
            vx: rand(-2, 2),
            vy: rand(-3, 1),
            life: randi(30, 60)
          });
        }
        
        endGame(false); 
      }
    }
  }
}
function spawnObstacle(){
  if(obstacleCooldown>0){ obstacleCooldown--; return; }

  const difficulty = Math.min(1 + score*0.05, 3.2);
  // No spawnObstacle(), atualiza o bag:
const bag = ['log','rock','stump','bush','fence','spikes','bat','fallenTree','roots','platform','pit'];

  let kind = bag[randi(0, bag.length)];

  // REGRAS DE SEGURANÇA
  // 1. se o último obstáculo for um buraco, não pode vir outro buraco logo
  if(obstacles.length && obstacles[obstacles.length-1].type === 'pit' && kind === 'pit'){
    kind = 'rock'; // força algo sólido
  }

  // 2. não permitir fence seguido de fence/plataforma
  if(obstacles.length){
    let last = obstacles[obstacles.length-1];
    if((last.type==='fence' || last.type==='platform') && (kind==='fence' || kind==='platform')){
      kind = 'bush';
    }
  }

  // 3. espaçamento mínimo baseado na largura do obstáculo e velocidade
  const minGap = 28 + Math.floor(gameSpeed*7);
  obstacleCooldown = Math.max(minGap, 40 / difficulty);

  // cria obstáculo
  const o = makeObstacle(kind);
  obstacles.push(o);
 }
function endGame(win){ 
  over=true; 
  running=false; 
  
  if(win) {
    score=MAX_SCORE;
    
    // Tentar tocar áudio externo primeiro, fallback para sintetizado
    try {
      winSound.currentTime = 0;
      winSound.play().catch(() => {
        // Se falhar, usa sintetizado
        playSound(523, 150, 'sine'); // C5
        setTimeout(() => playSound(659, 150, 'sine'), 200); // E5
        setTimeout(() => playSound(784, 150, 'sine'), 400); // G5
        setTimeout(() => playSound(1047, 300, 'sine'), 600); // C6
      });
    } catch(e) {
      // Fallback direto se não suportar áudio
      playSound(523, 150, 'sine');
      setTimeout(() => playSound(659, 150, 'sine'), 200);
      setTimeout(() => playSound(784, 150, 'sine'), 400);
      setTimeout(() => playSound(1047, 300, 'sine'), 600);
    }
    
  } else {
    // Game over - tentar áudio externo, fallback sintetizado
    try {
      gameOverSound.currentTime = 0;
      gameOverSound.play().catch(() => {
        playSound(110, 1000, 'sawtooth'); // Nota grave
        playSound(82, 1500, 'sine'); // Nota ainda mais grave
      });
    } catch(e) {
      playSound(110, 1000, 'sawtooth');
      playSound(82, 1500, 'sine');
    }
  }
}

function resetGame(){
  running=true; 
  over=false; 
  frame=0; 
  score=0; 
  screenShake=0; 
  obstacleCooldown=0; 
  gameSpeed=2;
  obstacles.length=0; 
  particles.length=0; 
  moonX = W-22;
  Object.assign(wolf,{ 
    x:6,
    y:GROUND_Y-32,
    w:16,
    h:32,
    vy:0,
    g:0.35,
    jump:-6.6,
    onGround:true,
    state:'run',
    runFrame:0,
    runTick:0 
  });
  
  // Resetar contadores de som
  lastAmbientSound = 0;
  lastBatSound = 0;
  
  // Som de reset - sequência musical
  setTimeout(() => {
    playSound(330, 100, 'sine'); // E4
    setTimeout(() => playSound(392, 100, 'sine'), 100); // G4
    setTimeout(() => playSound(440, 150, 'sine'), 200); // A4
  }, 100);
}
function update(){
  if(running){
    frame++;
    const targetSpeed = 2 + Math.min(4.5, score*0.12);
    gameSpeed += (targetSpeed - gameSpeed) * 0.05;
    const sp = 0.2 + gameSpeed*0.15;
    parallax.far += sp*0.25; parallax.mid += sp*0.55; parallax.near += sp*0.9; parallax.fog += sp*0.7;
    moonX -= 0.01;
    if(moonX < -12) moonX = W+12;
    updateWolf();
    updateObstacles();
    spawnObstacle();
    updateParticles();
    
    // Sons ambientais
    if(frame - lastAmbientSound > 180 && Math.random() < 0.3){
      playSound(rand(80, 150), rand(800, 2000), 'sine');
      lastAmbientSound = frame;
    }
    
    // Som de morcego (mais frequente)
    if(frame - lastBatSound > 90 && Math.random() < 0.4){
      playSound(rand(600, 1000), rand(100, 300), 'sine');
      lastBatSound = frame;
    }
    
    // Som de velocidade (quando tá rápido)
    if(gameSpeed > 4 && frame % 60 === 0){
      playSound(200 + gameSpeed*20, 100, 'sine');
    }
  }
  if(screenShake>0) screenShake--;
}

function draw(){
  ctx.save();
  if(screenShake>0) ctx.translate((Math.random()-0.5)*8, (Math.random()-0.5)*8);
  ctx.clearRect(0,0,cvs.width,cvs.height);
  drawBackground();
  drawGround();
  for(const o of obstacles) drawObstacle(o);
  drawParticles();
  const wf = wolf.state==='run' ? wolf.runFrame : (wolf.state==='jump'?1:3);
  drawPixelWolf(wolf.x, wolf.y, wf, wolf.state);
  text(`Score: ${score}`, 230, 20);
  if(over){
    ctx.fillStyle = 'rgba(0,0,0,.65)';
    ctx.fillRect(0,0,cvs.width,cvs.height);
    
    if(score>=MAX_SCORE){
      // Desenhar imagem de vitória centralizada
      if(winImage.complete){
        const imgWidth = 1000;
        const imgHeight = 600;
        const x = (cvs.width - imgWidth) / 2;
        const y = 30;
        ctx.drawImage(winImage, x, y, imgWidth, imgHeight);
      }
      text('LOBISOMEM ESCAPOU!', 40, 52, 8);
      text('★ MITO DO FOLCLORE ★', 60, 86, 6);
    } else {
      text('CAPTURADO PELO MAL!', 40, 52, 8);
      text('O FOLCLORE RESISTE...', 70, 86, 5);
    }
    text('[R] Reiniciar', 100, 120, 5);
  }
  ctx.restore();
}

function loop(){ update(); draw(); requestAnimationFrame(loop); }

addEventListener('keydown', e=>{
  if(['Space','ArrowUp','KeyW','KeyR'].includes(e.code)) e.preventDefault();
  if((e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW') && wolf.onGround && !over){ 
    wolf.vy = wolf.jump; 
    playSound(350, 120, 'sine'); // som de pulo mais agudo
  }
  if(e.code==='KeyR' && over) {
    resetGame();
    playSound(300, 200, 'sine'); // som de reset
  }
});
addEventListener('touchstart', e=>{ 
  e.preventDefault(); 
  if(wolf.onGround && !over) { 
    wolf.vy = wolf.jump; 
    playSound(350, 120, 'sine'); // som de pulo
  }
}, { passive:false });


loop();

