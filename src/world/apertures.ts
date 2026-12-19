// Each side faces out of the room, in the same order as Room.rim.
// Slots run in positive X or Z, independent of which way the edge faces.
export const apertureCount = 12
export function apertureSlot(x: number, z: number) {
  const vertical = Math.abs(x) > Math.abs(z)
  const side = vertical ? (x > 0 ? 3 : 1) : z > 0 ? 2 : 0
  return side * 3 + 1 + Math.round((vertical ? z : x) / 7.2)
}
