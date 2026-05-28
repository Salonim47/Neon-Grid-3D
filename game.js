// Game constants
const MAP_WIDTH = 12;
const MAP_HEIGHT = 12;
const MAP = [
    [1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,2,2,0,3,3,0,1,1,0,1],
    [1,0,2,0,0,0,3,0,0,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,1,1,1,0,2,2,2,2,0,1],
    [1,0,1,0,0,0,0,0,0,2,0,1],
    [1,0,1,0,3,3,3,3,0,2,0,1],
    [1,0,0,0,3,0,0,3,0,0,0,1],
    [1,0,2,0,3,0,0,3,0,1,0,1], // Cell (6, 9) changed to 0 to keep it open, cell (6, 9) was 4 but portal is at (6, 9) dynamically
    [1,0,2,0,0,0,0,0,0,1,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1]
];

// Set Portal position dynamically at (6, 9)
const PORTAL_X = 6.5;
const PORTAL_Y = 9.5;
MAP[9][6] = 4; // Portal wall type 4

// DOM Elements
const gameCanvas = document.getElementById('gameCanvas');
const ctx = gameCanvas.getContext('2d');
const minimapCanvas = document.getElementById('minimapCanvas');
const minimapCtx = minimapCanvas.getContext('2d');
const scoreVal = document.getElementById('scoreVal');
const killsVal = document.getElementById('killsVal');
const hpBar = document.getElementById('hpBar');
const hpText = document.getElementById('hpText');
const shieldBar = document.getElementById('shieldBar');
const shieldText = document.getElementById('shieldText');
const ammoBar = document.getElementById('ammoBar');
const ammoText = document.getElementById('ammoText');
const startOverlay = document.getElementById('startOverlay');
const startBtn = document.getElementById('startBtn');
const sysLogs = document.getElementById('sysLogs');

// Player States
const player = {
    x: 1.5,
    y: 1.5,
    angle: 0.0,
    fov: Math.PI / 3, // 60 degrees
    speed: 0,
    rotSpeed: 0,
    health: 100,
    shield: 100,
    energy: 100,
    score: 0,
    kills: 0,
    isFiring: false,
    fireFrame: 0,
    screenShake: 0
};

// Enemy Drones
let drones = [
    { id: 1, x: 3.5, y: 3.5, health: 50, maxHealth: 50, isDead: false, animOffset: 0 },
    { id: 2, x: 8.5, y: 4.5, health: 50, maxHealth: 50, isDead: false, animOffset: Math.PI / 2 },
    { id: 3, x: 8.5, y: 8.5, health: 50, maxHealth: 50, isDead: false, animOffset: Math.PI },
    { id: 4, x: 3.5, y: 8.5, health: 50, maxHealth: 50, isDead: false, animOffset: Math.PI * 1.5 }
];

// Laser particle triggers
let particles = [];

// Z-buffer for rendering occlusion checks
let zBuffer = new Array(640).fill(Infinity);

// Input Tracking
const keys = {
    w: false, a: false, s: false, d: false,
    q: false, e: false, ArrowLeft: false, ArrowRight: false,
    ArrowUp: false, ArrowDown: false
};

// Audio Engine (Web Audio API)
let audioCtx = null;

// Initialize audio and controls
function initGame() {
    // 1. Audio Startup
    try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        addLog("AUDIO SYNTH INTERFACE LOADED.");
        playChime();
    } catch (e) {
        console.error("Audio Context initialization failed: ", e);
    }

    // 2. Hide Splash
    startOverlay.style.opacity = 0;
    setTimeout(() => {
        startOverlay.style.display = 'none';
    }, 500);

    // 3. Pointer Lock
    gameCanvas.addEventListener('click', () => {
        if (document.pointerLockElement !== gameCanvas) {
            gameCanvas.requestPointerLock();
        } else {
            fireWeapon();
        }
    });

    addLog("VR ENVIRONMENT SYSTEM INITIALIZED.");
    addLog("OBJECTIVE: DEACTIVATE ALL DRONES.");
}

// System Logs Appender
function addLog(text) {
    const line = document.createElement('div');
    line.className = 'log-line';
    line.innerText = `>> ${text}`;
    sysLogs.appendChild(line);
    sysLogs.scrollTop = sysLogs.scrollHeight;
}

