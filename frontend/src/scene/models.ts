/** Selectable hero models. All are free-licensed; credits are shown in the UI. */
export type HeroModel = {
  id: string
  name: string
  description: string
  file: string
  /** Small portrait for the model picker. */
  thumbnail: string
  credit: string
  license: string
  licenseUrl: string
  /** Scene nodes / material-name prefixes to hide (parts that don't fit the fantasy setting). */
  hideNodes?: string[]
  hideMaterialPrefixes?: string[]
}

export const HERO_MODELS: HeroModel[] = [
  {
    id: 'seed',
    name: 'Seed',
    description: 'Young barefoot squire in a plain tunic',
    file: '/models/seed.vrm',
    thumbnail: '/models/thumbs/seed.jpg',
    credit: 'Seed-san by VirtualCast, Inc.',
    license: 'VRM Public License 1.0',
    licenseUrl: 'https://vrm.dev/licenses/1.0/',
    hideNodes: ['robo_arm'],
    hideMaterialPrefixes: ['backpack_', 'anim_logo', 'armgear_', 'robo_', 'glass', 'green_emit'],
  },
  {
    id: 'fumiriya',
    name: 'Fumiriya',
    description: 'Slim young man in a sweater vest',
    file: '/models/fumiriya.vrm',
    thumbnail: '/models/thumbs/fumiriya.jpg',
    credit: 'Sakurada Fumiriya, VRoid Studio sample model by pixiv Inc.',
    license: 'CC0',
    licenseUrl: 'https://vroid.pixiv.help/hc/en-us/articles/4402614652569',
  },
  {
    id: 'kai',
    name: 'Kai',
    description: 'Laid-back guy in a hoodie',
    file: '/models/kai.vrm',
    thumbnail: '/models/thumbs/kai.jpg',
    credit: 'VRoid Studio male sample model by pixiv Inc.',
    license: 'CC0',
    licenseUrl: 'https://vroid.pixiv.help/hc/en-us/articles/4402614652569',
  },
  {
    id: 'shibu',
    name: 'Shibu',
    description: 'Schoolgirl with a bob cut',
    file: '/models/shibu.vrm',
    thumbnail: '/models/thumbs/shibu.jpg',
    credit: 'Sendagaya Shibu, VRoid Studio sample model by pixiv Inc.',
    license: 'CC0',
    licenseUrl: 'https://vroid.pixiv.help/hc/en-us/articles/4402614652569',
  },
]

export function findModel(id: string | null | undefined): HeroModel {
  return HERO_MODELS.find((m) => m.id === id) ?? HERO_MODELS[0]
}
