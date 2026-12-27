export * from './constants.ts';
export * from './geometry.ts';
export * from './scale.ts';
export * from './projection.ts';
export * from './motion.ts';
export * from './color.ts';
export * from './charts.ts';
export * from './elevation.ts';
export * from './glass.ts';
export { STATIC_MENISCUS_MAP_96 } from '../tokens/glass-map.ts';

import { createPrismRefractionConfig } from './glass.ts';
import { STATIC_MENISCUS_MAP_96 } from '../tokens/glass-map.ts';

/** Build-time static 96x96 meniscus refraction preset (0ms runtime CPU). */
export const PRISM_REFRACTION = createPrismRefractionConfig(STATIC_MENISCUS_MAP_96);
