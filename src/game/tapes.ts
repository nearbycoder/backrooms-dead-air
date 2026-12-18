export interface Recording {
  district: string
  title: string
  fragment: string
  tip: string
}
export const records: Record<string, Recording> = {
  yellow: {
    district: 'The Threshold',
    title: 'Closing time',
    fragment:
      'I locked up at eleven. The return slot rattled at eleven again. It was my hand pushing the tape through.',
    tip: 'A silent television means you already have its tape.',
  },
  garage: {
    district: 'Habitable Zone',
    title: 'Space 31',
    fragment: 'Dad’s car was in the last bay, the engine still warm. He sold that car before I was born.',
    tip: 'Break the line of sight twice. They search the last corner you turned.',
  },
  pipes: {
    district: 'Pipe Dreams',
    title: 'Knock twice',
    fragment:
      'I tapped my shift number on the hot pipe. Three days later, a voice on the cold one said my name.',
    tip: 'Footsteps travel a long way on bare concrete. Crouch to move quietly.',
  },
  office: {
    district: 'The Empty Office',
    title: 'Hold music',
    fragment: 'Every extension rang at once. All the voices were mine, asking to speak to the manager.',
    tip: 'An elevator will bring you back if you use it again.',
  },
  hotel: {
    district: 'The Grand Meridian',
    title: 'Do not disturb',
    fragment: 'Room 418 has a window into our shop. Someone stood at the counter wearing my name tag.',
    tip: 'If you hear a ticking overhead, lower your light and walk away.',
  },
  pool: {
    district: 'The Poolrooms',
    title: 'Adult swim',
    fragment:
      'I floated on my back until the sound stopped. The numbers at the bottom counted down from thirty.',
    tip: 'You can move through shallow water. A brass handrail usually leads to steps.',
  },
  arcade: {
    district: 'West Court',
    title: 'Last showing',
    fragment: 'A seat folded up behind me as the credits started. My name was the only one on the screen.',
    tip: 'A short flash of light startles the low, fast one. Get away while it recoils.',
  },
  night: {
    district: 'Quiet Hours',
    title: 'Porch light',
    fragment: 'My mother opened the front door and told me to hurry. Her shoes were on the ceiling.',
    tip: 'When all eight tapes are yours, find a blue payphone and answer it.',
  },
}

// The same script is used for the on-screen replies and the offline voice.
export const calls: Record<string, string> = {
  first: 'Eight tapes. Eight different places. Then call me back.',
  lift: 'Take the service elevator to the first hall. I’ve unlocked the back door.',
  door: 'You’re close enough to walk back. Try the staff door. I’ve unlocked it.',
  ...Object.fromEntries(Object.entries(records).map(([key, record]) => [key, record.tip])),
}
