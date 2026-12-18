import salts from './variants.json'
import { structure } from './plans'
import { dress } from './dress'
export function annex(index: number) {
  return dress(structure(index, salts[index] ?? 0))
}
