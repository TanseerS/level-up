/** Day (light theme) and night (dark theme) colours for the 3D stage. */
export type TimeOfDay = 'day' | 'night'

export type Palette = {
  skyTop: string
  skyBottom: string
  fog: string
  ground: string
  stone: string
  darkStone: string
  hemiSky: string
  hemiGround: string
  hemi: number
  key: string
  keyIntensity: number
  rim: string
  rimIntensity: number
}

export const PALETTES: Record<TimeOfDay, Palette> = {
  night: {
    skyTop: '#05060c',
    skyBottom: '#1b1830',
    fog: '#0e0f14',
    ground: '#1a1b22',
    stone: '#4a4752',
    darkStone: '#2c2a33',
    hemiSky: '#b9c4ff',
    hemiGround: '#2a2230',
    hemi: 0.6,
    key: '#ffe2b0',
    keyIntensity: 2.2,
    rim: '#7c5cff',
    rimIntensity: 1.4,
  },
  day: {
    skyTop: '#6fa8dc',
    skyBottom: '#e8f1f8',
    fog: '#dfe9f2',
    ground: '#86a062',
    stone: '#a29e9a',
    darkStone: '#7d7873',
    hemiSky: '#ffffff',
    hemiGround: '#8a7a5c',
    hemi: 1.2,
    key: '#fff4dc',
    keyIntensity: 2.8,
    rim: '#9ec5ff',
    rimIntensity: 0.9,
  },
}
