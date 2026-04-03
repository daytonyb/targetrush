const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const p1ScoreEl = document.getElementById('p1-score');
const p2ScoreEl = document.getElementById('p2-score');
const gameOverScreen = document.getElementById('gameOverScreen');
const winnerText = document.getElementById('winnerText');
const startScreen = document.getElementById('startScreen');
const settingsScreen = document.getElementById('settingsScreen'); 
const survivalStats = document.getElementById('survivalStats');

// Input DOM Elements
const winScoreInput = document.getElementById('winScoreInput');
const bouncerRateInput = document.getElementById('bouncerRateInput');
const powerupRateInput = document.getElementById('powerupRateInput');
const terrainToggle = document.getElementById('terrainToggle'); 
const powerupsToggle = document.getElementById('powerupsToggle'); 
const bouncersToggle = document.getElementById('bouncersToggle'); 
const lasersToggle = document.getElementById('lasersToggle'); 
const blackHolesToggle = document.getElementById('blackHolesToggle'); 
const decoysToggle = document.getElementById('decoysToggle'); 
const aiDifficultySelect = document.getElementById('aiDifficultySelect'); 

// --- GAME STATE ---
let p1Score = 0;
let p2Score = 0;
let isGameOver = false;
let hasStarted = false; 
let isSettingsOpen = false; 

let gameMode = 2; // 1: Time Attack, 2: Versus, 3: Vs AI, 4: Co-op Survival
let timeFrames = 0; 
let sharedLives = 3; 
let totalCoopScore = 0;

// Settings Variables
let winScore = 10;
let bouncerSpawnRate = 5;
let powerUpSpawnSeconds = 5;
let terrainEnabled = true; 
let powerupsEnabled = true; 
let bouncersEnabled = true; 
let lasersEnabled = true;
let blackHolesEnabled = true;
let decoysEnabled = true;
let aiDifficulty = 'medium'; // easy, medium, hard, impossible

const baseSpeed = 6;
const playerSize = 30;
let screenShake = 0; 
let powerUpTimer = powerUpSpawnSeconds * 60; 
let dynamicHazardTimer = 180; 
let totalCoinsCollected = 0;

// AI Variables
let currentAITarget = null;

// --- ENTITIES ---
let p1 = { x: 100, y: 300, vx: 0, vy: 0, color: '#ff4757', speedMult: 1, freezeTimer: 0, ghostTimer: 0, stunTimer: 0, roundScore: 0, trail: [] };
let p2 = { x: 670, y: 300, vx: 0, vy: 0, color: '#1e90ff', speedMult: 1, freezeTimer: 0, ghostTimer: 0, stunTimer: 0, roundScore: 0, trail: [] };

let targets = []; 
let decoy = { x: -100, y: -100, radius: 15, color: '#d35400', active: false }; 
let powerUps = []; 
let bouncers = []; 
let obstacles = [];
let particles = []; 
let terrains = []; 
let lasers = []; 
let blackHoles = [];

// --- INPUTS ---
const keys = {};
window.addEventListener('keydown', e => { keys[e.key] = true; });
window.addEventListener('keyup', e => { keys[e.key] = false; });

// --- UTILITIES ---
function isColliding(rect1, rect2) {
    return rect1.x < rect2.x + rect2.w && rect1.x + rect1.w > rect2.x &&
           rect1.y < rect2.y + rect2.h && rect1.y + rect1.h > rect2.y;
}

function getDistance(x1, y1, x2, y2) {
    const dx = x1 - x2;
    const dy = y1 - y2;
    return Math.sqrt(dx * dx + dy * dy);
}

function spawnParticles(x, y, color) {
    for (let i = 0; i < 15; i++) {
        particles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            life: 1.0, 
            color: color
        });
    }
}

