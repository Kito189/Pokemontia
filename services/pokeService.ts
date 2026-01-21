
import { Enemy, EnemyState } from '../types';
import { CANVAS_WIDTH, ENEMY_SIZE, ENEMY_SPEED, BOSS_SIZE, BOSS_SPRITE_URL, ENEMY_SHOOT_TIMER_MAX, ENEMY_SHOOT_TIMER_MIN } from '../constants';

const getRandomShootTimer = () => Math.floor(Math.random() * (ENEMY_SHOOT_TIMER_MAX - ENEMY_SHOOT_TIMER_MIN) + ENEMY_SHOOT_TIMER_MIN);

// Curated list of "Boss" Pokemon
const BOSS_IDS = [
  3,   // Venusaur
  6,   // Charizard
  9,   // Blastoise
  34,  // Nidoking
  59,  // Arcanine
  68,  // Machamp
  94,  // Gengar
  103, // Exeggutor
  112, // Rhydon
  130, // Gyarados
  131, // Lapras
  142, // Aerodactyl
  143, // Snorlax
  144, // Articuno
  145, // Zapdos
  146, // Moltres
  149, // Dragonite
  150, // Mewtwo
];

export const fetchRandomPokemon = async (count: number, isBossLevel: boolean): Promise<Enemy[]> => {
  const enemies: Enemy[] = [];
  
  if (isBossLevel) {
    // Select random boss
    const bossId = BOSS_IDS[Math.floor(Math.random() * BOSS_IDS.length)];
    let spriteUrl = BOSS_SPRITE_URL;
    let name = "Boss";

    try {
      const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${bossId}`);
      const data = await res.json();
      spriteUrl = data.sprites.front_default;
      name = data.name.toUpperCase();
    } catch (e) {
      console.warn("Failed to fetch boss data, utilizing fallback.");
    }

    const boss: Enemy = {
      id: bossId,
      name: name,
      spriteUrl: spriteUrl,
      x: CANVAS_WIDTH / 2 - BOSS_SIZE.w / 2,
      y: 50,
      w: BOSS_SIZE.w,
      h: BOSS_SIZE.h,
      vx: ENEMY_SPEED * 1.5, // Boss moves faster
      vy: 0,
      color: '#8b5cf6',
      direction: 1,
      isGrounded: false,
      state: EnemyState.NORMAL,
      freezeProgress: 0,
      decayTimer: 0,
      imageElement: new Image(),
      isBoss: true,
      bounceCount: 0,
      shootTimer: 60, // Boss shoots faster initially
      jumpTimer: 0
    };
    if (boss.imageElement) boss.imageElement.src = boss.spriteUrl;
    enemies.push(boss);
    return enemies;
  }

  // Normal Enemies
  const ids = new Set<number>();
  // Cap at 15 for safety so screen isn't crazy crowded, but prompt asked for N
  const safeCount = Math.min(count, 50); 
  
  while(ids.size < safeCount) {
    ids.add(Math.floor(Math.random() * 151) + 1);
  }

  const promises = Array.from(ids).map(async (id) => {
    try {
      const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
      const data = await res.json();
      
      const enemy: Enemy = {
        id: data.id,
        name: data.name,
        // Use front_default for classic sprite look
        spriteUrl: data.sprites.front_default,
        x: Math.random() * (CANVAS_WIDTH - 100) + 50,
        y: Math.random() * 200 + 50, // Scatter spawn height
        w: ENEMY_SIZE.w,
        h: ENEMY_SIZE.h,
        vx: Math.random() > 0.5 ? ENEMY_SPEED : -ENEMY_SPEED,
        vy: 0,
        color: '#ff0000',
        direction: 1,
        isGrounded: false,
        state: EnemyState.NORMAL,
        freezeProgress: 0,
        decayTimer: 0,
        imageElement: new Image(),
        isBoss: false,
        bounceCount: 0,
        shootTimer: getRandomShootTimer(),
        jumpTimer: Math.random() * 60
      };
      
      // Preload image
      if (enemy.imageElement) {
        enemy.imageElement.src = enemy.spriteUrl;
      }

      return enemy;
    } catch (e) {
      console.error("Failed to fetch pokemon", e);
      return null;
    }
  });

  const results = await Promise.all(promises);
  return results.filter((e): e is Enemy => e !== null);
};
