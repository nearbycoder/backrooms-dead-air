import type { Destination } from './destinations'
import type { V } from '../math'
type Climate = { sun: V; sky: V; day: V; tint: number; fog: number }
export const weather: Record<Destination['id'], Climate> = {
  'last-fill': {
    sun: [-0.71, 0.294, -0.57],
    day: [5.61, 3.732, 1.79],
    sky: [0.437, 0.568, 0.819],
    tint: 0xffdab2,
    fog: 0.012,
  },
  'hollow-point': {
    sun: [-0.64, 0.348, -0.58],
    day: [2.331, 2.03, 1.633],
    sky: [0.433, 0.567, 0.746],
    tint: 0xc3c9d2,
    fog: 0.019,
  },
  'last-train': {
    sun: [0.63, 0.376, -0.544],
    day: [4.116, 3.65, 3.296],
    sky: [0.64, 0.771, 0.942],
    tint: 0xdfeeff,
    fog: 0.019,
  },
  farrow: {
    sun: [-0.31, 0.72, 0.415],
    day: [4.516, 4.037, 3.527],
    sky: [0.577, 0.634, 0.848],
    tint: 0xd4e4e3,
    fog: 0.014,
  },
  relay: {
    sun: [-0.56, 0.533, -0.536],
    day: [0.182, 0.189, 0.316],
    sky: [0.064, 0.083, 0.157],
    tint: 0x2e334a,
    fog: 0.015,
  },
  innings: {
    sun: [0.147, 0.136, -0.89],
    day: [3.618, 1.227, 0.431],
    sky: [0.268, 0.312, 0.573],
    tint: 0xef8f72,
    fog: 0.013,
  },
  camp: {
    sun: [-0.427, 0.51, -0.68],
    day: [0.169, 0.265, 0.423],
    sky: [0.044, 0.076, 0.161],
    tint: 0x2e4970,
    fog: 0.023,
  },
  'bell-square': {
    sun: [0.54, 0.747, -0.213],
    day: [5.014, 4.613, 3.978],
    sky: [0.578, 0.762, 1.057],
    tint: 0xffedd7,
    fog: 0.011,
  },
}

// Zenith, horizon, diffuse cloud light, cloud cover, sky exposure, night.
type Grade = [number, number, number, number, number, number]
export const grades: Record<Destination['id'], Grade> = {
  'last-fill': [0x5985b5, 0xffd39a, 0xffdfb7, 0.234, 1.518, 0],
  'hollow-point': [0x53617b, 0xffd8b0, 0xb0bcc8, 0.796, 0.86, 0],
  'last-train': [0x739bcf, 0xffefdb, 0xe1edff, 0.602, 1.362, 0],
  farrow: [0x4c8bca, 0xffecc6, 0xfff8ee, 0.363, 1.64, 0],
  relay: [0x101735, 0x884259, 0x643c5b, 0.54, 0.294, 1],
  innings: [0x2b3975, 0xff935f, 0xc38499, 0.33, 0.871, 0],
  camp: [0x06142c, 0x39518c, 0x1e2d43, 0.186, 0.364, 1],
  'bell-square': [0x3979d8, 0xdbe9ff, 0xf5f6fa, 0.188, 1.819, 0],
}