// Input listeners
window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key in keys) keys[key] = true;
    if (e.key in keys) keys[e.key] = true;
});

window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (key in keys) keys[key] = false;
    if (e.key in keys) keys[e.key] = false;
});

document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === gameCanvas) {
        addLog("DECK RETICLE LINKED (MOUSE MOUSE-LOOK ACTIVE).");
    } else {
        addLog("DECK RETICLE DETACHED.");
    }
});

document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === gameCanvas) {
        player.angle += e.movementX * 0.0035;
        // Keep angle bound between 0 and 2*PI
        player.angle = (player.angle + Math.PI * 2) % (Math.PI * 2);
    }
});

// Synthesized dynamic sound makers
function playLaserSound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, audioCtx.currentTime + 0.15);
    
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
}

function playExplosionSound() {
    if (!audioCtx) return;
    // Generate white noise buffer
    const bufferSize = audioCtx.sampleRate * 0.5; // 0.5 seconds
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    
    const noiseNode = audioCtx.createBufferSource();
    noiseNode.buffer = buffer;
    
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, audioCtx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + 0.5);
    
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
    
    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    
    noiseNode.start();
    noiseNode.stop(audioCtx.currentTime + 0.5);
}

function playHurtSound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(50, audioCtx.currentTime + 0.2);
    
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.2);
}

function playChime() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, audioCtx.currentTime);
    osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.1);
    
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.25);
}

// Trigger blaster firing mechanics
function fireWeapon() {
    if (player.energy < 15) {
        addLog("BLASTER CORES OUT OF CHARGE. WAIT FOR REGEN.");
        playHurtSound(); // low buzz sound
        return;
    }

    player.isFiring = true;
    player.fireFrame = 0;
    player.energy -= 15;
    player.screenShake = 12;
    playLaserSound();

    // Raycast down middle column (320) to detect hits on enemies
    const centerZ = zBuffer[320]; // Distance to the wall in front
    
    let closestEnemy = null;
    let closestEnemyDist = Infinity;
    
    drones.forEach(enemy => {
        if (enemy.isDead) return;
        
        // Calculate vector from player to enemy
        const dx = enemy.x - player.x;
        const dy = enemy.y - player.y;
        
        // Target distance
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        // Compute angle relative to player view
        let enemyAngle = Math.atan2(dy, dx) - player.angle;
        while (enemyAngle < -Math.PI) enemyAngle += Math.PI * 2;
        while (enemyAngle > Math.PI) enemyAngle -= Math.PI * 2;
        
        // Check if enemy is in front of the camera and within FOV width sweep
        if (Math.abs(enemyAngle) < 0.12 && dist < centerZ) {
            if (dist < closestEnemyDist) {
                closestEnemyDist = dist;
                closestEnemy = enemy;
            }
        }
    });

    if (closestEnemy) {
        // Hit!
        closestEnemy.health -= 25;
        player.score += 150;
        scoreVal.innerText = String(player.score).padStart(4, '0');
        spawnHitParticles(closestEnemy.x, closestEnemy.y);
        addLog(`SHOT INFLICTED ON SECURITY DRONE [HP: ${closestEnemy.health}/50].`);
        
        if (closestEnemy.health <= 0) {
            closestEnemy.isDead = true;
            player.kills++;
            player.score += 500;
            scoreVal.innerText = String(player.score).padStart(4, '0');
            killsVal.innerText = `${player.kills} / 4`;
            playExplosionSound();
            spawnExplosionParticles(closestEnemy.x, closestEnemy.y);
            addLog("SECURITY DRONE ELIMINATED. SCORE UP.");
            
            if (player.kills >= 4) {
                addLog("ALL THREATS CLEAR. ESCAPE PORTAL UNLOCKED (PORTAL AT SEC-09).");
                playChime();
            }
        }
    }
}

// Particle visual animations
function spawnHitParticles(x, y) {
    for (let i = 0; i < 8; i++) {
        particles.push({
            x: x + (Math.random() - 0.5) * 0.2,
            y: y + (Math.random() - 0.5) * 0.2,
            vx: (Math.random() - 0.5) * 0.05,
            vy: (Math.random() - 0.5) * 0.05,
            color: '#ff007f',
            life: 15
        });
    }
}