// --- LEVEL GENERATION ---
function getSafeSpawn(radius) {
    let safe = false;
    let pos = { x: 0, y: 0 };
    
    while (!safe) {
        pos.x = Math.random() * (canvas.width - radius * 4) + radius * 2;
        pos.y = Math.random() * (canvas.height - radius * 4) + radius * 2;
        safe = true; 
        
        let itemBox = { x: pos.x - radius, y: pos.y - radius, w: radius * 2, h: radius * 2 };

        for (let obs of obstacles) {
            if (isColliding(itemBox, obs)) { safe = false; break; }
        }
    }
    return pos;
}

function spawnPowerUp() {
    let powerPos = getSafeSpawn(12);
    let type = Math.floor(Math.random() * 3); 
    let color = type === 0 ? '#2ed573' : (type === 1 ? '#48dbfb' : '#9b59b6'); 

    powerUps.push({ x: powerPos.x, y: powerPos.y, radius: 12, type: type, color: color });
}

function randomizeLevel() {
    obstacles = []; terrains = []; 

    if (terrainEnabled) {
        const numTerrains = Math.floor(Math.random() * 3) + 2; 
        for (let i = 0; i < numTerrains; i++) {
            terrains.push({
                x: Math.random() * (canvas.width - 150), y: Math.random() * (canvas.height - 150),
                w: Math.random() * 120 + 80, h: Math.random() * 120 + 80,
                type: Math.random() > 0.5 ? 'ice' : 'mud' 
            });
        }
    }

    const numObstacles = Math.floor(Math.random() * 4) + 4; 
    for (let i = 0; i < numObstacles; i++) {
        let valid = false; let newObs;
        while (!valid) {
            newObs = { x: Math.random() * (canvas.width - 100), y: Math.random() * (canvas.height - 100), w: Math.random() * 80 + 40, h: Math.random() * 80 + 40 };
            const buffer = 30; 
            const p1Box = { x: p1.x - buffer, y: p1.y - buffer, w: playerSize + buffer*2, h: playerSize + buffer*2 };
            const p2Box = { x: p2.x - buffer, y: p2.y - buffer, w: playerSize + buffer*2, h: playerSize + buffer*2 };
            if (!isColliding(p1Box, newObs) && !isColliding(p2Box, newObs)) valid = true;
        }
        obstacles.push(newObs);
    }

    targets = [];
    for (let i = 0; i < 3; i++) {
        let pos = getSafeSpawn(15);
        targets.push({ x: pos.x, y: pos.y, radius: 15, color: '#eccc68' });
    }

    p1.roundScore = 0; p2.roundScore = 0;

    decoy.active = decoysEnabled && (Math.random() > 0.5);
    if (decoy.active) {
        let decoyPos = getSafeSpawn(decoy.radius);
        decoy.x = decoyPos.x; decoy.y = decoyPos.y;
    }
}

// --- PHYSICS & MOVEMENT ---
function moveEntitySmoothly(entity, dx, dy, isGhost) {
    entity.x += dx;
    if (entity.x < 0) { entity.x = 0; entity.vx *= -0.5; }
    if (entity.x > canvas.width - playerSize) { entity.x = canvas.width - playerSize; entity.vx *= -0.5; }
    
    if (!isGhost) {
        for (let obs of obstacles) {
            if (isColliding({x: entity.x, y: entity.y, w: playerSize, h: playerSize}, obs)) {
                entity.x -= dx; entity.vx *= -0.3; break;
            }
        }
    }

    entity.y += dy;
    if (entity.y < 0) { entity.y = 0; entity.vy *= -0.5; }
    if (entity.y > canvas.height - playerSize) { entity.y = canvas.height - playerSize; entity.vy *= -0.5; }
    
    if (!isGhost) {
        for (let obs of obstacles) {
            if (isColliding({x: entity.x, y: entity.y, w: playerSize, h: playerSize}, obs)) {
                entity.y -= dy; entity.vy *= -0.3; break;
            }
        }
    }
}

