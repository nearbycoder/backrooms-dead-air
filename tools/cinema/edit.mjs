// Frame-accurate edit list. Coordinates are x, z, yaw, pitch, eye, roll.
// Camera motion is evaluated by the same Three.js engine as the live game.
export const fps = 24
export const edit = [
  { name: 'leader', frames: 14 },
  {
    name: 'video',
    id: 'store',
    frames: 81,
    from: [0.72, 6.25, 0.231, -0.072],
    to: [0.479, 1.27, 0.038, -0.027],
    walk: 1.49,
  },
  {
    name: 'staff',
    id: 'store',
    frames: 53,
    from: [0.291, -1.714, 0.061, 0.119],
    to: [0.185, -7.154, -0.052, -0.358, 1.318, 0.147],
    walk: 2.05,
  },
  {
    name: 'fall',
    id: 'threshold',
    frames: 76,
    from: [-0.67, 8.151, 0.17, -0.29, 1.133, -0.146],
    to: [-0.527, 5.426, -0.249, 0.032, 1.614, 0.015],
    walk: 1.3,
  },
  {
    name: 'chairs',
    id: 'threshold',
    frames: 49,
    from: [-0.262, 4.298, -0.674, -0.154, 1.526],
    to: [0.521, 3.54, -0.771, 0.37, 1.67],
  },
  {
    name: 'table',
    id: 'threshold',
    frames: 38,
    from: [-2.714, -1.552, 0.197, -0.194, 1.269],
    to: [-2.831, -2.473, 0.253, -0.257, 0.961],
  },
  { name: 'cue', frames: 35 },
  {
    name: 'basin',
    id: 'dry-hall',
    frames: 81,
    from: [2.12, 7.63, 0.739, -0.229, 1.586],
    to: [1.391, 6.682, 1.08, -0.084, 1.485],
  },
  {
    name: 'stairs',
    id: 'court-4',
    frames: 62,
    from: [3.76, 9.26, 0.427, 0.114, 1.531],
    to: [0.94, 6.93, 0.138, 0.563, 1.637, 0.034],
  },
  {
    name: 'door',
    id: 'canopy',
    frames: 46,
    from: [31.928, 0.271, -1.524, -0.054],
    to: [35.015, 0.013, -1.569, -0.028],
    walk: 2.01,
  },
  {
    name: 'highway',
    id: 'last-fill',
    frames: 47,
    from: [0, 30.631, -0.002, -0.022],
    to: [-0.15, 24.863, 0.364, 0.113, 1.636, -0.048],
    walk: 2.141,
  },
  {
    name: 'broadcast',
    id: 'relay',
    frames: 39,
    from: [-4.341, 16.283, 0.165, 0.076, 1.459, -0.081],
    to: [-4.622, 12.061, 0.295, 0.213, 1.574, 0.033],
    walk: 1.76,
  },
  {
    name: 'waiting',
    id: 'threshold',
    frames: 49,
    from: [0.245, 8.574, -0.285, -0.046],
    to: [0.143, 7.681, 0.012, 0.115],
    enemy: true,
  },
  {
    name: 'run',
    id: 'threshold',
    frames: 31,
    from: [-0.16, 0.31, 0.116, 0.008],
    to: [-0.487, -5.113, -0.238, -0.145, 1.535, -0.091],
    walk: 3.213,
  },
  {
    name: 'other',
    id: 'inversion-4',
    frames: 29,
    from: [4.31, 8, 0.213, 0.253],
    to: [3.462, 6.49, 0.401, 0.716, 1.26, 0.104],
  },
  {
    name: 'heart',
    id: 'heart-4',
    frames: 24,
    from: [-4.79, 10, -0.212, 0.492],
    to: [-3.694, 7.41, -0.414, 0.162, 0.97, -0.041],
  },
  {
    name: 'burn',
    id: 'camp',
    frames: 18,
    from: [2.61, 8.25, 0.908, -0.17],
    to: [2.014, 7.567, 0.997, -0.214, 1.336],
  },
  {
    name: 'rain',
    id: 'cathedral-4',
    frames: 16,
    from: [-2.51, 10, -0.16, 0.166],
    to: [-2.16, 8.987, -0.29, 0.354, 1.29, -0.053],
  },
  {
    name: 'pursuit',
    id: 'threshold',
    frames: 53,
    from: [-0.038, 6.037, 0.031, 0.034],
    to: [0.128, 8.619, 0.014, 0.124, 1.502, -0.12],
    enemy: true,
    walk: 2.84,
  },
  { name: 'break', frames: 13 },
  { name: 'title', frames: 91 },
]
let frame = 0
for (const shot of edit) {
  shot.start = frame
  frame += shot.frames
}
export const frameCount = frame
