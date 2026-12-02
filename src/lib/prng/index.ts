/**
 * Pseudo-random number generator (PRNG) service.
 * Implements a fast, seedable Mulberry32 algorithm with fallback to standard Math.random.
 * @module RandomService
 */

export class RandomService {
  private _state: number;
  private _isSeeded: boolean;

  /**
   * Constructs a new RandomService instance.
   * @param seed Optional numeric or string seed for deterministic output.
   */
  constructor(seed?: number | string) {
    if (seed !== undefined && seed !== null) {
      this._state = this.hashSeed(seed);
      this._isSeeded = true;
    } else {
      this._state = Math.floor(Math.random() * 0xffffffff);
      this._isSeeded = false;
    }
  }

  /**
   * Hashes a string or number into a 32-bit unsigned integer state.
   */
  private hashSeed(seed: number | string): number {
    if (typeof seed === 'number') {
      return (Math.floor(seed) >>> 0) || 0x12345678;
    }
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
    }
    return h || 0x12345678;
  }

  /**
   * Re-seeds the random generator.
   */
  public seed(seed: number | string): this {
    this._state = this.hashSeed(seed);
    this._isSeeded = true;
    return this;
  }

  /**
   * Whether this random service was explicitly seeded.
   */
  public get isSeeded(): boolean {
    return this._isSeeded;
  }

  /**
   * Generates next float in the range [0, 1) using Mulberry32 PRNG.
   */
  public next(): number {
    if (!this._isSeeded) {
      return Math.random();
    }
    let t = (this._state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Generates a random integer between min and max inclusive [min, max].
   */
  public nextInt(min: number, max: number): number {
    if (min > max) {
      const temp = min;
      min = max;
      max = temp;
    }
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /**
   * Generates a random floating point number in range [min, max].
   */
  public nextFloat(min: number, max: number): number {
    if (min > max) {
      const temp = min;
      min = max;
      max = temp;
    }
    return min + this.next() * (max - min);
  }

  /**
   * Returns a random boolean with the specified chance of being true (0.0 to 1.0).
   */
  public boolean(chance = 0.5): boolean {
    return this.next() < chance;
  }

  /**
   * Selects a single random item from an array.
   */
  public pickOne<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty array.');
    }
    const index = Math.floor(this.next() * items.length);
    return items[index];
  }

  /**
   * Picks a single random item from an array based on relative weights.
   */
  public pickWeighted<T>(items: readonly T[], weights: readonly number[]): T {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty array.');
    }
    if (items.length !== weights.length) {
      throw new Error('Items and weights arrays must have equal length.');
    }
    const totalWeight = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
    if (totalWeight <= 0) {
      return this.pickOne(items);
    }
    let roll = this.next() * totalWeight;
    for (let i = 0; i < items.length; i++) {
      const weight = Math.max(0, weights[i]);
      if (roll < weight) {
        return items[i];
      }
      roll -= weight;
    }
    return items[items.length - 1];
  }

  /**
   * Selects `count` distinct items without replacement from an array.
   */
  public sample<T>(items: readonly T[], count: number): T[] {
    const copy = [...items];
    const result: T[] = [];
    const targetCount = Math.min(count, copy.length);

    for (let i = 0; i < targetCount; i++) {
      const index = this.nextInt(0, copy.length - 1);
      result.push(copy[index]);
      copy.splice(index, 1);
    }

    return result;
  }

  /**
   * Returns a shuffled copy of an array using the Fisher-Yates algorithm.
   */
  public shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }

  /**
   * Creates an independent child RandomService seeded deterministically from current state.
   */
  public fork(): RandomService {
    return new RandomService(this.nextInt(1, 0x7fffffff));
  }
}
