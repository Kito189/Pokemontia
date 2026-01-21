
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  CANVAS_WIDTH, CANVAS_HEIGHT, GRAVITY, FRICTION, PLAYER_SPEED, 
  JUMP_FORCE, PROJECTILE_SPEED, PLAYER_SIZE, PROJECTILE_SIZE, 
  KEY_CODES, BALL_ROLL_SPEED, TILE_SIZE, POKEBALL_SPRITE_URL,
  ENEMY_SPEED, ITEM_SIZE, ITEM_SPRITE_URL, ENEMY_SHOOT_TIMER_MAX, ENEMY_SHOOT_TIMER_MIN, TRAINER_SPRITE_URL, GET_LEVEL_LAYOUT
} from '../constants';
import { 
  Player, Enemy, Projectile, Platform, GameUIState, EnemyState, Item 
} from '../types';
import { fetchRandomPokemon } from '../services/pokeService';

// -- Helper: AABB Collision --
const checkAABB = (r1: any, r2: any) => {
  return (
    r1.x < r2.x + r2.w &&
    r1.x + r1.w > r2.x &&
    r1.y < r2.y + r2.h &&
    r1.y + r1.h > r2.y
  );
};

export const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameId = useRef<number>(0);
  const lastShotTime = useRef<number>(0);
  const levelTransitionRef = useRef<boolean>(false);
  const globalTimerRef = useRef<number>(0); // For animation sync

  // -- Game State (Refs for Performance) --
  const playerRef = useRef<Player>({
    x: 50, y: CANVAS_HEIGHT - 100, w: PLAYER_SIZE.w, h: PLAYER_SIZE.h,
    vx: 0, vy: 0, direction: 1, isGrounded: false, color: '#3b82f6',
    isInvulnerable: false, invulnerableTimer: 0, animationFrame: 0,
    spriteUrl: TRAINER_SPRITE_URL, name: 'PIKACHU'
  });

  const enemiesRef = useRef<Enemy[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const itemsRef = useRef<Item[]>([]);
  
  // Initialize with Layout for Level 1
  const platformsRef = useRef<Platform[]>(GET_LEVEL_LAYOUT(1));

  const keysPressed = useRef<{ [key: string]: boolean }>({});
  
  // Asset Cache
  const assetsRef = useRef<{ [key: string]: HTMLImageElement }>({});

  // -- Skin State --
  const [unlockedSkins, setUnlockedSkins] = useState<{name: string, url: string}[]>([
    { name: 'PIKACHU', url: TRAINER_SPRITE_URL }
  ]);
  const [currentSkinIdx, setCurrentSkinIdx] = useState(0);

  // -- UI State (React State) --
  const [uiState, setUiState] = useState<GameUIState>({
    score: 0,
    lives: 3,
    level: 1,
    isGameOver: false,
    isLoading: true,
    gameWon: false,
    showLevelTitle: false,
    notification: null
  });

  // -- Helpers for Skins --
  const unlockSkin = (name: string, url: string) => {
    setUnlockedSkins(prev => {
      if (prev.some(s => s.name === name)) return prev;
      setUiState(u => ({...u, notification: `UNLOCKED SKIN: ${name}!`}));
      setTimeout(() => setUiState(u => ({...u, notification: null})), 3000);
      return [...prev, { name, url }];
    });
  };

  const cycleSkin = () => {
    const nextIdx = (currentSkinIdx + 1) % unlockedSkins.length;
    setCurrentSkinIdx(nextIdx);
    const skin = unlockedSkins[nextIdx];
    
    playerRef.current.spriteUrl = skin.url;
    playerRef.current.name = skin.name;
    
    // Update Asset
    const img = new Image();
    img.src = skin.url;
    assetsRef.current['player'] = img;

    setUiState(u => ({...u, notification: `AVATAR: ${skin.name}`}));
    setTimeout(() => setUiState(u => ({...u, notification: null})), 2000);
  };

  // -- Initialization --
  const initLevel = async (level: number) => {
    levelTransitionRef.current = false;
    
    // UPDATE PLATFORMS BASED ON LEVEL
    platformsRef.current = GET_LEVEL_LAYOUT(level);

    setUiState(prev => ({ 
      ...prev, 
      level: level,
      isLoading: true, 
      showLevelTitle: true,
      gameWon: false
    }));
    
    // Hide level title after 2s
    setTimeout(() => {
      setUiState(prev => ({ ...prev, showLevelTitle: false }));
    }, 2000);
    
    // Load static assets
    if (!assetsRef.current['pokeball']) {
      const pb = new Image();
      pb.src = POKEBALL_SPRITE_URL;
      assetsRef.current['pokeball'] = pb;
    }
    if (!assetsRef.current['item']) {
      const it = new Image();
      it.src = ITEM_SPRITE_URL;
      assetsRef.current['item'] = it;
    }
    // Load current player skin
    if (!assetsRef.current['player']) {
       const pl = new Image();
       pl.src = playerRef.current.spriteUrl;
       assetsRef.current['player'] = pl;
    }
    
    // Determine Level Logic
    const isBossLevel = level % 3 === 0;
    const enemyCount = isBossLevel ? 1 : level; 
    
    const newEnemies = await fetchRandomPokemon(enemyCount, isBossLevel);
    enemiesRef.current = newEnemies;
    itemsRef.current = []; // Clear previous items
    
    // Reset positions
    playerRef.current.x = 50;
    playerRef.current.y = CANVAS_HEIGHT - 100;
    playerRef.current.vx = 0;
    playerRef.current.vy = 0;
    playerRef.current.isInvulnerable = false;
    projectilesRef.current = [];

    setUiState(prev => ({ ...prev, isLoading: false }));
  };

  // EFFECT 1: Init Game ONCE
  useEffect(() => {
    initLevel(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); 

  // EFFECT 2: Input Handling (Re-binds when skins/state needed for cycleSkin changes)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { 
      if (e.code === KEY_CODES.CHANGE_SKIN) {
        cycleSkin();
      }
      keysPressed.current[e.code] = true; 
    };
    const handleKeyUp = (e: KeyboardEvent) => { keysPressed.current[e.code] = false; };
    
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [unlockedSkins, currentSkinIdx]);

  const spawnItem = (x: number, y: number, isLastEnemy: boolean) => {
    // If it's the last enemy, this item is the "Key" to the next level
    itemsRef.current.push({
      x, y, 
      w: ITEM_SIZE.w, h: ITEM_SIZE.h,
      vx: 0, vy: -5, // Pop up
      color: '#ffd700',
      direction: 1,
      isGrounded: false,
      active: true,
      value: 1000,
      isLevelClearTrigger: isLastEnemy,
      lifeTime: isLastEnemy ? 999999 : 600 // Regular items disappear after 10s
    });
  };

  const takeDamage = () => {
    if (playerRef.current.isInvulnerable) return;
    
    playerRef.current.isInvulnerable = true;
    playerRef.current.invulnerableTimer = 120;
    playerRef.current.vy = JUMP_FORCE * 0.5;
    
    setUiState(prev => {
      const newLives = prev.lives - 1;
      return { ...prev, lives: newLives, isGameOver: newLives <= 0 };
    });
  };

  // -- The Physics Engine (Update Loop) --
  const update = useCallback(() => {
    if (uiState.isGameOver || uiState.isLoading || uiState.gameWon) return;

    globalTimerRef.current++;
    const player = playerRef.current;
    
    // --- 1. PLAYER LOGIC ---
    if (keysPressed.current[KEY_CODES.LEFT]) {
      player.vx = -PLAYER_SPEED;
      player.direction = -1;
    } else if (keysPressed.current[KEY_CODES.RIGHT]) {
      player.vx = PLAYER_SPEED;
      player.direction = 1;
    } else {
      player.vx *= FRICTION;
      if (Math.abs(player.vx) < 0.1) player.vx = 0;
    }

    if (keysPressed.current[KEY_CODES.SHOOT]) {
      const now = Date.now();
      if (now - lastShotTime.current > 300) {
         projectilesRef.current.push({
           x: player.x + (player.direction === 1 ? player.w : 0),
           y: player.y + player.h / 2,
           w: PROJECTILE_SIZE.w,
           h: PROJECTILE_SIZE.h,
           vx: player.direction * PROJECTILE_SPEED,
           vy: 0,
           color: '#fbbf24',
           active: true,
           direction: player.direction,
           isGrounded: false,
           owner: 'player'
         });
         lastShotTime.current = now;
      }
    }

    player.vy += GRAVITY;
    player.x += player.vx;
    platformsRef.current.forEach(plat => {
      if (plat.type === 'SOLID' && checkAABB(player, plat)) {
         if (player.vx > 0) player.x = plat.x - player.w;
         else if (player.vx < 0) player.x = plat.x + plat.w;
         player.vx = 0;
      }
    });

    player.y += player.vy;
    player.isGrounded = false;
    platformsRef.current.forEach(plat => {
       if (checkAABB(player, plat)) {
          if (plat.type === 'SOLID') {
             if (player.vy > 0) {
                player.y = plat.y - player.h;
                player.isGrounded = true;
                player.vy = 0;
             } else if (player.vy < 0) {
                player.y = plat.y + plat.h;
                player.vy = 0;
             }
          } else if (plat.type === 'ONE_WAY') {
             const prevPlayerBottom = (player.y - player.vy) + player.h;
             if (player.vy >= 0 && prevPlayerBottom <= plat.y + 10) {
                player.y = plat.y - player.h;
                player.isGrounded = true;
                player.vy = 0;
             }
          }
       }
    });

    if ((keysPressed.current[KEY_CODES.UP] || keysPressed.current[KEY_CODES.JUMP]) && player.isGrounded) {
       player.vy = JUMP_FORCE;
       player.isGrounded = false;
    }

    if (player.isInvulnerable) {
      player.invulnerableTimer--;
      if (player.invulnerableTimer <= 0) player.isInvulnerable = false;
    }

    // --- 2. PROJECTILES ---
    projectilesRef.current.forEach(proj => {
      proj.x += proj.vx;
      if (proj.x < 0 || proj.x > CANVAS_WIDTH) proj.active = false;
    });
    projectilesRef.current = projectilesRef.current.filter(p => p.active);

    // --- 3. ENEMIES LOGIC ---
    let enemiesActive = false;
    const enemiesToRemove: number[] = [];

    enemiesRef.current.forEach((enemy, index) => {
      if (enemy.state !== EnemyState.ROLLING && enemy.state !== EnemyState.FULL_BALL) {
        enemiesActive = true;
      }

      enemy.vy += GRAVITY;

      // --- IMPROVED AI LOGIC ---
      if (enemy.state === EnemyState.NORMAL) {
          enemy.jumpTimer--;
          
          // AI: Decision making for jumping/dropping
          if (enemy.isGrounded && enemy.jumpTimer <= 0) {
              // 1. If we are low on the screen, try to climb back up (High Jump)
              const isLow = enemy.y > CANVAS_HEIGHT - 200;
              if (isLow && Math.random() < 0.05) {
                 enemy.vy = JUMP_FORCE * 1.3; // Super jump to clear floors
                 enemy.isGrounded = false;
                 enemy.jumpTimer = 60; // Wait 1 sec before deciding again
              } 
              // 2. Random small hop to evade or change level (Standard Jump)
              else if (Math.random() < 0.02) {
                 enemy.vy = JUMP_FORCE;
                 enemy.isGrounded = false;
                 enemy.jumpTimer = 45;
              }
              // 3. Randomly change direction
              else if (Math.random() < 0.01) {
                  enemy.vx = -enemy.vx;
              }
          }

          // Move the enemy
          enemy.x += enemy.vx;
      } else if (enemy.state === EnemyState.ROLLING) {
          enemy.x += enemy.vx;
      }

      // Enemy Physics: X Axis
      let hitWall = false;
      platformsRef.current.forEach(plat => {
         if (plat.type === 'SOLID' && checkAABB(enemy, plat)) {
             hitWall = true;
             if (enemy.vx > 0) enemy.x = plat.x - enemy.w;
             else if (enemy.vx < 0) enemy.x = plat.x + plat.w;
             enemy.vx = -enemy.vx; // Bounce
         }
      });

      // BOUNCE LOGIC for Rolling Ball
      if (enemy.state === EnemyState.ROLLING && hitWall) {
          enemy.bounceCount++;
          // Destroy after 4 bounces
          if (enemy.bounceCount >= 4) {
             enemiesToRemove.push(index);
             const isLast = enemiesRef.current.length - enemiesToRemove.length === 0;
             spawnItem(enemy.x, enemy.y, isLast);
             setUiState(prev => ({...prev, score: prev.score + 500}));
             return; 
          }
      }

      // Enemy Physics: Y Axis
      enemy.y += enemy.vy;
      let enemyGrounded = false;
      platformsRef.current.forEach(plat => {
         if (checkAABB(enemy, plat)) {
            if (plat.type === 'SOLID') {
               if (enemy.vy > 0) {
                  enemy.y = plat.y - enemy.h;
                  enemy.vy = 0;
                  enemyGrounded = true;
               } else if (enemy.vy < 0) {
                  enemy.y = plat.y + plat.h;
                  enemy.vy = 0;
               }
            } else if (plat.type === 'ONE_WAY') {
               const prevBottom = (enemy.y - enemy.vy) + enemy.h;
               // Only collide if falling downwards (vy >= 0)
               // This allows jumping UP through platforms naturally
               if (enemy.vy >= 0 && prevBottom <= plat.y + 10) {
                  enemy.y = plat.y - enemy.h;
                  enemy.vy = 0;
                  enemyGrounded = true;
               }
            }
         }
      });
      enemy.isGrounded = enemyGrounded;


      // AI: Shooting
      if (enemy.state === EnemyState.NORMAL) {
        enemy.shootTimer--;
        if (enemy.shootTimer <= 0) {
           // Shoot!
           const dirToPlayer = player.x < enemy.x ? -1 : 1;
           projectilesRef.current.push({
             x: enemy.x + (dirToPlayer === 1 ? enemy.w : 0),
             y: enemy.y + enemy.h / 2,
             w: PROJECTILE_SIZE.w,
             h: PROJECTILE_SIZE.h,
             vx: dirToPlayer * 4, // Slower than player shot
             vy: 0,
             color: '#ef4444', // Red shot
             active: true,
             direction: dirToPlayer as 1 | -1,
             isGrounded: false,
             owner: 'enemy'
           });
           enemy.shootTimer = Math.floor(Math.random() * (ENEMY_SHOOT_TIMER_MAX - ENEMY_SHOOT_TIMER_MIN) + ENEMY_SHOOT_TIMER_MIN);
        }
      }

      // AI: Rolling logic
      if (enemy.state === EnemyState.ROLLING) {
        if (enemy.y > CANVAS_HEIGHT) {
           enemiesToRemove.push(index);
           const isLast = enemiesRef.current.length - enemiesToRemove.length === 0;
           if (isLast) spawnItem(CANVAS_WIDTH/2, 50, true);
        }

        // Kill other enemies
        enemiesRef.current.forEach((other, oIdx) => {
           if (index !== oIdx && !enemiesToRemove.includes(oIdx) && checkAABB(enemy, other)) {
             if (other.isBoss) {
               other.freezeProgress += 20;
               other.decayTimer = 600;
               setUiState(prev => ({...prev, score: prev.score + 50}));
               // Boss Drop Unlock
               unlockSkin(other.name, other.spriteUrl);
               enemiesToRemove.push(index);
             } else {
               enemiesToRemove.push(oIdx);
               const isLast = enemiesRef.current.length - enemiesToRemove.length === 0;
               spawnItem(other.x, other.y, isLast);
               setUiState(prev => ({...prev, score: prev.score + 500}));
             }
           }
        });
      }
      else {
         if (enemy.state !== EnemyState.NORMAL) {
             enemy.vx = 0;
             enemy.decayTimer--;
             if (enemy.decayTimer <= 0) {
               enemy.freezeProgress = 0;
               enemy.state = EnemyState.NORMAL;
               enemy.vy = -5;
               enemy.vx = Math.random() > 0.5 ? ENEMY_SPEED : -ENEMY_SPEED;
               enemy.bounceCount = 0; 
             }
         }
      }

      // Collisions with Projectiles
      projectilesRef.current.forEach(proj => {
        if (proj.active && checkAABB(proj, enemy)) {
           // Player hitting Enemy
           if (proj.owner === 'player' && enemy.state !== EnemyState.ROLLING) {
             proj.active = false;
             const damage = enemy.isBoss ? 10 : 34; 
             enemy.freezeProgress += damage;
             enemy.decayTimer = 600;
             if (enemy.freezeProgress >= 100) enemy.state = EnemyState.FULL_BALL;
             else if (enemy.freezeProgress >= 66) enemy.state = EnemyState.PARTIAL_2;
             else if (enemy.freezeProgress >= 33) enemy.state = EnemyState.PARTIAL_1;
           }
        }
      });

      // Player Collision
      if (checkAABB(player, enemy)) {
        if (enemy.state === EnemyState.FULL_BALL) {
          if (keysPressed.current[KEY_CODES.SHOOT] || Math.abs(player.vx) > 0.1) {
            enemy.state = EnemyState.ROLLING;
            const pCenter = player.x + player.w/2;
            const eCenter = enemy.x + enemy.w/2;
            const dir = pCenter < eCenter ? 1 : -1;
            enemy.vx = dir * BALL_ROLL_SPEED;
            enemy.y -= 5;
            setUiState(prev => ({...prev, score: prev.score + 100}));
          }
        } else if (enemy.state !== EnemyState.ROLLING && enemy.state === EnemyState.NORMAL) {
           takeDamage();
           player.vx = (player.x < enemy.x ? -1 : 1) * 5;
        }
      }
    });

    // Remove dead enemies
    enemiesToRemove.sort((a, b) => b - a);
    enemiesToRemove.forEach(idx => {
      if (idx >= 0 && idx < enemiesRef.current.length) {
         // Check for Boss death here too in case killed by projectile or fall
         const en = enemiesRef.current[idx];
         if (en.isBoss) {
            unlockSkin(en.name, en.spriteUrl);
         }
         enemiesRef.current.splice(idx, 1);
      }
    });

    // Check Player vs Enemy Projectiles
    projectilesRef.current.forEach(proj => {
       if (proj.active && proj.owner === 'enemy') {
          if (checkAABB(proj, player)) {
             proj.active = false;
             takeDamage();
          }
       }
    });

    // --- 4. ITEM LOGIC ---
    itemsRef.current.forEach(item => {
      item.vy += GRAVITY;
      item.y += item.vy;
      
      platformsRef.current.forEach(plat => {
         if (checkAABB(item, plat)) {
            if (plat.type === 'SOLID') {
               if (item.vy > 0 && item.y < plat.y + plat.h && item.y + item.h > plat.y) {
                  item.y = plat.y - item.h;
                  item.vy = 0;
               }
            } else if (plat.type === 'ONE_WAY') {
               if (item.vy >= 0 && (item.y - item.vy) + item.h <= plat.y + 10) {
                 item.y = plat.y - item.h;
                 item.vy = 0;
               }
            }
         }
      });

      item.lifeTime--;
      if (item.lifeTime <= 0) item.active = false;

      if (item.active && checkAABB(player, item)) {
         item.active = false;
         setUiState(prev => ({...prev, score: prev.score + item.value}));
         
         if (item.isLevelClearTrigger && !levelTransitionRef.current) {
            levelTransitionRef.current = true;
            initLevel(uiState.level + 1);
         }
      }
    });
    itemsRef.current = itemsRef.current.filter(i => i.active);

    if (enemiesRef.current.length === 0 && !levelTransitionRef.current) {
       const hasTrigger = itemsRef.current.some(i => i.isLevelClearTrigger);
       if (!hasTrigger) {
          spawnItem(player.x, 0, true);
       }
    }

  }, [uiState]); // removed unlockSkin dependency to avoid stale closure issues, but implemented unlockSkin inside component scope

  // -- The Render Loop --
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear Screen
    ctx.fillStyle = '#111827'; 
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Grid
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1;
    for(let i=0; i<CANVAS_WIDTH; i+=TILE_SIZE) {
      ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i, CANVAS_HEIGHT); ctx.stroke();
    }
    for(let i=0; i<CANVAS_HEIGHT; i+=TILE_SIZE) {
      ctx.beginPath(); ctx.moveTo(0,i); ctx.lineTo(CANVAS_WIDTH, i); ctx.stroke();
    }

    // Platforms
    ctx.fillStyle = '#6b7280';
    platformsRef.current.forEach(p => {
      ctx.fillRect(p.x, p.y, p.w, p.h);
      if (p.type === 'ONE_WAY') {
        ctx.fillStyle = '#374151';
        ctx.fillRect(p.x, p.y, p.w, 4);
        ctx.fillStyle = '#6b7280';
      }
    });

    // Items
    const itemImg = assetsRef.current['item'];
    itemsRef.current.forEach(item => {
      if (itemImg && itemImg.complete) {
         ctx.drawImage(itemImg, item.x, item.y, item.w, item.h);
      } else {
         ctx.fillStyle = item.isLevelClearTrigger ? '#facc15' : '#fbbf24';
         ctx.beginPath();
         ctx.arc(item.x + item.w/2, item.y + item.h/2, item.w/2, 0, Math.PI*2);
         ctx.fill();
      }
      // Indicator for Level Clear Item
      if (item.isLevelClearTrigger) {
         ctx.strokeStyle = 'white';
         ctx.lineWidth = 2;
         ctx.strokeRect(item.x - 2, item.y - 2, item.w + 4, item.h + 4);
         ctx.fillStyle = 'white';
         ctx.font = '10px monospace';
         ctx.fillText("GOAL!", item.x - 2, item.y - 5);
      }
    });

    // Enemies
    enemiesRef.current.forEach((enemy, idx) => {
      if (enemy.state === EnemyState.NORMAL) {
        if (enemy.imageElement && enemy.imageElement.complete) {
           ctx.save();
           
           // -- WALKING ANIMATION (Wobble & Bounce) --
           let yOffset = 6; // Base offset to touch ground visually
           let rotation = 0;
           
           if (Math.abs(enemy.vx) > 0.1 && enemy.isGrounded) {
             // Bounce
             const bounceSpeed = 0.2;
             yOffset += Math.sin(globalTimerRef.current * bounceSpeed + idx) * 3;
             // Wobble
             const wobbleSpeed = 0.1;
             rotation = Math.sin(globalTimerRef.current * wobbleSpeed + idx) * 0.1;
           }

           // Transform center for rotation
           const cx = enemy.x + enemy.w / 2;
           const cy = enemy.y + enemy.h / 2;
           ctx.translate(cx, cy);
           ctx.rotate(rotation);
           ctx.translate(-cx, -cy);

           if (enemy.vx > 0) {
             // Flip logic + position adj
             ctx.translate(enemy.x + enemy.w, enemy.y + yOffset);
             ctx.scale(-1, 1);
             ctx.drawImage(enemy.imageElement, 0, 0, enemy.w, enemy.h);
           } else {
             ctx.drawImage(enemy.imageElement, enemy.x, enemy.y + yOffset, enemy.w, enemy.h);
           }
           ctx.restore();
        } else {
           ctx.fillStyle = enemy.color;
           ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
        }
        if (enemy.isBoss && enemy.freezeProgress > 0) {
           ctx.fillStyle = 'black';
           ctx.fillRect(enemy.x, enemy.y - 10, enemy.w, 5);
           ctx.fillStyle = '#3b82f6';
           ctx.fillRect(enemy.x, enemy.y - 10, enemy.w * (enemy.freezeProgress / 100), 5);
        }
      } 
      else {
        const ballImg = assetsRef.current['pokeball'];
        if (ballImg && ballImg.complete) {
           ctx.save();
           // Center ball visually lower too
           const yOffset = 6;

           if (enemy.state === EnemyState.ROLLING) {
             const cx = enemy.x + enemy.w/2;
             const cy = enemy.y + enemy.h/2 + yOffset;
             ctx.translate(cx, cy);
             ctx.rotate(Date.now() / 100);
             ctx.translate(-cx, -cy);
             ctx.globalAlpha = 1;
             ctx.drawImage(ballImg, enemy.x, enemy.y + yOffset, enemy.w, enemy.h);
           } else {
             // Static Ball (Partial)
             ctx.globalAlpha = 0.7;
             ctx.drawImage(ballImg, enemy.x, enemy.y + yOffset, enemy.w, enemy.h);
           }
           ctx.restore();
        } else {
           ctx.fillStyle = 'white';
           ctx.beginPath();
           ctx.arc(enemy.x + enemy.w/2, enemy.y + enemy.h/2, enemy.w/2, 0, Math.PI * 2);
           ctx.fill();
        }
      }
    });

    // Player
    const player = playerRef.current;
    if (!player.isInvulnerable || Math.floor(Date.now() / 100) % 2 === 0) {
      const pImg = assetsRef.current['player'];
      if (pImg && pImg.complete) {
        ctx.save();
        
        // Player Walking Animation
        let yOffset = 6;
        let rotation = 0;
        if (Math.abs(player.vx) > 0.1 && player.isGrounded) {
             yOffset += Math.abs(Math.sin(globalTimerRef.current * 0.3)) * 4; // Bouncier walk
             rotation = Math.sin(globalTimerRef.current * 0.2) * 0.1;
        }

        const cx = player.x + player.w / 2;
        const cy = player.y + player.h / 2;
        ctx.translate(cx, cy);
        ctx.rotate(rotation);
        ctx.translate(-cx, -cy);

        if (player.direction === -1) {
          ctx.translate(player.x + player.w, player.y + yOffset);
          ctx.scale(-1, 1);
          ctx.drawImage(pImg, 0, 0, player.w, player.h);
        } else {
          ctx.drawImage(pImg, player.x, player.y + yOffset, player.w, player.h);
        }
        ctx.restore();
      } else {
        // Fallback
        ctx.fillStyle = player.color;
        ctx.fillRect(player.x, player.y, player.w, player.h);
      }
    }

    // Projectiles
    projectilesRef.current.forEach(p => {
       ctx.fillStyle = p.owner === 'player' ? '#fbbf24' : '#ef4444';
       ctx.fillRect(p.x, p.y, p.w, p.h);
    });

  }, []);

  const tick = useCallback(() => {
    update();
    draw();
    animationFrameId.current = requestAnimationFrame(tick);
  }, [update, draw]);

  useEffect(() => {
    animationFrameId.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrameId.current);
  }, [tick]);

  const restart = () => {
    setUiState({
        score: 0,
        lives: 3,
        level: 1,
        isGameOver: false,
        isLoading: false,
        gameWon: false,
        showLevelTitle: false,
        notification: null
    });
    initLevel(1);
  };

  return (
    <div className="relative flex justify-center items-center h-screen w-full bg-gray-900">
      {/* HUD */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 w-[800px] flex justify-between text-white font-arcade z-10 px-4">
         <div>SCORE: {uiState.score}</div>
         <div>LIVES: {uiState.lives}</div>
         <div className="text-yellow-400">STAGE {uiState.level}</div>
      </div>
      
      {/* Extra HUD: Avatar Info */}
      <div className="absolute top-12 left-1/2 -translate-x-1/2 w-[800px] flex justify-center text-gray-400 font-arcade text-xs z-10">
         <span>AVATAR: <span className="text-white">{playerRef.current.name}</span> (Press 'C' to Swap)</span>
      </div>

      <canvas 
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="border-4 border-gray-700 rounded shadow-2xl bg-gray-800"
      />
      
      {/* Notifications */}
      {uiState.notification && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-yellow-500 text-black px-4 py-2 font-arcade border-2 border-white animate-bounce z-30">
           {uiState.notification}
        </div>
      )}
      
      {/* Overlays */}
      {uiState.isGameOver && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-white font-arcade z-20">
          <h1 className="text-4xl text-yellow-400 mb-4">GAME OVER</h1>
          <p className="mb-8">Reached Level: {uiState.level}</p>
          <button 
            onClick={restart}
            className="px-6 py-3 bg-red-600 hover:bg-red-500 rounded text-white transition animate-bounce"
          >
            INSERT COIN (Restart)
          </button>
        </div>
      )}

      {uiState.showLevelTitle && (
         <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 text-white font-arcade pointer-events-none z-20">
            <h1 className="text-6xl text-yellow-400 drop-shadow-lg animate-pulse">
               {uiState.level % 3 === 0 ? "BOSS BATTLE" : `STAGE ${uiState.level}`}
            </h1>
         </div>
      )}

      {uiState.isLoading && !uiState.showLevelTitle && (
        <div className="absolute inset-0 flex items-center justify-center bg-black text-white font-arcade z-20">
          <p className="animate-pulse">LOADING POKEMON DATA...</p>
        </div>
      )}
      
      <div className="absolute bottom-4 text-gray-500 font-mono text-xs">
        ARROWS: Move/Jump | Z: Shoot/Kick | C: Change Avatar
      </div>
    </div>
  );
};