function spawnExplosionParticles(x, y) {
    for (let i = 0; i < 24; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 0.15,
            vy: (Math.random() - 0.5) * 0.15,
            color: Math.random() > 0.5 ? '#ffaa00' : '#ff007f',
            life: 30
        });
    }
}

// Game update loop calculations
function updatePhysics() {
    // 1. Rotation control
    let rotDir = 0;
    if (keys.q || keys.arrowleft) rotDir = -1;
    if (keys.e || keys.arrowright) rotDir = 1;
    
    const rotSpeed = 0.04;
    player.angle += rotDir * rotSpeed;
    player.angle = (player.angle + Math.PI * 2) % (Math.PI * 2);

    // 2. Movement control
    let moveDirX = 0;
    let moveDirY = 0;
    
    if (keys.w || keys.arrowup) {
        moveDirX += Math.cos(player.angle);
        moveDirY += Math.sin(player.angle);
    }
    if (keys.s || keys.arrowdown) {
        moveDirX -= Math.cos(player.angle);
        moveDirY -= Math.sin(player.angle);
    }
    if (keys.a) { // strafe left
        moveDirX += Math.cos(player.angle - Math.PI / 2);
        moveDirY += Math.sin(player.angle - Math.PI / 2);
    }
    if (keys.d) { // strafe right
        moveDirX += Math.cos(player.angle + Math.PI / 2);
        moveDirY += Math.sin(player.angle + Math.PI / 2);
    }

    const moveSpeed = 0.06;
    let targetX = player.x + moveDirX * moveSpeed;
    let targetY = player.y + moveDirY * moveSpeed;

    // Grid Collision Check (Allow slide along walls)
    if (MAP[Math.floor(player.y)][Math.floor(targetX)] === 0 || (MAP[Math.floor(player.y)][Math.floor(targetX)] === 4 && player.kills >= 4)) {
        player.x = targetX;
    }
    if (MAP[Math.floor(targetY)][Math.floor(player.x)] === 0 || (MAP[Math.floor(targetY)][Math.floor(player.x)] === 4 && player.kills >= 4)) {
        player.y = targetY;
    }

    // Check if player reached the exit portal
    if (Math.floor(player.x) === 6 && Math.floor(player.y) === 9 && player.kills >= 4) {
        player.score += 5000;
        scoreVal.innerText = String(player.score).padStart(4, '0');
        addLog("SYSTEM DECK INFILTRATION COMPLETE. YOU WIN!");
        alert("SIMULATION DECK CLEARED!\nFinal score: " + player.score);
        // Reset game
        player.x = 1.5;
        player.y = 1.5;
        player.angle = 0.0;
        player.health = 100;
        player.shield = 100;
        player.score = 0;
        player.kills = 0;
        drones.forEach(e => {
            e.isDead = false;
            e.health = 50;
        });
        killsVal.innerText = "0 / 4";
        scoreVal.innerText = "0000";
    }

    // 3. Regen Weapon Coves Energy
    if (player.energy < 100) {
        player.energy = Math.min(100, player.energy + 0.6);
    }

    // 4. Update Blaster Animation Frames
    if (player.isFiring) {
        player.fireFrame++;
        if (player.fireFrame > 15) {
            player.isFiring = false;
            player.fireFrame = 0;
        }
    }

    // 5. Update Screen Shake
    if (player.screenShake > 0) {
        player.screenShake *= 0.85;
        if (player.screenShake < 0.2) player.screenShake = 0;
    }

    // 6. Update Particles
    particles.forEach((p, idx) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        if (p.life <= 0) particles.splice(idx, 1);
    });

    // 7. Enemy AI (Drone floating hover motion & shooting at player)
    drones.forEach(drone => {
        if (drone.isDead) return;
        
        drone.animOffset += 0.05;
        
        // Calculate distance to player
        const dx = player.x - drone.x;
        const dy = player.y - drone.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        // Simple AI: Move towards player slowly if close
        if (dist > 1.8 && dist < 6.0) {
            drone.x += (dx / dist) * 0.015;
            drone.y += (dy / dist) * 0.015;
        }

        // Fire at player occasionally
        if (dist < 5.0 && Math.random() < 0.008) {
            // Hit shield first, then health
            if (player.shield > 0) {
                player.shield = Math.max(0, player.shield - 12);
                player.screenShake = 6;
                addLog("SHIELD DEFLECTOR HIT! REDUCING POWER.");
                playHurtSound();
            } else if (player.health > 0) {
                player.health = Math.max(0, player.health - 15);
                player.screenShake = 15;
                addLog("INTEGRITY COMPROMISED! SYSTEMS DAMAGED.");
                playHurtSound();
                
                if (player.health <= 0) {
                    addLog("CRITICAL FAILURE: COGNITIVE MODULE COLLAPSED.");
                    alert("SIMULATION DECK FAILED! CORE SHUTDOWN.");
                    // Reset
                    player.x = 1.5;
                    player.y = 1.5;
                    player.angle = 0.0;
                    player.health = 100;
                    player.shield = 100;
                    player.score = 0;
                    player.kills = 0;
                    drones.forEach(e => {
                        e.isDead = false;
                        e.health = 50;
                    });
                    killsVal.innerText = "0 / 4";
                    scoreVal.innerText = "0000";
                }
            }
        }
    });

    // Update progress bars HUD values
    hpBar.style.width = `${player.health}%`;
    hpText.innerText = `${player.health}%`;
    shieldBar.style.width = `${player.shield}%`;
    shieldText.innerText = `${player.shield}%`;
    ammoBar.style.width = `${Math.round(player.energy)}%`;
    ammoText.innerText = `${Math.round(player.energy)}%`;
}

