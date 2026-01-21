
export interface Vector2 {
  x: number;
  y: number;
}

export interface Dimensions {
  w: number;
  h: number;
}

export interface Entity extends Vector2, Dimensions {
  vx: number;
  vy: number;
  color: string;
  direction: 1 | -1; // 1 right, -1 left
  isGrounded: boolean;
}

export enum EnemyState {
  NORMAL = 0,
  PARTIAL_1 = 1, // Slightly wrapped
  PARTIAL_2 = 2, // Mostly wrapped
  FULL_BALL = 3, // Can be kicked
  ROLLING = 4,   // Deadly projectile
}

export interface Enemy extends Entity {
  id: number;
  spriteUrl: string;
  name: string;
  state: EnemyState;
  freezeProgress: number; // 0 to 100
  decayTimer: number; // Time until ball breaks if not kicked
  imageElement?: HTMLImageElement;
  isBoss: boolean; // New flag for boss logic
  bounceCount: number; // Counts wall hits
  shootTimer: number; // Frames until next shot
  jumpTimer: number; // Frames until next possible jump decision
}

export interface Player extends Entity {
  isInvulnerable: boolean;
  invulnerableTimer: number;
  animationFrame: number;
  spriteUrl: string; 
  name: string;
}

export interface Projectile extends Entity {
  active: boolean;
  life: number;
  owner: 'player' | 'enemy';
}

export interface Item extends Entity {
  active: boolean;
  value: number;
  isLevelClearTrigger: boolean; // If true, collecting this ends the level
  lifeTime: number; // Frames until disappear
}

export interface Platform extends Vector2, Dimensions {
  type: 'SOLID' | 'ONE_WAY'; // SOLID = walls/floor, ONE_WAY = jump through
}

export interface GameAssets {
  trainer: HTMLImageElement;
  pokeball: HTMLImageElement;
  [key: string]: HTMLImageElement;
}

export interface GameUIState {
  score: number;
  lives: number;
  level: number;
  isGameOver: boolean;
  isLoading: boolean;
  gameWon: boolean;
  showLevelTitle: boolean; // UI flash for new level
  notification: string | null; // For skin unlocks
}