function applyPhysics(player, upKey, downKey, leftKey, rightKey) {
    if (player.freezeTimer > 0 || player.stunTimer > 0) {
        player.vx = 0; player.vy = 0; return;
    }

    let accel = 1.2 * player.speedMult; 
    let friction = 0.82; 
    let maxSpeed = baseSpeed * player.speedMult;

    let cx = player.x + playerSize / 2;
    let cy = player.y + playerSize / 2;
    let onIce = false; let onMud = false;

    for (let t of terrains) {
        if (cx > t.x && cx < t.x + t.w && cy > t.y && cy < t.y + t.h) {
            if (t.type === 'ice') onIce = true;
            if (t.type === 'mud') onMud = true;
        }
    }

    if (onIce) { accel = 0.15 * player.speedMult; friction = 0.99; } 
    else if (onMud) { accel = 1.0 * player.speedMult; friction = 0.5; maxSpeed *= 0.35; }

    if (upKey) player.vy -= accel;
    if (downKey) player.vy += accel;
    if (leftKey) player.vx -= accel;
    if (rightKey) player.vx += accel;

    player.vx *= friction; player.vy *= friction;

    let currentSpeed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
    if (currentSpeed > maxSpeed && !onIce) {
        let ratio = maxSpeed / currentSpeed;
        player.vx *= ratio; player.vy *= ratio;
    }
}

// --- AI LOGIC ---
function runAILogic(aiPlayer) {
    let up = false, down = false, left = false, right = false;
    
    let reactionFrames = 0;
    let aiSpeedMult = 1.0;

    // Scale intelligence based on settings
    if (aiDifficulty === 'easy') { reactionFrames = 45; aiSpeedMult = 0.5; } 
    else if (aiDifficulty === 'medium') { reactionFrames = 15; aiSpeedMult = 0.85; } 
    else if (aiDifficulty === 'hard') { reactionFrames = 5; aiSpeedMult = 1.1; } 
    else if (aiDifficulty === 'impossible') { reactionFrames = 1; aiSpeedMult = 1.5; }

    if (targets.length > 0) {
        // Only rethink pathing occasionally on lower difficulties
        if (timeFrames % reactionFrames === 0 || !currentAITarget) {
            let closest = targets[0];
            let minDist = getDistance(aiPlayer.x, aiPlayer.y, closest.x, closest.y);
            
            for (let i = 1; i < targets.length; i++) {
                let dist = getDistance(aiPlayer.x, aiPlayer.y, targets[i].x, targets[i].y);
                if (dist < minDist) { minDist = dist; closest = targets[i]; }
            }

            // Easy/Medium bots might accidentally target a decoy coin if it's closer
            if (decoy.active && (aiDifficulty === 'easy' || aiDifficulty === 'medium')) {
                let decoyDist = getDistance(aiPlayer.x, aiPlayer.y, decoy.x, decoy.y);
                if (decoyDist < minDist) {
                    if (aiDifficulty === 'easy' || Math.random() > 0.5) closest = decoy;
                }
            }
            currentAITarget = closest;
        }

        if (currentAITarget) {
            if (aiPlayer.y + playerSize/2 > currentAITarget.y + 10) up = true;
            if (aiPlayer.y + playerSize/2 < currentAITarget.y - 10) down = true;
            if (aiPlayer.x + playerSize/2 > currentAITarget.x + 10) left = true;
            if (aiPlayer.x + playerSize/2 < currentAITarget.x - 10) right = true;
        }
    }

    // Temporarily apply the AI Difficulty speed scale without breaking Power-Up speeds
    let originalMult = aiPlayer.speedMult;
    aiPlayer.speedMult = originalMult * aiSpeedMult;
    applyPhysics(aiPlayer, up, down, left, right);
    aiPlayer.speedMult = originalMult; 
}

// --- PLAYER DAMAGE / STUN ---
function hitPlayer(player, amount = 1) {
    if (player.ghostTimer > 0) return; 
    
    if (gameMode === 4) {
        sharedLives -= amount;
        player.ghostTimer = 120; 
        screenShake = 15;
        updateScoreboard();
        if (sharedLives <= 0) endGame(0); 
    } else {
        player.stunTimer = 120; screenShake = 10;
    }
}

