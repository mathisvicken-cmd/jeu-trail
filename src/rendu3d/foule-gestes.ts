/** Ce que fait chacun dans la foule. L'ordre est celui du fichier `public/3d/foule/gestes.bin`, écrit par `outils/foule-gestes.ts`. */
export const GESTES_FOULE = ['applaudir', 'applaudirHaut', 'sauter', 'saluer', 'main', 'pancarte', 'cloche', 'filmer', 'crier', 'poings', 'regarder'] as const;
export type GesteFoule = (typeof GESTES_FOULE)[number];
/** Images par boucle, et images par seconde. */
export const IMAGES = 54, RYTHME = 15;
/** Les os qui comptent de loin, parents d'abord. */
export const OS_FOULE = ['Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