// Core DDA 3D Raycasting Engine
function castRays() {
    const columns = 640;
    const maxDrawDistance = 16.0;

    for (let col = 0; col < columns; col++) {
        // Calculate angle of ray across Field of View
        const rayAngle = player.angle - (player.fov / 2) + (col / columns) * player.fov;
        
        let distance = 0;
        let hitWall = false;
        let wallType = 0;
        let shadeSide = false; // vertical vs horizontal wall shading

        const cos = Math.cos(rayAngle);
        const sin = Math.sin(rayAngle);

        // Standard DDA (Digital Differential Analysis) algorithm
        // Grid delta steps
        const deltaX = Math.abs(1 / cos);
        const deltaY = Math.abs(1 / sin);
        
        let stepX, stepY;
        let sideDistX, sideDistY;
        
        let mapX = Math.floor(player.x);
        let mapY = Math.floor(player.y);

        if (cos < 0) {
            stepX = -1;
            sideDistX = (player.x - mapX) * deltaX;
        } else {
            stepX = 1;
            sideDistX = (mapX + 1 - player.x) * deltaX;
        }

        if (sin < 0) {
            stepY = -1;
            sideDistY = (player.y - mapY) * deltaY;
        } else {
            stepY = 1;
            sideDistY = (mapY + 1 - player.y) * deltaY;
        }

        // Loop grid intersection traces
        while (!hitWall && distance < maxDrawDistance) {
            if (sideDistX < sideDistY) {
                sideDistX += deltaX;
                mapX += stepX;
                shadeSide = false;
            } else {
                sideDistY += deltaY;
                mapY += stepY;
                shadeSide = true;
            }

            // Check boundaries
            if (mapX >= 0 && mapX < MAP_WIDTH && mapY >= 0 && mapY < MAP_HEIGHT) {
                if (MAP[mapY][mapX] > 0) {
                    hitWall = true;
                    wallType = MAP[mapY][mapX];
                }
            }
        }

        // Calculate wall distance
        if (shadeSide) {
            distance = (mapY - player.y + (1 - stepY) / 2) / sin;
        } else {
            distance = (mapX - player.x + (1 - stepX) / 2) / cos;
        }

        // Fish-eye correction
        const correctedDistance = distance * Math.cos(rayAngle - player.angle);
        zBuffer[col] = correctedDistance; // Save z-buffer depth

        // Height projection
        const sliceHeight = Math.min(gameCanvas.height, gameCanvas.height / correctedDistance);

        // Render Ceiling (Sky color)
        ctx.fillStyle = '#060a10';
        ctx.fillRect(col, 0, 1, (gameCanvas.height - sliceHeight) / 2);

        // Render Floor
        ctx.fillStyle = '#020306';
        ctx.fillRect(col, (gameCanvas.height + sliceHeight) / 2, 1, gameCanvas.height - (gameCanvas.height + sliceHeight) / 2);

        // Depth fog modifier
        const fog = Math.max(0.08, 1 - correctedDistance / maxDrawDistance);

        // Define Base Color
        let r = 0, g = 0, b = 0;
        if (wallType === 1) { // Blue neon
            r = 0; g = 243; b = 255;
        } else if (wallType === 2) { // Pink neon
            r = 255; g = 0; b = 127;
        } else if (wallType === 3) { // Gold neon
            r = 255; g = 170; b = 0;
        } else if (wallType === 4) { // Portal (glowing green/cyan)
            const pulse = 0.8 + 0.2 * Math.sin(Date.now() * 0.008);
            r = 57 * pulse; g = 255 * pulse; b = 20 * pulse;
        }

        // Shade vertical wall hits darker to give 3D corner shading
        if (shadeSide) {
            r *= 0.65; g *= 0.65; b *= 0.65;
        }

        // Draw Wall Slice
        ctx.fillStyle = `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${fog})`;
        ctx.fillRect(col, (gameCanvas.height - sliceHeight) / 2, 1, sliceHeight);
    }
}