// --- MAIN UPDATE LOGIC ---
function update() {
    if (isGameOver || isSettingsOpen) return;

    if (gameMode === 1 || gameMode === 4) {
        timeFrames++;
        if (gameMode === 1) p2ScoreEl.innerText = `Time: ${(timeFrames / 60).toFixed(2)}s`;
    } else if (gameMode === 3) {
        timeFrames++; // Ensure timeFrames updates for AI reaction timings
    }

    [p1, p2].forEach(p => {
        if (p.freezeTimer > 0) p.freezeTimer--;
        if (p.stunTimer > 0) p.stunTimer--;
        if (p.ghostTimer > 0) p.ghostTimer--;
        if (p.speedMult > 1) { 
            p.speedTimer--;
            if (p.speedTimer <= 0) p.speedMult = 1;
        }
        p.trail.push({x: p.x, y: p.y});
        if (p.trail.length > 10) p.trail.shift();
    });

    if (screenShake > 0) screenShake--;

    if (powerupsEnabled) {
        powerUpTimer--;
        if (powerUpTimer <= 0) {
            spawnPowerUp();
            powerUpTimer = powerUpSpawnSeconds * 60; 
        }
    }

    // Dynamic Hazards Spawner
    if ((lasersEnabled || blackHolesEnabled) && (gameMode === 2 || gameMode === 3 || gameMode === 4)) {
        dynamicHazardTimer--;
        if (dynamicHazardTimer <= 0) {
            
            let spawnType = '';
            if (lasersEnabled && blackHolesEnabled) spawnType = Math.random() > 0.5 ? 'laser' : 'blackhole';
            else if (lasersEnabled) spawnType = 'laser';
            else if (blackHolesEnabled) spawnType = 'blackhole';

            if (spawnType === 'laser') {
                let isVertical = Math.random() > 0.5;
                let pos = isVertical ? Math.random() * canvas.width : Math.random() * canvas.height;
                lasers.push({ pos: pos, isVertical: isVertical, state: 'warning', timer: 60 });
            } else if (spawnType === 'blackhole') {
                let safePos = getSafeSpawn(40);
                blackHoles.push({ x: safePos.x, y: safePos.y, radius: 0, maxRadius: 30, timer: 300 });
            }

            let nextSpawn = gameMode === 4 ? Math.max(60, 240 - (timeFrames / 60)) : 240;
            dynamicHazardTimer = nextSpawn; 
        }
    }

    applyPhysics(p1, keys['w'], keys['s'], keys['a'], keys['d']);
    
    if (gameMode === 2 || gameMode === 4) {
        applyPhysics(p2, keys['ArrowUp'], keys['ArrowDown'], keys['ArrowLeft'], keys['ArrowRight']);
    } else if (gameMode === 3) {
        runAILogic(p2);
    }

    let p1OldXY = {x: p1.x, y: p1.y}; let p2OldXY = {x: p2.x, y: p2.y};

    moveEntitySmoothly(p1, p1.vx, p1.vy, p1.ghostTimer > 0);
    
    if (gameMode !== 1) {
        moveEntitySmoothly(p2, p2.vx, p2.vy, p2.ghostTimer > 0);

        if (isColliding({x: p1.x, y: p1.y, w: playerSize, h: playerSize}, {x: p2.x, y: p2.y, w: playerSize, h: playerSize})) {
            p1.x = p1OldXY.x; p1.y = p1OldXY.y;
            p2.x = p2OldXY.x; p2.y = p2OldXY.y;
            
            let tempVx = p1.vx; let tempVy = p1.vy;
            p1.vx = p2.vx * 1.5; p1.vy = p2.vy * 1.5;
            p2.vx = tempVx * 1.5; p2.vy = tempVy * 1.5;
            screenShake = 3; 
        }
    }

    // Process Black Holes
    for (let i = blackHoles.length - 1; i >= 0; i--) {
        let bh = blackHoles[i];
        bh.timer--;
        if (bh.radius < bh.maxRadius) bh.radius += 0.5;

        [p1, p2].forEach(p => {
            if (p.ghostTimer > 0 || (p === p2 && gameMode === 1)) return;
            let dist = getDistance(p.x + playerSize/2, p.y + playerSize/2, bh.x, bh.y);
            if (dist < 200) {
                let force = (200 - dist) / 200 * 1.5; 
                let angle = Math.atan2(bh.y - (p.y + playerSize/2), bh.x - (p.x + playerSize/2));
                p.vx += Math.cos(angle) * force; p.vy += Math.sin(angle) * force;
            }
        });
        if (bh.timer <= 0) blackHoles.splice(i, 1);
    }

    // Process Lasers
    for (let i = lasers.length - 1; i >= 0; i--) {
        let l = lasers[i];
        l.timer--;
        if (l.state === 'warning' && l.timer <= 0) {
            l.state = 'firing'; l.timer = 20; screenShake = 5;
        } else if (l.state === 'firing') {
            [p1, p2].forEach(p => {
                if (p === p2 && gameMode === 1) return;
                let cx = p.x + playerSize/2; let cy = p.y + playerSize/2;
                let isHit = l.isVertical ? Math.abs(cx - l.pos) < playerSize/2 + 10 : Math.abs(cy - l.pos) < playerSize/2 + 10;
                if (isHit) hitPlayer(p);
            });
            if (l.timer <= 0) lasers.splice(i, 1);
        }
    }

    // Process Bouncers
    bouncers.forEach(bouncer => {
        bouncer.x += bouncer.dx;
        if (bouncer.x < bouncer.radius || bouncer.x > canvas.width - bouncer.radius) {
            bouncer.dx *= -1; bouncer.x = Math.max(bouncer.radius, Math.min(canvas.width - bouncer.radius, bouncer.x)); 
        } else {
            let bBox = { x: bouncer.x - bouncer.radius, y: bouncer.y - bouncer.radius, w: bouncer.radius * 2, h: bouncer.radius * 2 };
            for (let obs of obstacles) {
                if (isColliding(bBox, obs)) { bouncer.dx *= -1; bouncer.x += bouncer.dx; break; }
            }
        }

        bouncer.y += bouncer.dy;
        if (bouncer.y < bouncer.radius || bouncer.y > canvas.height - bouncer.radius) {
            bouncer.dy *= -1; bouncer.y = Math.max(bouncer.radius, Math.min(canvas.height - bouncer.radius, bouncer.y));
        } else {
            let bBox = { x: bouncer.x - bouncer.radius, y: bouncer.y - bouncer.radius, w: bouncer.radius * 2, h: bouncer.radius * 2 };
            for (let obs of obstacles) {
                if (isColliding(bBox, obs)) { bouncer.dy *= -1; bouncer.y += bouncer.dy; break; }
            }
        }

        if (getDistance(p1.x + playerSize/2, p1.y + playerSize/2, bouncer.x, bouncer.y) < playerSize/2 + bouncer.radius) hitPlayer(p1);
        if (gameMode !== 1 && getDistance(p2.x + playerSize/2, p2.y + playerSize/2, bouncer.x, bouncer.y) < playerSize/2 + bouncer.radius) hitPlayer(p2);
    });

    if (checkCollections(p1, p2, 1)) return; 
    if (gameMode !== 1) checkCollections(p2, p1, 2);

    particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.life -= 0.05; });
    particles = particles.filter(p => p.life > 0);
}

