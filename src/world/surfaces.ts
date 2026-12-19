// The texture array is shared by all rooms. Colors are measured in sRGB, the baker
// and shader both convert them to linear reflectance before doing any transport.
export const LAYERS = [
  'carpet',
  'paper',
  'fiber',
  'wall',
  'grit',
  'cement',
  'iron',
  'wood',
  'marble',
  'fabric',
  'road',
  'brick',
  'woodfloor',
  'peel',
  'tile',
  'hide',
  'tuft',
] as const
type Layer = (typeof LAYERS)[number]
export const STYLE = {
  plain: 0,
  paper: 1,
  ceiling: 2,
  tile: 3,
  plank: 4,
  brick: 5,
  music: 6,
  damask: 7,
  panel: 8,
  water: 9,
  sign: 10,
  glass: 11,
  lamp: 12,
  sky: 13,
  acoustic: 14,
  screen: 15,
  grate: 16,
  projection: 17,
  leaf: 18,
  pages: 19,
  tag: 20,
  rust: 21,
  glassPool: 22,
  ocean: 23,
  meadow: 24,
  blade: 25,
  snow: 26,
  crag: 27,
  sandstone: 28,
  track: 30,
  facade: 31,
  beacon: 32,
  broadcast: 33,
  pad: 34,
  infield: 35,
  chain: 36,
  cobbles: 37,
  spring: 38,
  jet: 39,
  trail: 40,
  pine: 41,
  spruce: 42,
  diffuser: 43,
  dial: 44,
  enamel: 45,
  autoGlass: 46,
  lens: 47,
  numberPlate: 48,
} as const
export type Finish = {
  color: number
  layer: number
  scale: number
  rough: number
  bump: number
  style: number
  metal: number
  wet: number
  glow: number
}
export function material(
  color: number,
  layer: Layer = 'tile',
  scale = 1.8,
  rough = 0.69,
  bump = 0.24,
  style: number = 0,
  metal = 0,
  wet = 0,
  glow = 0,
): Finish {
  return { color, layer: LAYERS.indexOf(layer), scale, rough, bump, style, metal, wet, glow }
}
export const paint = (color: number) => material(color, 'tile', 1.7, 0.5, 0.12)
export const steel = (color: number, rough = 0.32) => material(color, 'iron', 1.7, rough, 0.09, 0, 0.78)
export const cloth = (color: number) => material(color, 'fabric', 0.62, 0.9, 0.55)
export const timber = (color: number) => material(color, 'wood', 1.16, 0.4, 0.39)
export const leather = (color: number) => material(color, 'hide', 0.6, 0.54, 0.52)
export const light = (color: number, glow: number, style: number = STYLE.lamp) =>
  material(color, 'tile', 1, 0.36, 0.01, style, 0, 0, glow)
export const recolor = (m: Finish, color: number) => ({ ...m, color })
export const wet = (m: Finish, wet = 0.55) => ({ ...m, wet })
export const ivory = material(0xdad9c3, 'tile', 2.55, 0.22, 0.18, STYLE.tile, 0, 0.12)
export const concrete = material(0x8e8980, 'cement', 3.1, 0.84, 0.61)
export const carpet = material(0xa38c60, 'carpet', 2.82, 0.93, 0.69)
export const paper = material(0xdec975, 'paper', 2.54, 0.8, 0.48, STYLE.paper)
export const fiber = material(0xbab7a5, 'fiber', 1.32, 0.87, 0.65, STYLE.ceiling)
export const stone = material(0x9c9388, 'grit', 3.82, 0.74, 0.63)
export const trim = paint(0x594231)
export const dark = paint(0x171919)
export const brass = steel(0xc09955)
export const steelPipe = steel(0xa7a393, 0.44)
export const wood = timber(0x925d34)
export const plaster = material(0xd5cfc2, 'tile', 3.1, 0.82, 0.32)
export const black = paint(0x0a0a0a)
export const marble = material(0xceccb9, 'marble', 2.2, 0.25, 0.15, STYLE.panel)
export const tarnish = material(0x947759, 'iron', 1.38, 0.54, 0.5, 0, 0.41)
export const matList = {
  paper,
  carpet,
  fiber,
  trim,
  concrete,
  stone,
  steelPipe,
  wood,
  plaster,
  black,
  marble,
  ivory,
  tarnish,
}
