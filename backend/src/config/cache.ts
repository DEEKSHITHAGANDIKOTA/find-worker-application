import Redis from 'ioredis';
import { env } from './env';

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

class CacheService {
  private redis: Redis | null = null;
  private memory = new Map<string, MemoryEntry>();
  private hits = 0;
  private misses = 0;

  constructor() {
    if (env.REDIS_URL && env.REDIS_URL.trim().length > 0) {
      this.redis = new Redis(env.REDIS_URL, {
        maxRetriesPerRequest: 2,
        enableReadyCheck: true,
        lazyConnect: true,
      });
      this.redis.on('error', (err) => {
        console.warn('Redis error (falling back gracefully if disconnected):', err.message);
      });
      this.redis.connect().catch((err) => {
        console.warn('Redis connection failed, using in-memory TTL cache:', err.message);
        this.redis = null;
      });
    }
  }

  get mode(): 'redis' | 'memory' {
    return this.redis && this.redis.status === 'ready' ? 'redis' : 'memory';
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      if (this.mode === 'redis' && this.redis) {
        const raw = await this.redis.get(key);
        if (raw === null) {
          this.misses++;
          return null;
        }
        this.hits++;
        return JSON.parse(raw) as T;
      }

      const entry = this.memory.get(key);
      if (!entry) {
        this.misses++;
        return null;
      }
      if (Date.now() > entry.expiresAt) {
        this.memory.delete(key);
        this.misses++;
        return null;
      }
      this.hits++;
      return JSON.parse(entry.value) as T;
    } catch {
      this.misses++;
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
    const serialized = JSON.stringify(value);
    try {
      if (this.mode === 'redis' && this.redis) {
        await this.redis.set(key, serialized, 'EX', ttlSeconds);
        return;
      }
      this.memory.set(key, {
        value: serialized,
        expiresAt: Date.now() + ttlSeconds * 1000,
      });
    } catch {
      // Cache failures must never break primary request paths
    }
  }

  async delByPrefix(prefix: string): Promise<void> {
    try {
      if (this.mode === 'redis' && this.redis) {
        const keys = await this.redis.keys(`${prefix}*`);
        if (keys.length > 0) {
          await this.redis.del(...keys);
        }
        return;
      }
      for (const key of this.memory.keys()) {
        if (key.startsWith(prefix)) {
          this.memory.delete(key);
        }
      }
    } catch {
      // Ignore cache invalidation error
    }
  }

  stats() {
    const total = this.hits + this.misses;
    return {
      mode: this.mode,
      hits: this.hits,
      misses: this.misses,
      hitRate: total > 0 ? Number(((this.hits / total) * 100).toFixed(1)) : 0,
    };
  }
}

export const cache = new CacheService();
