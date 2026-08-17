// EpiLab — Seeded pseudo-random number generator (mulberry32).
// Deterministic given a seed; used for stochastic simulations and outbreak seeding.

export class Rng {
  private state: number

  constructor(seed: number) {
    // Ensure non-zero state
    this.state = (seed >>> 0) || 0x9e3779b9
  }

  /** Uniform float in [0,1). */
  next(): number {
    let t = (this.state += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  /** Uniform integer in [min, max] inclusive. */
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min
  }

  /** Sample from an exponential distribution with given mean. */
  exponential(mean: number): number {
    return -Math.log(1 - this.next()) * mean
  }

  /** Sample from a Poisson distribution with given mean (λ). */
  poisson(lambda: number): number {
    // Knuth's algorithm — fine for small λ (our use cases are <100).
    if (lambda > 30) {
      // For large λ, use normal approximation to avoid many iterations.
      const x = this.normal(lambda, Math.sqrt(lambda))
      return Math.max(0, Math.round(x))
    }
    const L = Math.exp(-lambda)
    let k = 0
    let p = 1
    do {
      k++
      p *= this.next()
    } while (p > L)
    return k - 1
  }

  /** Sample from a normal distribution (Box-Muller). */
  normal(mean: number, std: number): number {
    let u = 0, v = 0
    while (u === 0) u = this.next()
    while (v === 0) v = this.next()
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
    return mean + z * std
  }

  /** Binomial draw: number of successes in n trials with prob p. */
  binomial(n: number, p: number): number {
    if (p <= 0 || n <= 0) return 0
    if (p >= 1) return Math.floor(n)
    // For small n, direct; for large n, normal approximation.
    if (n < 30) {
      let count = 0
      for (let i = 0; i < n; i++) if (this.next() < p) count++
      return count
    }
    const mean = n * p
    const std = Math.sqrt(n * p * (1 - p))
    return Math.max(0, Math.min(n, Math.round(this.normal(mean, std))))
  }

  /** Fork into a child stream for reproducible sub-streams. */
  fork(label: number): Rng {
    const s = (this.next() * 0xffffffff) ^ (label * 0x9e3779b9)
    return new Rng(s >>> 0)
  }
}