function checkCollections(player, opponent, playerNum) {
    let levelReset = false;

    for (let i = targets.length - 1; i >= 0; i--) {
        let t = targets[i];
        if (getDistance(player.x + playerSize/2, player.y + playerSize/2, t.x, t.y) < playerSize/2 + t.radius) {
            spawnParticles(t.x, t.y, t.color);
            screenShake = 5;
            
            player.roundScore++; targets.splice(i, 1); totalCoinsCollected++;
            
            if (gameMode === 4) { totalCoopScore++; updateScoreboard(); }

            if (totalCoinsCollected % bouncerSpawnRate === 0 && bouncersEnabled) {
                let safePos = getSafeSpawn(12); 
                bouncers.push({
                    x: safePos.x, y: safePos.y,
                    dx: Math.random() > 0.5 ? 4 : -4, dy: Math.random() > 0.5 ? 4 : -4, radius: 12, color: '#ff6b81'
                });
            }

            if (player.roundScore >= 2) {
                if (gameMode === 4) { randomizeLevel(); } 
                else {
                    if (playerNum === 1) p1Score++; else p2Score++;
                    updateScoreboard();
                    if ((p1Score >= winScore || p2Score >= winScore) && gameMode !== 1) endGame(playerNum);
                    else randomizeLevel();
                }
                levelReset = true; break; 
            }
        }
    }

    if (levelReset) return true; 

    if (decoy.active && getDistance(player.x + playerSize/2, player.y + playerSize/2, decoy.x, decoy.y) < playerSize/2 + decoy.radius) {
        spawnParticles(decoy.x, decoy.y, decoy.color);
        screenShake = 15; decoy.active = false;
        
        if (gameMode === 4) hitPlayer(player, 1);
        else {
            if (playerNum === 1) p1Score = Math.max(0, p1Score - 1); else p2Score = Math.max(0, p2Score - 1);
            updateScoreboard();
        }
    }

    for (let i = powerUps.length - 1; i >= 0; i--) {
        let pu = powerUps[i];
        if (getDistance(player.x + playerSize/2, player.y + playerSize/2, pu.x, pu.y) < playerSize/2 + pu.radius) {
            spawnParticles(pu.x, pu.y, pu.color);
            if (pu.type === 0) { player.speedMult = 2.0; player.speedTimer = 180; } 
            if (pu.type === 1 && gameMode !== 1 && gameMode !== 4) { opponent.freezeTimer = 90; } 
            if (pu.type === 2) { player.ghostTimer = 300; } 
            powerUps.splice(i, 1);
        }
    }

    return false;
}

