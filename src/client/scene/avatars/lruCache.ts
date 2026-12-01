/**
 * Lightweight bounded LRU cache with optional eviction callback (e.g., GPU texture disposal).
 */
export class LruCache<K, V> {
  private readonly map = new Map<K, V>();
  private readonly maxSize: number;
  private readonly onEvict?: (key: K, value: V) => void;

  constructor(maxSize: number, onEvict?: (key: K, value: V) => void) {
    this.maxSize = Math.max(1, Math.floor(maxSize));
    this.onEvict = onEvict;
  }

  public get size(): number {
    return this.map.size;
  }

  public get capacity(): number {
    return this.maxSize;
  }

  public has(key: K): boolean {
    return this.map.has(key);
  }

  public get(key: K): V | undefined {
    const value = this.map.get(key);
    if (value === undefined) return undefined;
    // Refresh recency
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  public set(key: K, value: V): void {
    if (this.map.has(key)) {
      const existing = this.map.get(key) as V;
      if (existing !== value && this.onEvict) {
        this.onEvict(key, existing);
      }
      this.map.delete(key);
    } else if (this.map.size >= this.maxSize) {
      const oldest = this.map.entries().next();
      if (!oldest.done) {
        const [evictKey, evictVal] = oldest.value;
        this.map.delete(evictKey);
        if (this.onEvict) {
          this.onEvict(evictKey, evictVal);
        }
      }
    }
    this.map.set(key, value);
  }

  public values(): IterableIterator<V> {
    return this.map.values();
  }

  public clear(invokeEvict = true): void {
    if (invokeEvict && this.onEvict) {
      for (const [k, v] of this.map.entries()) {
        this.onEvict(k, v);
      }
    }
    this.map.clear();
  }
}
