// Dibuat otomatis dari gambar tahap tumbuh (lihat assets/plants). Metro butuh require statis.
/* eslint-disable @typescript-eslint/no-require-imports */

export type PlantTone = 'sehat' | 'kuning' | 'layu';

export const PLANT_IMAGES: Record<string, Record<PlantTone, number>> = {
  'pakcoy-1': {
    sehat: require('../../assets/plants/pakcoy-1-sehat.png'),
    kuning: require('../../assets/plants/pakcoy-1-kuning.png'),
    layu: require('../../assets/plants/pakcoy-1-layu.png'),
  },
  'pakcoy-2': {
    sehat: require('../../assets/plants/pakcoy-2-sehat.png'),
    kuning: require('../../assets/plants/pakcoy-2-kuning.png'),
    layu: require('../../assets/plants/pakcoy-2-layu.png'),
  },
  'pakcoy-3': {
    sehat: require('../../assets/plants/pakcoy-3-sehat.png'),
    kuning: require('../../assets/plants/pakcoy-3-kuning.png'),
    layu: require('../../assets/plants/pakcoy-3-layu.png'),
  },
  'pakcoy-4': {
    sehat: require('../../assets/plants/pakcoy-4-sehat.png'),
    kuning: require('../../assets/plants/pakcoy-4-kuning.png'),
    layu: require('../../assets/plants/pakcoy-4-layu.png'),
  },
  'pakcoy-5': {
    sehat: require('../../assets/plants/pakcoy-5-sehat.png'),
    kuning: require('../../assets/plants/pakcoy-5-kuning.png'),
    layu: require('../../assets/plants/pakcoy-5-layu.png'),
  },
  'selada-1': {
    sehat: require('../../assets/plants/selada-1-sehat.png'),
    kuning: require('../../assets/plants/selada-1-kuning.png'),
    layu: require('../../assets/plants/selada-1-layu.png'),
  },
  'selada-2': {
    sehat: require('../../assets/plants/selada-2-sehat.png'),
    kuning: require('../../assets/plants/selada-2-kuning.png'),
    layu: require('../../assets/plants/selada-2-layu.png'),
  },
  'selada-3': {
    sehat: require('../../assets/plants/selada-3-sehat.png'),
    kuning: require('../../assets/plants/selada-3-kuning.png'),
    layu: require('../../assets/plants/selada-3-layu.png'),
  },
  'selada-4': {
    sehat: require('../../assets/plants/selada-4-sehat.png'),
    kuning: require('../../assets/plants/selada-4-kuning.png'),
    layu: require('../../assets/plants/selada-4-layu.png'),
  },
  'selada-5': {
    sehat: require('../../assets/plants/selada-5-sehat.png'),
    kuning: require('../../assets/plants/selada-5-kuning.png'),
    layu: require('../../assets/plants/selada-5-layu.png'),
  },
  'stroberi-1': {
    sehat: require('../../assets/plants/stroberi-1-sehat.png'),
    kuning: require('../../assets/plants/stroberi-1-kuning.png'),
    layu: require('../../assets/plants/stroberi-1-layu.png'),
  },
  'stroberi-2': {
    sehat: require('../../assets/plants/stroberi-2-sehat.png'),
    kuning: require('../../assets/plants/stroberi-2-kuning.png'),
    layu: require('../../assets/plants/stroberi-2-layu.png'),
  },
  'stroberi-3': {
    sehat: require('../../assets/plants/stroberi-3-sehat.png'),
    kuning: require('../../assets/plants/stroberi-3-kuning.png'),
    layu: require('../../assets/plants/stroberi-3-layu.png'),
  },
  'stroberi-4': {
    sehat: require('../../assets/plants/stroberi-4-sehat.png'),
    kuning: require('../../assets/plants/stroberi-4-kuning.png'),
    layu: require('../../assets/plants/stroberi-4-layu.png'),
  },
  'stroberi-5': {
    sehat: require('../../assets/plants/stroberi-5-sehat.png'),
    kuning: require('../../assets/plants/stroberi-5-kuning.png'),
    layu: require('../../assets/plants/stroberi-5-layu.png'),
  },
};

/** Lebar dan tinggi asli setiap gambar (piksel), untuk menjaga proporsi. */
export const PLANT_IMAGE_SIZES: Record<string, [number, number]> = {
  'pakcoy-1': [148, 82],
  'pakcoy-2': [196, 124],
  'pakcoy-3': [210, 144],
  'pakcoy-4': [255, 205],
  'pakcoy-5': [242, 247],
  'selada-1': [179, 108],
  'selada-2': [179, 131],
  'selada-3': [224, 176],
  'selada-4': [254, 189],
  'selada-5': [244, 220],
  'stroberi-1': [175, 112],
  'stroberi-2': [180, 166],
  'stroberi-3': [223, 198],
  'stroberi-4': [213, 201],
  'stroberi-5': [219, 211],
};