// --- GAME MANAGEMENT ---
function applySettings() {
    winScore = Math.max(1, parseInt(winScoreInput.value) || 10);
    bouncerSpawnRate = Math.max(1, parseInt(bouncerRateInput.value) || 5);
    powerUpSpawnSeconds = Math.max(1, parseInt(powerupRateInput.value) || 5);
    
    terrainEnabled = terrainToggle.checked; 
    powerupsEnabled = powerupsToggle.checked;
    bouncersEnabled = bouncersToggle.checked;
    lasersEnabled = lasersToggle.checked;
    blackHolesEnabled = blackHolesToggle.checked;
    decoysEnabled = decoysToggle.checked;
    aiDifficulty = aiDifficultySelect.value;

    if (!terrainEnabled) terrains = [];
    if (!bouncersEnabled) bouncers = []; 
    if (!lasersEnabled) lasers = [];
    if (!blackHolesEnabled) blackHoles = [];
    if (!powerupsEnabled) powerUps = [];
    if (!decoysEnabled) decoy.active = false;

    toggleSettings(); 
}

function startGame(mode) {
    gameMode = mode;
    startScreen.classList.add('hidden');
    hasStarted = true;
    resetGame();
}

function toggleSettings() {
    isSettingsOpen = !isSettingsOpen;
    if (isSettingsOpen) {
        winScoreInput.value = winScore; bouncerRateInput.value = bouncerSpawnRate; powerupRateInput.value = powerUpSpawnSeconds;
        
        terrainToggle.checked = terrainEnabled; 
        powerupsToggle.checked = powerupsEnabled; 
        bouncersToggle.checked = bouncersEnabled; 
        lasersToggle.checked = lasersEnabled;
        blackHolesToggle.checked = blackHolesEnabled;
        decoysToggle.checked = decoysEnabled;
        aiDifficultySelect.value = aiDifficulty;

        settingsScreen.classList.remove('hidden');
    } else {
        settingsScreen.classList.add('hidden');
    }
}