// Floor Grid lines overlay
function drawFloorGrid() {
    // Tron perspective horizontal lines
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.04)';
    ctx.lineWidth = 1;
    
    // Draw horizontal guidelines on the floor to look like depth grids
    const horizon = gameCanvas.height / 2;
    for (let y = horizon; y < gameCanvas.height; y += 8) {
        const factor = (y - horizon) / horizon; // 0 to 1
        ctx.strokeStyle = `rgba(0, 243, 255, ${factor * 0.15})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(gameCanvas.width, y);
        ctx.stroke();
    }
}

// 3D Sorting Sprite occlusion rendering for security drones
function drawSprites() {
    // Sort sprites based on distance
    const sortedDrones = drones
        .map(drone => {
            const dx = drone.x - player.x;
            const dy = drone.y - player.y;
            return {
                ...drone,
                dist: Math.sqrt(dx*dx + dy*dy),
                dx, dy
            };
        })
        .sort((a, b) => b.dist - a.dist);

    sortedDrones.forEach(drone => {
        if (drone.isDead) return;
        if (drone.dist < 0.2) return; // too close

        // Calculate angle of sprite relative to player
        let spriteAngle = Math.atan2(drone.dy, drone.dx) - player.angle;
        while (spriteAngle < -Math.PI) spriteAngle += Math.PI * 2;
        while (spriteAngle > Math.PI) spriteAngle -= Math.PI * 2;

        // If outside FOV, skip
        if (Math.abs(spriteAngle) > player.fov * 0.8) return;

        // Projection math
        const spriteSize = Math.min(gameCanvas.height, gameCanvas.height / drone.dist);
        
        // Horizontal screen center of sprite
        const screenX = (gameCanvas.width / 2) + Math.tan(spriteAngle) * (gameCanvas.width / 2);
        const screenY = gameCanvas.height / 2;

        // Loop over vertical slices of the sprite width
        const widthHalf = spriteSize / 2;
        const startX = Math.round(screenX - widthHalf);
        const endX = Math.round(screenX + widthHalf);

        for (let x = startX; x < endX; x++) {
            if (x >= 0 && x < gameCanvas.width) {
                // Depth buffer check (occlusion)
                if (drone.dist < zBuffer[x]) {
                    // Draw vector vertical slice representing the drone
                    const relativeCol = (x - startX) / spriteSize; // 0.0 to 1.0

                    // Drone layout width: draw sphere circle and hover ring
                    ctx.save();
                    ctx.globalAlpha = Math.max(0.1, 1 - drone.dist / 14);

                    // Compute vertical bounds
                    const sliceTop = screenY - spriteSize / 2;
                    const hoverOffset = Math.sin(drone.animOffset) * (spriteSize * 0.1);
                    const drawTop = sliceTop + hoverOffset;

                    // Draw a glowing sphere
                    const radius = spriteSize * 0.18;
                    const sphereY = drawTop + spriteSize / 2;
                    
                    // Draw slice of sphere using canvas arc clip or manual drawing
                    // A simple vector rendering of a glowing core:
                    ctx.fillStyle = '#ff007f';
                    ctx.strokeStyle = '#00f3ff';
                    ctx.lineWidth = spriteSize * 0.02;

                    // Inner core orb
                    const grad = ctx.createRadialGradient(screenX, sphereY, 0, screenX, sphereY, radius);
                    grad.addColorStop(0, '#fff');
                    grad.addColorStop(0.3, '#ff007f');
                    grad.addColorStop(1, 'transparent');
                    ctx.fillStyle = grad;
                    
                    ctx.beginPath();
                    ctx.arc(screenX, sphereY, radius, 0, 2 * Math.PI);
                    ctx.fill();

                    // Outer orbit rings
                    ctx.strokeStyle = '#00f3ff';
                    ctx.beginPath();
                    ctx.ellipse(screenX, sphereY, radius * 1.5, radius * 0.3, Math.sin(drone.animOffset) * 0.2, 0, 2*Math.PI);
                    ctx.stroke();

                    ctx.restore();
                    break; // Skip inner loops since we render vector shape simply per drone center
                }
            }
        }
    });
}

// 2D Gun Blaster overlays with recoil animation
function drawBlaster() {
    const w = gameCanvas.width;
    const h = gameCanvas.height;

    ctx.save();
    
    // Draw classic retro vector gun
    let recoilY = 0;
    let recoilX = 0;
    
    if (player.isFiring) {
        // Frame 0-5: recoil back. Frame 6-15: slide forward
        if (player.fireFrame < 5) {
            recoilY = player.fireFrame * 8;
            recoilX = (Math.random() - 0.5) * 4;
        } else {
            recoilY = 40 - (player.fireFrame - 5) * 4;
        }
    }

    const gunX = w / 2 + recoilX;
    const gunY = h - 140 + recoilY;

    // Draw the HUD Weapon overlay (Neon futuristic laser blaster)
    // Draw metallic gun handle base
    ctx.fillStyle = '#0c1020';
    ctx.strokeStyle = '#00f3ff';
    ctx.lineWidth = 4;
    
    ctx.beginPath();
    ctx.moveTo(gunX - 50, h);
    ctx.lineTo(gunX - 30, gunY + 60);
    ctx.lineTo(gunX + 30, gunY + 60);
    ctx.lineTo(gunX + 50, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draw reactor cylinder core
    const coreGrad = ctx.createLinearGradient(gunX - 20, 0, gunX + 20, 0);
    coreGrad.addColorStop(0, '#ff007f');
    if (player.isFiring) {
        coreGrad.addColorStop(0.5, '#fff');
    } else {
        coreGrad.addColorStop(0.5, '#5100ff');
    }
    coreGrad.addColorStop(1, '#ff007f');
    
    ctx.fillStyle = coreGrad;
    ctx.fillRect(gunX - 20, gunY + 10, 40, 50);
    ctx.strokeRect(gunX - 20, gunY + 10, 40, 50);

    // Draw barrel nozzle
    ctx.fillStyle = '#0c1020';
    ctx.fillRect(gunX - 10, gunY - 20, 20, 30);
    ctx.strokeRect(gunX - 10, gunY - 20, 20, 30);

    // Draw flash muzzle flare when firing
    if (player.isFiring && player.fireFrame < 4) {
        ctx.fillStyle = '#fff';
        ctx.shadowColor = '#00f3ff';
        ctx.shadowBlur = 30;
        
        ctx.beginPath();
        ctx.arc(gunX, gunY - 25, 30, 0, 2 * Math.PI);
        ctx.fill();
        
        // draw laser beams emanating from nozzle
        ctx.strokeStyle = '#00f3ff';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(gunX, gunY - 25);
        ctx.lineTo(gunX - 40, gunY - 120);
        ctx.moveTo(gunX, gunY - 25);
        ctx.lineTo(gunX + 40, gunY - 120);
        ctx.stroke();
    }

    ctx.restore();
}

// Floating reticle
function drawCrosshair() {
    const w = gameCanvas.width;
    const h = gameCanvas.height;

    ctx.save();
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.6)';
    ctx.lineWidth = 2;
    
    // Draw outer frame square bracket ticks
    ctx.beginPath();
    // Top-left
    ctx.moveTo(w / 2 - 15, h / 2 - 8);
    ctx.lineTo(w / 2 - 15, h / 2 - 15);
    ctx.lineTo(w / 2 - 8, h / 2 - 15);
    // Top-right
    ctx.moveTo(w / 2 + 15, h / 2 - 8);
    ctx.lineTo(w / 2 + 15, h / 2 - 15);
    ctx.lineTo(w / 2 + 8, h / 2 - 15);
    // Bottom-left
    ctx.moveTo(w / 2 - 15, h / 2 + 8);
    ctx.lineTo(w / 2 - 15, h / 2 + 15);
    ctx.lineTo(w / 2 - 8, h / 2 + 15);
    // Bottom-right
    ctx.moveTo(w / 2 + 15, h / 2 + 8);
    ctx.lineTo(w / 2 + 15, h / 2 + 15);
    ctx.lineTo(w / 2 + 8, h / 2 + 15);
    ctx.stroke();

    // Center dot
    ctx.fillStyle = '#00f3ff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 2.5, 0, 2 * Math.PI);
    ctx.fill();

    ctx.restore();
}

// 2D Tactical radar map renderer
function drawMinimap() {
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    
    minimapCtx.clearRect(0, 0, w, h);
    
    const cellW = w / MAP_WIDTH;
    const cellH = h / MAP_HEIGHT;

    // Draw Grid Walls
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            if (MAP[y][x] > 0) {
                let cellColor = '#0b132b'; // standard wall
                if (MAP[y][x] === 2) cellColor = 'rgba(255, 0, 127, 0.4)';
                if (MAP[y][x] === 3) cellColor = 'rgba(255, 170, 0, 0.4)';
                if (MAP[y][x] === 4) cellColor = 'rgba(57, 255, 20, 0.5)'; // exit portal

                minimapCtx.fillStyle = cellColor;
                minimapCtx.fillRect(x * cellW, y * cellH, cellW - 1, cellH - 1);
            }
        }
    }

    // Draw active target drones
    drones.forEach(drone => {
        if (drone.isDead) return;
        minimapCtx.fillStyle = '#ff007f';
        minimapCtx.beginPath();
        minimapCtx.arc(drone.x * cellW, drone.y * cellH, 3.5, 0, 2*Math.PI);
        minimapCtx.fill();
    });

    // Draw particles
    particles.forEach(p => {
        minimapCtx.fillStyle = p.color;
        minimapCtx.fillRect(p.x * cellW - 1, p.y * cellH - 1, 2, 2);
    });

    // Draw Player dot & direction camera sweep
    const playerX = player.x * cellW;
    const playerY = player.y * cellH;

    minimapCtx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
    minimapCtx.lineWidth = 1;
    
    // Draw Camera sweep cone lines
    minimapCtx.beginPath();
    minimapCtx.moveTo(playerX, playerY);
    minimapCtx.lineTo(
        playerX + Math.cos(player.angle - player.fov/2) * 35, 
        playerY + Math.sin(player.angle - player.fov/2) * 35
    );
    minimapCtx.moveTo(playerX, playerY);
    minimapCtx.lineTo(
        playerX + Math.cos(player.angle + player.fov/2) * 35, 
        playerY + Math.sin(player.angle + player.fov/2) * 35
    );
    minimapCtx.stroke();

    // Player central dot
    minimapCtx.fillStyle = '#00f3ff';
    minimapCtx.beginPath();
    minimapCtx.arc(playerX, playerY, 4, 0, 2 * Math.PI);
    minimapCtx.fill();
}

// Game loop frame trigger
function gameLoop() {
    // 1. Calculations
    updatePhysics();

    // 2. Clear Screen
    ctx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);

    // 3. Shake Screen context offset
    ctx.save();
    if (player.screenShake > 0) {
        const shakeX = (Math.random() - 0.5) * player.screenShake;
        const shakeY = (Math.random() - 0.5) * player.screenShake;
        ctx.translate(shakeX, shakeY);
    }

    // 4. Raycast 3D walls
    castRays();

    // 5. Draw perspective grids
    drawFloorGrid();

    // 6. Draw 3D Sprites
    drawSprites();

    // 7. Draw weapon overlay
    drawBlaster();

    // 8. Restore shake offset
    ctx.restore();

    // 9. Draw crosshair overlay (unshaken)
    drawCrosshair();

    // 10. Draw radar/minimap
    drawMinimap();

    // Repeat frame
    requestAnimationFrame(gameLoop);
}

// Startup events binding
startBtn.addEventListener('click', () => {
    initGame();
});

// Run loop on load
requestAnimationFrame(gameLoop);
