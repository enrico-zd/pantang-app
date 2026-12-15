// Dibuat otomatis dari ilustrasi tahap tumbuh (assets/plants/source). Metro butuh require statis.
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
  'pakcoy-1': [234, 137],
  'pakcoy-2': [309, 201],
  'pakcoy-3': [326, 227],
  'pakcoy-4': [422, 321],
  'pakcoy-5': [403, 386],
  'selada-1': [272, 165],
  'selada-2': [273, 200],
  'selada-3': [347, 268],
  'selada-4': [397, 291],
  'selada-5': [403, 338],
  'stroberi-1': [268, 251],
  'stroberi-2': [313, 240],
  'stroberi-3': [370, 343],
  'stroberi-4': [417, 335],
  'stroberi-5': [403, 356],
};