function updateScoreboard() {
    if (gameMode === 1) {
        p1ScoreEl.innerText = `Points: ${p1Score}`;
        p2ScoreEl.innerText = `Time: 0.00s`; p2ScoreEl.style.color = '#f1c40f'; 
    } else if (gameMode === 4) {
        p1ScoreEl.innerText = `Co-op Score: ${totalCoopScore}`;
        p2ScoreEl.innerText = `Shared Lives: ${'❤️'.repeat(Math.max(0, sharedLives))}`; 
        p2ScoreEl.style.color = '#ff4757'; 
    } else {
        p1ScoreEl.innerText = `Player 1: ${p1Score}`;
        p2ScoreEl.innerText = gameMode === 3 ? `AI Bot (${aiDifficulty}): ${p2Score}` : `Player 2: ${p2Score}`;
        p2ScoreEl.style.color = '#1e90ff'; 
    }
}

function endGame(winningPlayer) {
    isGameOver = true;
    gameOverScreen.classList.remove('hidden');
    survivalStats.classList.add('hidden');
    
    if (gameMode === 1) {
        winnerText.innerText = `Finished in ${(timeFrames / 60).toFixed(2)}s!`; winnerText.style.color = '#eccc68';
    } else if (gameMode === 4) {
        winnerText.innerText = `Game Over!`; winnerText.style.color = '#ff6b81';
        survivalStats.innerText = `Targets Collected: ${totalCoopScore} | Time Survived: ${(timeFrames / 60).toFixed(1)}s`;
        survivalStats.classList.remove('hidden');
    } else {
        let name = winningPlayer === 1 ? 'Player 1' : (gameMode === 3 ? 'AI Bot' : 'Player 2');
        winnerText.innerText = `${name} Wins!`;
        winnerText.style.color = winningPlayer === 1 ? p1.color : p2.color;
    }
}

function resetGame() {
    p1Score = 0; p2Score = 0;
    timeFrames = 0; sharedLives = 3; totalCoopScore = 0; currentAITarget = null;
    
    p1.x = 100; p1.y = 300; p1.vx = 0; p1.vy = 0; p1.trail = []; p1.roundScore = 0; p1.ghostTimer = 0; p1.speedMult = 1; p1.stunTimer = 0;
    p2.x = 670; p2.y = 300; p2.vx = 0; p2.vy = 0; p2.trail = []; p2.roundScore = 0; p2.ghostTimer = 0; p2.speedMult = 1; p2.stunTimer = 0;
    
    if (bouncersEnabled) bouncers = [{ x: 400, y: 300, dx: 4, dy: 4, radius: 12, color: '#ff6b81' }];
    else bouncers = [];
    
    powerUps = []; lasers = []; blackHoles = [];
    powerUpTimer = powerUpSpawnSeconds * 60; dynamicHazardTimer = 180; totalCoinsCollected = 0;
    
    updateScoreboard();
    isGameOver = false; isSettingsOpen = false; 
    gameOverScreen.classList.add('hidden'); settingsScreen.classList.add('hidden');
    randomizeLevel();
}

