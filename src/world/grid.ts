export const SIZE = 24,
  HALF = SIZE / 2
export const cell = (v: number) => Math.floor((v + HALF) / SIZE)
export const key = (x: number, z: number) => x + ',' + z
export const where = (x: number, z: number) => key(cell(x), cell(z))
