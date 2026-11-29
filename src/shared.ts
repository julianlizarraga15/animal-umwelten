export type Species = 'human' | 'bee' | 'spider';

export type Echo = 'none' | 'weak' | 'strong';

export type FlyPhase = 'waiting' | 'flying' | 'caught' | 'still';

export function assertNever(value: never): never {
  throw new Error(`Variante no contemplada: ${JSON.stringify(value)}`);
}