// --- DRAWING LOGIC ---
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    if (screenShake > 0 && !isSettingsOpen) {
        const dx = (Math.random() - 0.5) * 10;
        const dy = (Math.random() - 0.5) * 10;
        ctx.translate(dx, dy);
    }

    terrains.forEach(t => {
        ctx.fillStyle = t.type === 'ice' ? 'rgba(126, 255, 245, 0.2)' : 'rgba(141, 110, 99, 0.3)';
        ctx.fillRect(t.x, t.y, t.w, t.h);
    });

    blackHoles.forEach(bh => {
        let gradient = ctx.createRadialGradient(bh.x, bh.y, 0, bh.x, bh.y, bh.radius);
        gradient.addColorStop(0, '#000'); gradient.addColorStop(0.8, 'rgba(74, 35, 90, 0.8)'); gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gradient; ctx.beginPath(); ctx.arc(bh.x, bh.y, bh.radius * 2, 0, Math.PI*2); ctx.fill();
    });

    ctx.fillStyle = '#576574'; 
    for (let obs of obstacles) ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

    lasers.forEach(l => {
        if (l.state === 'warning') {
            ctx.fillStyle = `rgba(255, 107, 129, ${0.2 + Math.abs(Math.sin(l.timer * 0.5)) * 0.3})`;
            if (l.isVertical) ctx.fillRect(l.pos - 10, 0, 20, canvas.height); else ctx.fillRect(0, l.pos - 10, canvas.width, 20);
        } else if (l.state === 'firing') {
            ctx.fillStyle = '#ff4757'; ctx.shadowBlur = 15; ctx.shadowColor = '#ff4757';
            if (l.isVertical) ctx.fillRect(l.pos - 15, 0, 30, canvas.height); else ctx.fillRect(0, l.pos - 15, canvas.width, 30);
            ctx.shadowBlur = 0;
        }
    });

    p1.trail.forEach((pos, index) => {
        ctx.fillStyle = p1.color; ctx.globalAlpha = index / p1.trail.length * 0.5; 
        ctx.fillRect(pos.x + 5, pos.y + 5, playerSize - 10, playerSize - 10);
    });

    if (gameMode !== 1) {
        p2.trail.forEach((pos, index) => {
            ctx.fillStyle = p2.color; ctx.globalAlpha = index / p2.trail.length * 0.5; 
            ctx.fillRect(pos.x + 5, pos.y + 5, playerSize - 10, playerSize - 10);
        });
    }

    ctx.globalAlpha = 1.0;

    const drawPlayer = (p) => {
        if (p.ghostTimer > 0) ctx.globalAlpha = (Math.floor(p.ghostTimer / 5) % 2 === 0) ? 0.3 : 0.7; 
        ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, playerSize, playerSize); ctx.globalAlpha = 1.0;

        if (p.freezeTimer > 0 || p.stunTimer > 0) {
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(p.x, p.y, playerSize, playerSize);
        }

        if (p.roundScore === 1 && gameMode !== 4) {
            ctx.beginPath(); ctx.arc(p.x + playerSize / 2, p.y + playerSize / 2, 6, 0, Math.PI * 2);
            ctx.fillStyle = '#eccc68'; ctx.fill(); ctx.closePath();
        }
    };
    
    drawPlayer(p1);
    if (gameMode !== 1) drawPlayer(p2);

    targets.forEach(t => {
        ctx.beginPath(); ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2); ctx.fillStyle = t.color; ctx.fill(); ctx.closePath();
    });

    if (decoy.active) {
        ctx.beginPath(); ctx.arc(decoy.x, decoy.y, decoy.radius, 0, Math.PI * 2); ctx.fillStyle = decoy.color; ctx.fill(); ctx.closePath();
    }

    powerUps.forEach(pu => {
        ctx.beginPath(); ctx.arc(pu.x, pu.y, pu.radius, 0, Math.PI * 2); ctx.fillStyle = pu.color; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.closePath();
    });

    bouncers.forEach(bouncer => {
        ctx.beginPath(); ctx.arc(bouncer.x, bouncer.y, bouncer.radius, 0, Math.PI * 2); ctx.fillStyle = bouncer.color; ctx.fill(); ctx.closePath();
    });

    particles.forEach(p => {
        ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 6, 6);
    });
    ctx.globalAlpha = 1.0;

    ctx.restore(); 
}

function gameLoop() {
    if (hasStarted) { update(); draw(); }
    requestAnimationFrame(gameLoop);
}

gameLoop();