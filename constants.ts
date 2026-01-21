import { Platform } from './types';

export const GRAVITY = 0.5;
export const FRICTION = 0.85;
export const PLAYER_SPEED = 5;
export const JUMP_FORCE = -12;
export const PROJECTILE_SPEED = 6;
export const ENEMY_SPEED = 2;
export const BALL_ROLL_SPEED = 12;

export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;

export const TRAINER_SPRITE_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png"; 
export const POKEBALL_SPRITE_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png";
export const BOSS_SPRITE_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/150.png"; // Mewtwo
export const ITEM_SPRITE_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/rare-candy.png";

// Dimensions
export const TILE_SIZE = 40;
export const PLAYER_SIZE = { w: 32, h: 48 };
export const ENEMY_SIZE = { w: 40, h: 40 };
export const BOSS_SIZE = { w: 100, h: 100 };
export const PROJECTILE_SIZE = { w: 20, h: 10 };
export const ITEM_SIZE = { w: 24, h: 24 };

export const ENEMY_SHOOT_TIMER_MIN = 120; // 2 seconds at 60fps
export const ENEMY_SHOOT_TIMER_MAX = 300; // 5 seconds

export const KEY_CODES = {
  LEFT: 'ArrowLeft',
  RIGHT: 'ArrowRight',
  UP: 'ArrowUp',
  DOWN: 'ArrowDown',
  SHOOT: 'KeyZ',
  JUMP: 'Space', 
  RESTART: 'Enter',
  CHANGE_SKIN: 'KeyC'
};

export const GET_LEVEL_LAYOUT = (level: number): Platform[] => {
  // Cycle layouts every 3 levels (After every boss)
  // World 0: Levels 1-3
  // World 1: Levels 4-6
  // World 2: Levels 7-9
  // World 3: Levels 10-12
  const worldIndex = Math.floor((level - 1) / 3) % 4;

  const walls: Platform[] = [
    { x: 0, y: CANVAS_HEIGHT - 20, w: CANVAS_WIDTH, h: 20, type: 'SOLID' }, // Floor
    { x: 0, y: 0, w: 20, h: CANVAS_HEIGHT, type: 'SOLID' }, // Left Wall
    { x: CANVAS_WIDTH - 20, y: 0, w: 20, h: CANVAS_HEIGHT, type: 'SOLID' }, // Right Wall
    { x: 0, y: -20, w: CANVAS_WIDTH, h: 20, type: 'SOLID' }, // Ceiling
  ];

  let platforms: Platform[] = [];

  switch (worldIndex) {
    case 0: // Layout: The Classic Pyramid
      platforms = [
        { x: 150, y: 450, w: 500, h: 15, type: 'ONE_WAY' }, // Bottom Center
        { x: 50, y: 325, w: 200, h: 15, type: 'ONE_WAY' },  // Mid Left
        { x: 550, y: 325, w: 200, h: 15, type: 'ONE_WAY' }, // Mid Right
        { x: 250, y: 200, w: 300, h: 15, type: 'ONE_WAY' }, // Top Center
      ];
      break;
    
    case 1: // Layout: The Twin Towers (Verticality) - CORRECTED
      // Adjusted heights to max 130px gap (Max jump is ~144px)
      platforms = [
        { x: 80, y: 460, w: 200, h: 15, type: 'ONE_WAY' },  // Left Low (Raised from 450)
        { x: 520, y: 460, w: 200, h: 15, type: 'ONE_WAY' }, // Right Low (Raised from 450)
        { x: 80, y: 330, w: 200, h: 15, type: 'ONE_WAY' },  // Left Mid (Lowered from 300)
        { x: 520, y: 330, w: 200, h: 15, type: 'ONE_WAY' }, // Right Mid (Lowered from 300)
        { x: 300, y: 200, w: 200, h: 15, type: 'ONE_WAY' }, // Center Top
      ];
      break;

    case 2: // Layout: The Zig-Zag (Running space)
      platforms = [
        { x: 20, y: 480, w: 500, h: 15, type: 'ONE_WAY' },  // Bottom Left-aligned
        { x: 280, y: 360, w: 500, h: 15, type: 'ONE_WAY' }, // Mid Right-aligned
        { x: 20, y: 240, w: 500, h: 15, type: 'ONE_WAY' },  // Top Left-aligned
        { x: 350, y: 120, w: 200, h: 15, type: 'ONE_WAY' }, // Top-Top Right
      ];
      break;

    case 3: // Layout: Floating Islands (Precision)
      platforms = [
        { x: 300, y: 500, w: 200, h: 15, type: 'ONE_WAY' }, // Center Base
        { x: 50, y: 400, w: 150, h: 15, type: 'ONE_WAY' },  // Left Low
        { x: 600, y: 400, w: 150, h: 15, type: 'ONE_WAY' }, // Right Low
        { x: 200, y: 300, w: 150, h: 15, type: 'ONE_WAY' }, // Mid Left
        { x: 450, y: 300, w: 150, h: 15, type: 'ONE_WAY' }, // Mid Right
        { x: 325, y: 180, w: 150, h: 15, type: 'ONE_WAY' }, // Top Peak
      ];
      break;
  }

  return [...walls, ...platforms];
};