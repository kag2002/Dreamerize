import * as THREE from 'three';
import {
  CREATURE_SPRITE_SPECS,
  CreatureSpriteId,
  disposeCreatureSpriteCache,
  loadCreatureSpriteTexture,
} from './DongHoCreatureExtractor';
import {
  createPopUpShaderMaterial,
  createWoodblockRingMaterial,
  createWoodblockShadowMaterial,
  SharedWoodblockUniforms,
} from './DongHoVisualEngine';
import { groundHeightAt, MOON_REFLECTION_CENTER, WATER_LEVEL } from './BiomesBuilder';

export type CreatureSoundKind =
  | 'pig'
  | 'rooster'
  | 'mouse'
  | 'cat'
  | 'flute'
  | 'carp'
  | 'lute'
  | 'hero'
  | 'baby';

export interface CreatureInteractionEvent {
  creatureName: string;
  sourceArtworkId: string;
  reactionMessageVi: string;
  soundKind: CreatureSoundKind;
}

export interface LivingCreatureInstance {
  id: string;
  spriteId: CreatureSpriteId;
  sourceArtworkId: string;
  nameVi: string;
  reactionMessageVi: string;
  soundKind: CreatureSoundKind;
  group: THREE.Group;
  cardMesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
  material: THREE.ShaderMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  shadowMesh: THREE.Mesh | null;
  baseHeight: number;
  aspect: number;
  facesLeft: boolean;
  /** Reaction timer (0..1) triggered when user clicks the creature or partner interacts */
  reactTimer: number;
  ringProgress: number;
  currentScale: number;
  targetScale: number;
  setScaleMultiplier: (scale: number, instant?: boolean) => void;
  setHighlight: (val: number) => void;
  triggerReaction: (triggerPartners?: boolean) => CreatureInteractionEvent;
  updateBehavior: (elapsed: number, delta: number, cameraPos: THREE.Vector3) => void;
}

export interface BuiltLivingCreatures {
  creaturesGroup: THREE.Group;
  creatures: LivingCreatureInstance[];
  clickableMeshes: THREE.Object3D[];
  update: (elapsed: number, delta: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

/**
 * Builds living, animated, interactive creatures & characters extracted 1:1 from
 * the authentic Dong Ho paintings and places them into lively, story-driven
 * interactions across all 6 biomes without colliding with the 200 painting rings.
 */
export function buildDongHoLivingCreatures(
  shared: SharedWoodblockUniforms,
  maxAnisotropy: number,
): BuiltLivingCreatures {
  const creaturesGroup = new THREE.Group();
  creaturesGroup.name = 'DongHoLivingCreatures';

  const creatures: LivingCreatureInstance[] = [];
  const clickableMeshes: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  const track = <T extends { dispose: () => void }>(r: T): T => {
    disposables.push(r);
    return r;
  };

  // Shared lightweight unit geometries for all living cutout puppets
  const cardGeo = track(new THREE.PlaneGeometry(1, 1, 8, 6));
  cardGeo.translate(0, 0.5, 0);

  const shadowGeo = track(new THREE.PlaneGeometry(1, 1));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(createWoodblockShadowMaterial(shared));

  const hitGeo = track(new THREE.PlaneGeometry(1, 1));
  hitGeo.translate(0, 0.5, 0);
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));

  const ringGeo = track(new THREE.RingGeometry(0.45, 0.62, 24));
  ringGeo.rotateX(-Math.PI / 2);

  // Subtle transparent placeholder texture while async sprite extraction completes (<120ms)
  const emptyCanvas = document.createElement('canvas');
  emptyCanvas.width = 4;
  emptyCanvas.height = 4;
  const placeholderTex = track(new THREE.CanvasTexture(emptyCanvas));

  // Registry by group tag so clicking one creature triggers partner reactions!
  const partnerGroups = new Map<string, LivingCreatureInstance[]>();
  const registerPartner = (tag: string, c: LivingCreatureInstance) => {
    let arr = partnerGroups.get(tag);
    if (!arr) {
      arr = [];
      partnerGroups.set(tag, arr);
    }
    arr.push(c);
  };

  interface SpawnConfig {
    id: string;
    spriteId: CreatureSpriteId;
    nameVi?: string;
    reactionMessageVi: string;
    soundKind: CreatureSoundKind;
    height: number;
    waveAmp?: number;
    waveFreq?: number;
    overWater?: boolean;
    partnerTag?: string;
    customTextureUrl?: string;
    behavior: (
      self: LivingCreatureInstance,
      elapsed: number,
      delta: number,
      cameraPos: THREE.Vector3,
    ) => void;
  }

  // Helper to face camera smoothly on Y while flipping scale.x to match walking direction
  const orientFacingMovement = (
    self: LivingCreatureInstance,
    vx: number,
    vz: number,
    cameraPos: THREE.Vector3,
  ) => {
    // Billboard gently toward camera yaw so 2.5D woodblock silhouette always stays crisp
    const camDx = cameraPos.x - self.group.position.x;
    const camDz = cameraPos.z - self.group.position.z;
    const billboardYaw = Math.atan2(camDx, camDz);
    self.group.rotation.y = billboardYaw;

    // Project horizontal velocity onto camera-right axis to flip sprite left/right naturally
    const rightX = Math.cos(billboardYaw);
    const rightZ = -Math.sin(billboardYaw);
    const screenDir = vx * rightX + vz * rightZ;
    if (Math.abs(screenDir) > 0.02) {
      const movingRight = screenDir > 0;
      const flip = self.facesLeft ? (movingRight ? -1 : 1) : movingRight ? 1 : -1;
      self.cardMesh.scale.x = Math.abs(self.cardMesh.scale.x) * flip;
    }
  };

  const spawnCreature = (cfg: SpawnConfig): LivingCreatureInstance => {
    const spec = CREATURE_SPRITE_SPECS[cfg.spriteId];
    const group = new THREE.Group();
    group.name = `LivingCreature_${cfg.id}`;

    const mat = track(
      createPopUpShaderMaterial(shared, placeholderTex, {
        waveAmp: cfg.waveAmp ?? 0.032,
        waveFreq: cfg.waveFreq ?? 2.4,
        wavePhase: creatures.length * 1.13,
        misregPx: 0.00045,
        doubleSided: true,
      }),
    );

    const cardMesh = new THREE.Mesh(cardGeo, mat);
    cardMesh.scale.set(cfg.height, cfg.height, 1);
    group.add(cardMesh);

    let shadowMesh: THREE.Mesh | null = null;
    if (!cfg.overWater) {
      shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.scale.set(cfg.height * 0.85, 1, cfg.height * 0.36);
      shadowMesh.position.y = 0.05;
      group.add(shadowMesh);
    }

    const ringMat = track(createWoodblockRingMaterial(shared));
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = cfg.overWater ? 0.08 : 0.07;
    group.add(ringMesh);

    const hitProxy = new THREE.Mesh(hitGeo, hitMat);
    hitProxy.scale.set(cfg.height * 1.1, cfg.height * 1.05, 1);
    group.add(hitProxy);

    const instance: LivingCreatureInstance = {
      id: cfg.id,
      spriteId: cfg.spriteId,
      sourceArtworkId: spec.sourceArtworkId,
      nameVi: cfg.nameVi ?? spec.labelVi,
      reactionMessageVi: cfg.reactionMessageVi,
      soundKind: cfg.soundKind,
      group,
      cardMesh,
      hitProxy,
      material: mat,
      ringMesh,
      ringMat,
      shadowMesh,
      baseHeight: cfg.height,
      aspect: 1.0,
      facesLeft: spec.facesLeft,
      reactTimer: 0,
      ringProgress: 1.0,
      currentScale: 1.0,
      targetScale: 1.0,
      setScaleMultiplier(scale: number, instant = false) {
        this.targetScale = THREE.MathUtils.clamp(scale, 0.35, 4.0);
        if (instant) {
          this.currentScale = this.targetScale;
          this.group.scale.setScalar(this.currentScale);
        }
      },
      setHighlight(val: number) {
        mat.uniforms.uHighlight.value = val;
      },
      triggerReaction(triggerPartners = true) {
        this.reactTimer = 1.0;
        this.ringProgress = 0.0;
        if (triggerPartners && cfg.partnerTag) {
          const mates = partnerGroups.get(cfg.partnerTag) ?? [];
          for (const m of mates) {
            if (m !== this) {
              m.reactTimer = Math.max(m.reactTimer, 0.85);
              m.ringProgress = 0.0;
            }
          }
        }
        return {
          creatureName: this.nameVi,
          sourceArtworkId: this.sourceArtworkId,
          reactionMessageVi: this.reactionMessageVi,
          soundKind: this.soundKind,
        };
      },
      updateBehavior(elapsed, delta, cameraPos) {
        cfg.behavior(this, elapsed, delta, cameraPos);
      },
    };

    hitProxy.userData = {
      artworkIds: [spec.sourceArtworkId],
      livingCreature: instance,
    };

    if (cfg.partnerTag) registerPartner(cfg.partnerTag, instance);

    // Load clean QC-verified extracted texture asynchronously (or custom separated PNG override)
    if (cfg.customTextureUrl) {
      const loader = new THREE.TextureLoader();
      loader.load(cfg.customTextureUrl, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = true;
        texture.anisotropy = Math.min(maxAnisotropy, 8);
        disposables.push(texture);
        const imgEl = texture.image as HTMLImageElement | undefined;
        const aspect = imgEl && imgEl.height > 0 ? imgEl.width / imgEl.height : 1;
        instance.aspect = aspect;
        const w = cfg.height * aspect;
        const sign = instance.cardMesh.scale.x < 0 ? -1 : 1;
        instance.cardMesh.scale.set(w * sign, cfg.height, 1);
        instance.hitProxy.scale.set(Math.max(1.2, w * 1.05), cfg.height * 1.05, 1);
        if (instance.shadowMesh) {
          instance.shadowMesh.scale.set(w * 0.82, 1, Math.max(0.85, w * 0.34));
        }
        mat.uniforms.uMap.value = texture;
        mat.needsUpdate = true;
      });
    } else {
      void loadCreatureSpriteTexture(cfg.spriteId, maxAnisotropy)
        .then(({ texture, aspect }) => {
          instance.aspect = aspect;
          const w = cfg.height * aspect;
          const sign = instance.cardMesh.scale.x < 0 ? -1 : 1;
          instance.cardMesh.scale.set(w * sign, cfg.height, 1);
          instance.hitProxy.scale.set(Math.max(1.2, w * 1.05), cfg.height * 1.05, 1);
          if (instance.shadowMesh) {
            instance.shadowMesh.scale.set(w * 0.82, 1, Math.max(0.85, w * 0.34));
          }
          mat.uniforms.uMap.value = texture;
          mat.needsUpdate = true;
        })
        .catch(() => {});
    }

    creaturesGroup.add(group);
    creatures.push(instance);
    clickableMeshes.push(hitProxy);
    return instance;
  };

  // ============================================================================
  // ZONE 1 (0, 92): ĐÀN LỢN ÂM DƯƠNG + ĐÀN GÀ ĐẠI CÁT + BỘ BA EM BÉ CHÚC TỤNG
  // ============================================================================
  const pigMotherPos = new THREE.Vector3(0, 0, 92);

  spawnCreature({
    id: 'z1_pig_mother',
    spriteId: 'pig_mother',
    reactionMessageVi: 'Đàn Lợn Âm Dương · Lợn mẹ dẫn đàn con rộn ràng dạo sân làng đầu xuân.',
    soundKind: 'pig',
    height: 1.85,
    waveAmp: 0.025,
    partnerTag: 'pig_family',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.30;
      const rx = 6.2;
      const rz = 4.5;
      const x = -1.2 + Math.cos(t) * rx;
      const z = 91.2 + Math.sin(t) * rz;
      const vx = -Math.sin(t) * rx * 0.30;
      const vz = Math.cos(t) * rz * 0.30;

      pigMotherPos.set(x, groundHeightAt(x, z), z);

      const reactJump = Math.sin(self.reactTimer * Math.PI) * 0.52;
      const waddle = Math.abs(Math.sin(elapsed * 4.5)) * 0.06;
      self.group.position.set(x, pigMotherPos.y + waddle + reactJump, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 4.5) * 0.045;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  const pigletSpecs: { id: string; sprite: CreatureSpriteId; lag: number; side: number }[] = [
    { id: 'z1_piglet_yellow', sprite: 'piglet_yellow', lag: 6, side: 0.72 },
    { id: 'z1_piglet_green', sprite: 'piglet_green', lag: 12, side: -0.76 },
    { id: 'z1_piglet_purple', sprite: 'piglet_purple', lag: 18, side: 0.48 },
  ];
  for (const p of pigletSpecs) {
    spawnCreature({
      id: p.id,
      spriteId: p.sprite,
      reactionMessageVi: 'Lợn con xoáy âm dương lon ton chạy theo lợn mẹ cầu năm mới sung túc!',
      soundKind: 'pig',
      height: 0.96,
      waveAmp: 0.022,
      partnerTag: 'pig_family',
      behavior: (self, elapsed, _delta, camPos) => {
        const t = elapsed * 0.30 - p.lag * 0.065;
        const x = -1.2 + Math.cos(t) * (6.2 + p.side);
        const z = 91.2 + Math.sin(t) * (4.5 + p.side * 0.8);
        const vx = -Math.sin(t) * 1.8;
        const vz = Math.cos(t) * 1.3;
        const y = groundHeightAt(x, z);
        const hop = Math.abs(Math.sin(elapsed * 6.8 + p.lag)) * 0.12;
        const reactJump = Math.sin(self.reactTimer * Math.PI * 2) * 0.42 * self.reactTimer;
        self.group.position.set(x, y + hop + Math.max(0, reactJump), z);
        self.cardMesh.rotation.z = Math.sin(elapsed * 6.8 + p.lag) * 0.08;
        orientFacingMovement(self, vx, vz, camPos);
      },
    });
  }

  // Rooster & Hen + 2 Chicks interacting near Cổng Làng (0, 108)
  spawnCreature({
    id: 'z1_rooster_grand',
    spriteId: 'rooster_grand',
    reactionMessageVi: 'Gà Đại Cát vỗ cánh cất tiếng gáy vang đón bình minh làng Đông Hồ!',
    soundKind: 'rooster',
    height: 1.48,
    waveAmp: 0.032,
    partnerTag: 'rooster_flock',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.40;
      const x = 6.5 + Math.sin(t) * 2.4;
      const z = 100.8 + Math.cos(t * 0.8) * 1.8;
      const vx = Math.cos(t) * 2.4 * 0.40;
      const vz = -Math.sin(t * 0.8) * 1.8 * 0.32;
      const y = groundHeightAt(x, z);
      const crowCycle = Math.max(0, Math.sin(elapsed * 0.75) - 0.82) * 5.5;
      const puff = Math.max(crowCycle, self.reactTimer);
      self.group.position.set(x, y + puff * 0.22 + Math.abs(Math.sin(elapsed * 5.2)) * 0.05, z);
      self.cardMesh.rotation.z = puff * 0.14;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  spawnCreature({
    id: 'z1_hen_mother',
    spriteId: 'hen_mother',
    reactionMessageVi: 'Gà Thư Hùng · Gà mái mổ thóc gọi đàn gà con quây quần bên cổng làng.',
    soundKind: 'rooster',
    height: 1.18,
    waveAmp: 0.022,
    partnerTag: 'rooster_flock',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.34 + 1.2;
      const x = -6.8 + Math.cos(t) * 2.2;
      const z = 99.6 + Math.sin(t) * 1.8;
      const vx = -Math.sin(t) * 0.75;
      const vz = Math.cos(t) * 0.62;
      const y = groundHeightAt(x, z);
      const peck = Math.pow(Math.max(0, Math.sin(elapsed * 3.1)), 6) * 0.24;
      self.group.position.set(x, y + Math.sin(self.reactTimer * Math.PI) * 0.32, z);
      self.cardMesh.rotation.z = peck;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  for (let c = 0; c < 2; c++) {
    spawnCreature({
      id: `z1_chick_${c}`,
      spriteId: 'chick_little',
      reactionMessageVi: 'Gà con chiếp chiếp tung cánh chạy quanh gà mái mẹ.',
      soundKind: 'rooster',
      height: 0.64,
      waveAmp: 0.026,
      partnerTag: 'rooster_flock',
      behavior: (self, elapsed, _delta, camPos) => {
        const henT = elapsed * 0.34 + 1.2;
        const hx = -6.8 + Math.cos(henT) * 2.2;
        const hz = 99.6 + Math.sin(henT) * 1.8;
        const orbit = elapsed * (1.8 + c * 0.45) + c * Math.PI;
        const x = hx + Math.cos(orbit) * (1.45 + c * 0.5);
        const z = hz + Math.sin(orbit) * (1.25 + c * 0.4);
        const vx = -Math.sin(orbit) * 2.2;
        const vz = Math.cos(orbit) * 1.9;
        const y = groundHeightAt(x, z);
        const scurryHop = Math.abs(Math.sin(elapsed * 9.5 + c * 2)) * 0.12;
        self.group.position.set(x, y + scurryHop + self.reactTimer * 0.32, z);
        orientFacingMovement(self, vx, vz, camPos);
      },
    });
  }

  // Three Auspicious Children (Direct QC Cutouts from Originals) greeting at Cổng Làng
  const welcomeBabies: {
    id: string;
    sprite: CreatureSpriteId;
    x: number;
    z: number;
    msg: string;
    customTextureUrl?: string;
  }[] = [
    {
      id: 'z1_baby_vinh_hoa',
      sprite: 'baby_vinh_hoa',
      x: -6.8,
      z: 105.8,
      msg: 'Vinh Hoa (Tách gốc dh_023) · Em bé ôm gà chúc gia chủ công danh rạng rỡ.',
      customTextureUrl: '/assets/dongho/separated/dh_023_vinh_hoa.png',
    },
    {
      id: 'z1_baby_phu_quy',
      sprite: 'baby_phu_quy',
      x: 6.8,
      z: 105.8,
      msg: 'Phú Quý (Tách gốc dh_027) · Em bé ôm vịt chúc năm mới phú quý viên mãn.',
      customTextureUrl: '/assets/dongho/separated/dh_027_em_be_om_vit.png',
    },
    {
      id: 'z1_baby_nhan_nghia',
      sprite: 'baby_nhan_nghia',
      x: 0.0,
      z: 96.8,
      msg: 'Nhân Nghĩa (Tách gốc dh_017) · Em bé ôm cóc giữ trọn đạo lý nhân nghĩa dân gian.',
      customTextureUrl: '/assets/dongho/separated/dh_017_be_om_coc.png',
    },
  ];
  for (let b = 0; b < welcomeBabies.length; b++) {
    const cfg = welcomeBabies[b];
    spawnCreature({
      id: cfg.id,
      spriteId: cfg.sprite,
      customTextureUrl: cfg.customTextureUrl,
      reactionMessageVi: cfg.msg,
      soundKind: 'baby',
      height: 1.85,
      waveAmp: 0.022,
      behavior: (self, elapsed, _delta, camPos) => {
        const y = groundHeightAt(cfg.x, cfg.z);
        const bounce = Math.abs(Math.sin(elapsed * 2.1 + b * 1.4)) * 0.07;
        const jump = Math.sin(self.reactTimer * Math.PI) * 0.38;
        self.group.position.set(cfg.x, y + bounce + jump, cfg.z);
        self.cardMesh.rotation.z = Math.sin(elapsed * 1.9 + b) * 0.04;
        orientFacingMovement(self, 0, 0, camPos);
      },
    });
  }

  // ============================================================================
  // ZONE 2 (0, 0): HOẠT CẢNH ĐÁM CƯỚI CHUỘT TƯƠNG TÁC TRƯỚC SÂN ĐÌNH
  // ============================================================================
  let catAlert = 0;
  spawnCreature({
    id: 'z2_cat_emperor',
    spriteId: 'cat_emperor',
    reactionMessageVi: 'Ông Mèo Đám Cưới Chuột giơ vuốt nhận lễ cá chim từ đoàn chuột rước dâu!',
    soundKind: 'cat',
    height: 2.15,
    waveAmp: 0.024,
    partnerTag: 'mouse_wedding',
    behavior: (self, elapsed, delta, camPos) => {
      const cx = 5.0;
      const cz = 2.4;
      const y = groundHeightAt(cx, cz);
      catAlert = THREE.MathUtils.damp(catAlert, self.reactTimer, 4.0, delta);
      const sway = Math.sin(elapsed * 1.8) * 0.055;
      self.group.position.set(cx, y + catAlert * 0.30, cz);
      self.cardMesh.rotation.z = sway - catAlert * 0.12;
      orientFacingMovement(self, -1, 0, camPos);
    },
  });

  // 2 Tribute Mice approaching Ông Mèo, bowing with golden fish, and stepping cautiously
  for (let m = 0; m < 2; m++) {
    spawnCreature({
      id: `z2_mouse_tribute_${m}`,
      spriteId: 'mouse_tribute',
      reactionMessageVi: 'Chuột Dâng Cá khom mình kính lễ tiến cống Ông Mèo để xin đường rước dâu.',
      soundKind: 'mouse',
      height: 1.38,
      waveAmp: 0.025,
      partnerTag: 'mouse_wedding',
      behavior: (self, elapsed, _delta, camPos) => {
        const cycle = (elapsed * 0.23 + m * 0.38) % 1;
        const ang = -Math.PI * 0.85 + cycle * Math.PI * 1.25;
        const radius = 4.4 + m * 1.45;
        const x = 0.6 + Math.cos(ang) * radius;
        const z = 3.6 + Math.sin(ang) * 2.8;
        const vx = -Math.sin(ang) * radius;
        const vz = Math.cos(ang) * 2.8;
        const y = groundHeightAt(x, z);

        const nearCat = THREE.MathUtils.smoothstep(x, 1.2, 4.0);
        const scurrying = Math.abs(Math.sin(elapsed * 7.2 + m)) * 0.09;
        const startleHop = Math.sin(self.reactTimer * Math.PI * 2) * 0.34 * self.reactTimer;

        self.group.position.set(x, y + scurrying + Math.max(0, startleHop), z);
        self.cardMesh.rotation.z = -nearCat * 0.16 + Math.sin(elapsed * 6.0) * 0.04;
        orientFacingMovement(self, vx, vz, camPos);
      },
    });
  }

  // Bridegroom Mouse on Red Horse parading behind the tribute mice
  spawnCreature({
    id: 'z2_mouse_groom',
    spriteId: 'mouse_groom',
    reactionMessageVi: 'Chú Rể Chuột cưỡi ngựa hồng yên vàng rước dâu vòng quanh sân đình!',
    soundKind: 'mouse',
    height: 1.98,
    waveAmp: 0.03,
    partnerTag: 'mouse_wedding',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.25;
      const x = -2.2 + Math.cos(t) * 5.6;
      const z = 3.4 + Math.sin(t) * 3.8;
      const vx = -Math.sin(t) * 5.6;
      const vz = Math.cos(t) * 3.8;
      const y = groundHeightAt(x, z);
      const trot = Math.abs(Math.sin(elapsed * 5.8)) * 0.14;
      const rear = Math.sin(self.reactTimer * Math.PI) * 0.42;
      self.group.position.set(x, y + trot + rear, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 5.8) * 0.06;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  // ============================================================================
  // ZONE 3 (-104, -12): MỤC ĐỒNG CƯỠI TRÂU THỔI SÁO DẠO ĐỒNG LÚA
  // ============================================================================
  for (let b = 0; b < 2; b++) {
    spawnCreature({
      id: `z3_buffalo_flute_${b}`,
      spriteId: 'buffalo_flute',
      customTextureUrl: '/assets/dongho/separated/dh_040_chan_trau_sao.png',
      reactionMessageVi:
        'Chăn Trâu Thổi Sáo · Tiếng sáo trúc khoan thai vang khắp đồng lúa và lũy tre làng.',
      soundKind: 'flute',
      height: b === 0 ? 2.95 : 2.62,
      waveAmp: 0.028,
      partnerTag: 'pastoral_flute',
      behavior: (self, elapsed, _delta, camPos) => {
        const t = elapsed * (0.14 + b * 0.035) + b * Math.PI;
        const rx = b === 0 ? 8.2 : 5.4;
        const rz = b === 0 ? 6.6 : 4.6;
        const x = -104 + Math.cos(t) * rx;
        const z = -12 + Math.sin(t) * rz;
        const vx = -Math.sin(t) * rx;
        const vz = Math.cos(t) * rz;
        const y = groundHeightAt(x, z);
        const stride = Math.abs(Math.sin(elapsed * 2.8 + b)) * 0.08;
        self.group.position.set(x, y + stride + self.reactTimer * 0.25, z);
        self.cardMesh.rotation.z = Math.sin(elapsed * 2.8 + b) * 0.032;

        if (Math.sin(elapsed * 0.85 + b * 2.1) > 0.985 && self.ringProgress >= 0.95) {
          self.ringProgress = 0.0;
        }
        orientFacingMovement(self, vx, vz, camPos);
      },
    });
  }

  // ============================================================================
  // ZONE 4 (104, -12): ĐÀN CÁ CHÉP LÝ NGƯ VỌNG NGUYỆT & HOA SEN ĐÔNG HỒ
  // ============================================================================
  for (let f = 0; f < 5; f++) {
    const orbitR = 6.8 + f * 3.4;
    const speed = (f % 2 === 0 ? 1 : -1) * (0.25 + (f % 3) * 0.07);
    spawnCreature({
      id: `z4_sacred_carp_${f}`,
      spriteId: 'sacred_carp',
      reactionMessageVi:
        'Lý Ngư Vọng Nguyệt · Cá chép vẫy đuôi tung mình vượt sóng ngắm bóng trăng vàng!',
      soundKind: 'carp',
      height: 1.92 + (f % 2) * 0.34,
      waveAmp: 0.09,
      waveFreq: 3.4,
      overWater: true,
      partnerTag: 'sacred_carps',
      behavior: (self, elapsed, _delta, camPos) => {
        const ang = elapsed * speed + f * 1.25;
        const x = MOON_REFLECTION_CENTER.x + Math.cos(ang) * orbitR;
        const z = MOON_REFLECTION_CENTER.y + Math.sin(ang) * (orbitR * 0.86);
        const vx = -Math.sin(ang) * orbitR * speed;
        const vz = Math.cos(ang) * orbitR * 0.86 * speed;

        const leapCycle = (elapsed * 0.36 + f * 0.23) % 1;
        const naturalLeap =
          leapCycle < 0.22 ? Math.sin((leapCycle / 0.22) * Math.PI) * 1.35 : 0;
        const clickLeap = Math.sin(self.reactTimer * Math.PI) * 1.95;
        const leapY = Math.max(naturalLeap, clickLeap);

        if (leapCycle > 0.21 && leapCycle < 0.24 && self.ringProgress >= 0.85) {
          self.ringProgress = 0.0;
        }

        const swimBob = Math.sin(elapsed * 2.4 + f) * 0.13;
        self.group.position.set(x, WATER_LEVEL + 0.05 + swimBob + leapY, z);
        self.cardMesh.rotation.z =
          (leapY > 0.15 ? Math.cos((leapCycle / 0.22) * Math.PI) * 0.26 : 0) +
          Math.sin(elapsed * 3.0 + f) * 0.06;
        orientFacingMovement(self, vx, vz, camPos);
      },
    });
  }

  // 7 Floating Dong Ho Lotus Blooms bobbing around the expanded Moon Reflection
  for (let l = 0; l < 7; l++) {
    const lAng = (l / 7) * Math.PI * 2 + 0.35;
    const lR = 8.2 + (l % 3) * 5.2;
    const lx = MOON_REFLECTION_CENTER.x + Math.cos(lAng) * lR;
    const lz = MOON_REFLECTION_CENTER.y + Math.sin(lAng) * (lR * 0.9);
    spawnCreature({
      id: `z4_lotus_${l}`,
      spriteId: 'lotus_bloom',
      reactionMessageVi: 'Hoa Sen Đông Hồ nở rộ tỏa hương thơm ngát trên mặt hồ trăng.',
      soundKind: 'carp',
      height: 1.28 + (l % 2) * 0.28,
      waveAmp: 0.036,
      waveFreq: 1.9,
      overWater: true,
      behavior: (self, elapsed, _delta, camPos) => {
        const bob = Math.sin(elapsed * 1.6 + l * 1.3) * 0.08;
        const bloomPop = Math.sin(self.reactTimer * Math.PI) * 0.25;
        self.group.position.set(lx, WATER_LEVEL + 0.04 + bob + bloomPop, lz);
        self.cardMesh.rotation.z = Math.sin(elapsed * 1.1 + l) * 0.04;
        orientFacingMovement(self, 0, 0, camPos);
      },
    });
  }

  // ============================================================================
  // ZONE 5 (-66, -108): BỘ TỨ BÌNH TỐ NỮ (4 DISTINCT MUSICIANS FROM dh_013)
  // ============================================================================
  const toNuQuartet: { x: number; z: number; url: string; label: string }[] = [
    { x: -75.0, z: -109.2, url: '/assets/dongho/separated/dh_013_to_nu_1.png', label: 'Tố Nữ Thổi Sáo Trúc' },
    { x: -69.2, z: -106.4, url: '/assets/dongho/separated/dh_013_to_nu_2.png', label: 'Tố Nữ Gõ Sanh Tiền' },
    { x: -62.8, z: -106.4, url: '/assets/dongho/separated/dh_013_to_nu_3.png', label: 'Tố Nữ Cầm Quạt Vàng' },
    { x: -57.0, z: -109.2, url: '/assets/dongho/separated/dh_013_to_nu_4.png', label: 'Tố Nữ Gảy Đàn Nguyệt' },
  ];
  for (let t = 0; t < toNuQuartet.length; t++) {
    const tn = toNuQuartet[t];
    spawnCreature({
      id: `z5_to_nu_${t}`,
      spriteId: 'to_nu_lute',
      nameVi: tn.label,
      customTextureUrl: tn.url,
      reactionMessageVi:
        'Bộ Tứ Bình Tố Nữ · Bốn cô tố nữ áo dài tứ sắc hòa tấu sáo, sanh, quạt và đàn nguyệt.',
      soundKind: 'lute',
      height: 2.75,
      waveAmp: 0.022,
      partnerTag: 'to_nu_ensemble',
      behavior: (self, elapsed, _delta, camPos) => {
        const y = groundHeightAt(tn.x, tn.z);
        const gracefulSway = Math.sin(elapsed * 1.3 + t * 1.45) * 0.036;
        self.group.position.set(tn.x, y + Math.sin(self.reactTimer * Math.PI) * 0.22, tn.z);
        self.cardMesh.rotation.z = gracefulSway;
        if (Math.sin(elapsed * 0.9 + t * 2.2) > 0.988 && self.ringProgress >= 0.95) {
          self.ringProgress = 0.0;
        }
        orientFacingMovement(self, 0, 0, camPos);
      },
    });
  }

  // ============================================================================
  // ZONE 6 (62, -110): THÁNH GIÓNG NHỔ TRE & BÀ TRIỆU CƯỠI VOI TRẮNG (TÁCH GỐC)
  // ============================================================================
  spawnCreature({
    id: 'z6_thanh_giong',
    spriteId: 'thanh_giong',
    customTextureUrl: '/assets/dongho/separated/dh_058_thanh_giong.png',
    reactionMessageVi:
      'Thánh Gióng Đánh Giặc Ân · Ngựa sắt tung vó, gậy tre ngà vung cao giữ yên bờ cõi!',
    soundKind: 'hero',
    height: 3.65,
    waveAmp: 0.042,
    waveFreq: 3.0,
    partnerTag: 'epic_heroes',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.34;
      const x = 61.5 + Math.cos(t) * 9.2;
      const z = -108.5 + Math.sin(t) * 5.6;
      const vx = -Math.sin(t) * 9.2;
      const vz = Math.cos(t) * 5.6;
      const y = groundHeightAt(x, z);
      const gallop = Math.abs(Math.sin(elapsed * 6.5)) * 0.25;
      const heroicLeap = Math.sin(self.reactTimer * Math.PI) * 0.78;
      self.group.position.set(x, y + gallop + heroicLeap, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 6.5) * 0.075;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  spawnCreature({
    id: 'z6_ba_trieu',
    spriteId: 'ba_trieu_elephant',
    customTextureUrl: '/assets/dongho/separated/dh_006_ba_trieu_clean.png',
    reactionMessageVi:
      'Bà Triệu Cưỡi Voi (Tách gốc dh_006) · Dải lụa tung bay uy nghi tiến bước trên đỉnh sử thi.',
    soundKind: 'hero',
    height: 3.85,
    waveAmp: 0.034,
    waveFreq: 2.2,
    partnerTag: 'epic_heroes',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.18 + Math.PI;
      const x = 63.0 + Math.cos(t) * 6.8;
      const z = -111.0 + Math.sin(t) * 4.8;
      const vx = -Math.sin(t) * 6.8;
      const vz = Math.cos(t) * 4.8;
      const y = groundHeightAt(x, z);
      const heavyStep = Math.abs(Math.sin(elapsed * 2.6)) * 0.10;
      const salute = Math.sin(self.reactTimer * Math.PI) * 0.42;
      self.group.position.set(x, y + heavyStep + salute, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 2.6) * 0.038;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  // ============================================================================
  // EXPANDED LIVING FOLK TROOPS ACROSS ALL 6 BIOMES (1:1 QC CUTOUTS)
  // ============================================================================

  // --- ZONE 1 additions: Lợn Vàng Ăn Cây Ráy (dh_044) & Khỉ Đón Xuân (dh_050) ---
  spawnCreature({
    id: 'z1_taro_pig_gold',
    spriteId: 'taro_pig_gold',
    reactionMessageVi:
      'Lợn Ăn Cây Ráy (dh_044) · Chú lợn vàng xoáy âm dương thong thả gặm khóm ráy xanh bên sân cổ.',
    soundKind: 'pig',
    height: 1.55,
    waveAmp: 0.022,
    partnerTag: 'pig_family',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = -8.8;
      const z = 88.6;
      const y = groundHeightAt(x, z);
      const munch = Math.pow(Math.max(0, Math.sin(elapsed * 2.7)), 4) * 0.11;
      const reactJump = Math.sin(self.reactTimer * Math.PI) * 0.38;
      self.group.position.set(x, y + reactJump, z);
      self.cardMesh.rotation.z = -munch + Math.sin(elapsed * 1.4) * 0.03;
      orientFacingMovement(self, 1, 0, camPos);
    },
  });

  spawnCreature({
    id: 'z1_spring_monkey',
    spriteId: 'spring_monkey',
    reactionMessageVi:
      'Khỉ Đón Xuân (dh_050) · Chú khỉ tinh nghịch tung mình đón gió xuân bên cổng làng Đông Hồ!',
    soundKind: 'baby',
    height: 1.45,
    waveAmp: 0.032,
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.62;
      const x = 9.0 + Math.cos(t) * 2.2;
      const z = 89.4 + Math.sin(t) * 1.8;
      const vx = -Math.sin(t) * 2.2;
      const vz = Math.cos(t) * 1.8;
      const y = groundHeightAt(x, z);
      const springBound = Math.abs(Math.sin(elapsed * 4.4)) * 0.38;
      const reactFlip = Math.sin(self.reactTimer * Math.PI) * 0.66;
      self.group.position.set(x, y + springBound + reactFlip, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 4.4) * 0.14;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  // --- ZONE 2 additions: Hội Đấu Vật (dh_008), Múa Lân (dh_030), Thầy Đồ Cóc (dh_014), Hứng Dừa (dh_020) ---
  spawnCreature({
    id: 'z2_wrestlers_pair',
    spriteId: 'wrestlers_pair',
    customTextureUrl: '/assets/dongho/separated/dh_008_wrestlers_clean.png',
    reactionMessageVi:
      'Hội Đấu Vật (dh_008) · Hai đô vật đóng khố tranh tài quyết liệt giữa tiếng reo hò sân đình!',
    soundKind: 'hero',
    height: 2.15,
    waveAmp: 0.03,
    behavior: (self, elapsed, _delta, camPos) => {
      const x = -8.2 + Math.sin(elapsed * 1.1) * 0.85;
      const z = 7.6 + Math.cos(elapsed * 0.9) * 0.55;
      const y = groundHeightAt(x, z);
      const grapplePush = Math.sin(elapsed * 3.8) * 0.11;
      const lunge = Math.abs(Math.sin(elapsed * 3.8)) * 0.11 + Math.sin(self.reactTimer * Math.PI) * 0.42;
      self.group.position.set(x, y + lunge, z);
      self.cardMesh.rotation.z = grapplePush;
      orientFacingMovement(self, 0, 0, camPos);
    },
  });

  spawnCreature({
    id: 'z2_lion_dance_beast',
    spriteId: 'lion_dance_beast',
    reactionMessageVi:
      'Múa Lân Hội Làng (dh_030) · Kỳ lân tung mình nhảy múa đón điềm lành theo nhịp trống hội rộn rã!',
    soundKind: 'cat',
    height: 2.65,
    waveAmp: 0.044,
    waveFreq: 3.2,
    partnerTag: 'lion_dance',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.45;
      const x = 8.4 + Math.cos(t) * 2.8;
      const z = -3.4 + Math.sin(t) * 2.2;
      const vx = -Math.sin(t) * 2.8;
      const vz = Math.cos(t) * 2.2;
      const y = groundHeightAt(x, z);
      const danceLeap = Math.abs(Math.sin(elapsed * 3.6)) * 0.48;
      const reactSoar = Math.sin(self.reactTimer * Math.PI) * 0.85;
      self.group.position.set(x, y + 0.16 + danceLeap + reactSoar, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 3.6) * 0.15;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  spawnCreature({
    id: 'z2_festival_drummer',
    spriteId: 'festival_drummer',
    reactionMessageVi:
      'Trống Múa Lân (dh_030) · Cậu bé gõ trống tùng cheng dẫn nhịp cho Kỳ Lân múa quanh sân đình.',
    soundKind: 'hero',
    height: 1.75,
    waveAmp: 0.024,
    partnerTag: 'lion_dance',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = 12.0;
      const z = -1.2;
      const y = groundHeightAt(x, z);
      const beat = Math.abs(Math.sin(elapsed * 7.2)) * 0.11;
      const reactJump = Math.sin(self.reactTimer * Math.PI) * 0.34;
      self.group.position.set(x, y + beat + reactJump, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 7.2) * 0.07;
      if (Math.sin(elapsed * 1.8) > 0.99 && self.ringProgress >= 0.92) {
        self.ringProgress = 0.0;
      }
      orientFacingMovement(self, -1, 0, camPos);
    },
  });

  // Thầy Đồ Cóc interactive classroom vignette (Zone 2 west side)
  spawnCreature({
    id: 'z2_scholar_toad_desk',
    spriteId: 'scholar_toad_desk',
    reactionMessageVi:
      'Thầy Đồ Cóc (dh_014) · Cụ Cóc uy nghiêm giảng chữ Thánh Hiền cho đám học trò nhái giữa sân đình.',
    soundKind: 'baby',
    height: 2.02,
    waveAmp: 0.018,
    partnerTag: 'toad_school',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = -11.8;
      const z = -1.8;
      const y = groundHeightAt(x, z);
      const lectureNod = Math.sin(elapsed * 2.3) * 0.04;
      self.group.position.set(x, y + Math.sin(self.reactTimer * Math.PI) * 0.24, z);
      self.cardMesh.rotation.z = lectureNod;
      orientFacingMovement(self, 1, 0, camPos);
    },
  });

  spawnCreature({
    id: 'z2_student_toad_scroll',
    spriteId: 'student_toad_scroll',
    reactionMessageVi:
      'Học Trò Cóc Ôm Sách (dh_014) · Cóc trắng ôm cuộn sách đỏ vội vã dâng thầy chấm bài.',
    soundKind: 'mouse',
    height: 1.38,
    waveAmp: 0.024,
    partnerTag: 'toad_school',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = -8.4 + Math.sin(elapsed * 1.4) * 0.45;
      const z = -2.6;
      const y = groundHeightAt(x, z);
      const hop = Math.abs(Math.sin(elapsed * 3.8)) * 0.11 + Math.sin(self.reactTimer * Math.PI) * 0.38;
      self.group.position.set(x, y + hop, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 3.8) * 0.06;
      orientFacingMovement(self, -1, 0, camPos);
    },
  });

  spawnCreature({
    id: 'z2_student_toad_pair',
    spriteId: 'student_toad_pair',
    reactionMessageVi:
      'Học Trò Nhái & Cóc Con (dh_014) · Đôi học trò chăm chú lắng nghe thầy đồ giảng đạo lý dân gian.',
    soundKind: 'mouse',
    height: 1.38,
    waveAmp: 0.022,
    partnerTag: 'toad_school',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = -7.8;
      const z = 0.4;
      const y = groundHeightAt(x, z);
      const bounce = Math.abs(Math.sin(elapsed * 4.2 + 1.1)) * 0.09 + Math.sin(self.reactTimer * Math.PI) * 0.34;
      self.group.position.set(x, y + bounce, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 2.9 + 0.7) * 0.05;
      orientFacingMovement(self, -1, 0, camPos);
    },
  });

  // Hứng Dừa interactive family vignette (Zone 2 south-east courtyard)
  spawnCreature({
    id: 'z2_coconut_climber',
    spriteId: 'coconut_climber_tree',
    reactionMessageVi:
      'Hứng Dừa (dh_020) · Người cha trèo thoăn thoắt lên ngọn dừa hái trái chín ném xuống cho vợ con.',
    soundKind: 'baby',
    height: 4.45,
    waveAmp: 0.032,
    partnerTag: 'coconut_catch',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = 8.8;
      const z = 8.8;
      const y = groundHeightAt(x, z);
      const treeSway = Math.sin(elapsed * 1.9) * 0.045 + Math.sin(self.reactTimer * Math.PI * 3) * 0.06 * self.reactTimer;
      self.group.position.set(x, y, z);
      self.cardMesh.rotation.z = treeSway;
      orientFacingMovement(self, 1, 0, camPos);
    },
  });

  spawnCreature({
    id: 'z2_coconut_catcher_mom',
    spriteId: 'coconut_catcher_mom',
    reactionMessageVi:
      'Hứng Dừa (dh_020) · Người mẹ mặc yếm xanh tung váy đón dừa đầy duyên dáng và dí dỏm!',
    soundKind: 'baby',
    height: 2.12,
    waveAmp: 0.026,
    partnerTag: 'coconut_catch',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = 11.8 + Math.sin(elapsed * 1.9) * 0.45;
      const z = 9.2;
      const y = groundHeightAt(x, z);
      const catchHop = Math.sin(self.reactTimer * Math.PI) * 0.36 + Math.abs(Math.sin(elapsed * 2.5)) * 0.07;
      self.group.position.set(x, y + catchHop, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 1.9) * 0.06;
      orientFacingMovement(self, -1, 0, camPos);
    },
  });

  spawnCreature({
    id: 'z2_coconut_children',
    spriteId: 'coconut_children',
    reactionMessageVi:
      'Hứng Dừa (dh_020) · Hai em nhỏ reo hò thích thú dưới gốc dừa trĩu quả.',
    soundKind: 'baby',
    height: 1.38,
    waveAmp: 0.022,
    partnerTag: 'coconut_catch',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = 6.2;
      const z = 10.2;
      const y = groundHeightAt(x, z);
      const cheer = Math.abs(Math.sin(elapsed * 5.2)) * 0.13 + Math.sin(self.reactTimer * Math.PI) * 0.38;
      self.group.position.set(x, y + cheer, z);
      orientFacingMovement(self, 1, 0, camPos);
    },
  });

  // --- ZONE 3 addition: Mục Đồng Cưỡi Trâu Thả Diều (pre-extracted Tier C dh_021) ---
  spawnCreature({
    id: 'z3_buffalo_kite',
    spriteId: 'buffalo_kite',
    customTextureUrl: '/assets/dongho/separated/dh_021_muc_dong_dieu.png',
    reactionMessageVi:
      'Mục Đồng Thả Diều (Tách gốc dh_021) · Cậu bé nằm vắt vẻo lưng trâu thả cánh diều sáo no gió đồng quê.',
    soundKind: 'flute',
    height: 3.05,
    waveAmp: 0.034,
    partnerTag: 'pastoral_flute',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.13 + 1.8;
      const x = -104 + Math.cos(t) * 10.6;
      const z = -12 + Math.sin(t) * 8.2;
      const vx = -Math.sin(t) * 10.6;
      const vz = Math.cos(t) * 8.2;
      const y = groundHeightAt(x, z);
      const stride = Math.abs(Math.sin(elapsed * 2.5)) * 0.09;
      self.group.position.set(x, y + stride + self.reactTimer * 0.28, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 2.5) * 0.038;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  // --- ZONE 4 additions: Cụ Rùa Vàng & Vua Lê Lợi Trả Gươm Hồ Hoàn Kiếm (dh_001) ---
  spawnCreature({
    id: 'z4_golden_turtle',
    spriteId: 'golden_turtle',
    reactionMessageVi:
      'Cụ Rùa Vàng Hồ Gươm (dh_001) · Thần Kim Quy nổi lên giữa mặt hồ sen đón nhận thanh gươm báu Thuận Thiên.',
    soundKind: 'carp',
    height: 2.15,
    waveAmp: 0.042,
    waveFreq: 2.0,
    overWater: true,
    partnerTag: 'hoan_kiem',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = MOON_REFLECTION_CENTER.x - 4.8 + Math.sin(elapsed * 0.45) * 1.1;
      const z = MOON_REFLECTION_CENTER.y + 2.2 + Math.cos(elapsed * 0.35) * 0.8;
      const rise = Math.sin(elapsed * 1.4) * 0.15 + Math.sin(self.reactTimer * Math.PI) * 0.62;
      self.group.position.set(x, WATER_LEVEL + 0.04 + rise, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 1.2) * 0.04;
      if (Math.sin(elapsed * 0.7) > 0.985 && self.ringProgress >= 0.92) {
        self.ringProgress = 0.0;
      }
      orientFacingMovement(self, 1, 0, camPos);
    },
  });

  spawnCreature({
    id: 'z4_king_le_loi_boat',
    spriteId: 'king_le_loi_boat',
    customTextureUrl: '/assets/dongho/separated/dh_001_royal_dragon_boat.png',
    reactionMessageVi:
      'Vua Lê Lợi Trả Gươm (dh_001) · Đức Vua đứng trên thuyền rồng son thiếp vàng trao trả bảo kiếm cầu thái bình.',
    soundKind: 'hero',
    height: 3.35,
    waveAmp: 0.036,
    waveFreq: 1.7,
    overWater: true,
    partnerTag: 'hoan_kiem',
    behavior: (self, elapsed, _delta, camPos) => {
      const x = MOON_REFLECTION_CENTER.x + 4.2 + Math.cos(elapsed * 0.38) * 0.9;
      const z = MOON_REFLECTION_CENTER.y + 1.8 + Math.sin(elapsed * 0.32) * 0.7;
      const rock = Math.sin(elapsed * 1.55) * 0.042;
      const bob = Math.sin(elapsed * 1.55 + 0.6) * 0.11 + Math.sin(self.reactTimer * Math.PI) * 0.32;
      self.group.position.set(x, WATER_LEVEL + 0.08 + bob, z);
      self.cardMesh.rotation.z = rock;
      orientFacingMovement(self, -1, 0, camPos);
    },
  });

  // --- ZONE 5 addition: Đôi Chim Công Thiên Hạ Thái Bình (dh_041) ---
  for (let p = 0; p < 2; p++) {
    const px = p === 0 ? -75.0 : -57.0;
    const pz = -104.0;
    spawnCreature({
      id: `z5_peacock_${p}`,
      spriteId: 'peacock_royal',
      reactionMessageVi:
        'Chim Công Thiên Hạ Thái Bình (dh_041) · Khổng tước xòe đuôi ngũ sắc dạo bước giữa vườn Tứ Bình.',
      soundKind: 'lute',
      height: 2.25,
      waveAmp: 0.034,
      partnerTag: 'to_nu_ensemble',
      behavior: (self, elapsed, _delta, camPos) => {
        const t = elapsed * 0.30 + p * Math.PI;
        const x = px + Math.cos(t) * 2.1;
        const z = pz + Math.sin(t) * 1.6;
        const vx = -Math.sin(t) * 2.1;
        const vz = Math.cos(t) * 1.6;
        const y = groundHeightAt(x, z);
        const strut = Math.abs(Math.sin(elapsed * 3.1 + p)) * 0.08 + Math.sin(self.reactTimer * Math.PI) * 0.42;
        self.group.position.set(x, y + strut, z);
        self.cardMesh.rotation.z = Math.sin(elapsed * 2.1 + p) * 0.055;
        orientFacingMovement(self, vx, vz, camPos);
      },
    });
  }

  // --- ZONE 6 additions: Hai Bà Trưng Cưỡi Voi Chiến (dh_028) ---
  spawnCreature({
    id: 'z6_trung_trac',
    spriteId: 'trung_trac_elephant',
    reactionMessageVi:
      'Bà Trưng Trắc (dh_028) · Cờ nghĩa phấp phới trên lưng voi vàng, vung gươm hiệu triệu trăm họ!',
    soundKind: 'hero',
    height: 3.65,
    waveAmp: 0.036,
    partnerTag: 'epic_heroes',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.20 + 0.6;
      const x = 62.0 + Math.cos(t) * 11.2;
      const z = -109.5 + Math.sin(t) * 7.2;
      const vx = -Math.sin(t) * 11.2;
      const vz = Math.cos(t) * 7.2;
      const y = groundHeightAt(x, z);
      const march = Math.abs(Math.sin(elapsed * 2.9)) * 0.13 + Math.sin(self.reactTimer * Math.PI) * 0.52;
      self.group.position.set(x, y + march, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 2.9) * 0.04;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  spawnCreature({
    id: 'z6_trung_nhi',
    spriteId: 'trung_nhi_elephant',
    reactionMessageVi:
      'Bà Trưng Nhị (dh_028) · Cưỡi voi ô ngà trắng song hành cùng chị mở cõi sử thi Lạc Việt!',
    soundKind: 'hero',
    height: 3.65,
    waveAmp: 0.036,
    partnerTag: 'epic_heroes',
    behavior: (self, elapsed, _delta, camPos) => {
      const t = elapsed * 0.20 + 0.25;
      const x = 62.0 + Math.cos(t) * 8.0;
      const z = -109.5 + Math.sin(t) * 5.2;
      const vx = -Math.sin(t) * 8.0;
      const vz = Math.cos(t) * 5.2;
      const y = groundHeightAt(x, z);
      const march = Math.abs(Math.sin(elapsed * 2.9 + 0.8)) * 0.13 + Math.sin(self.reactTimer * Math.PI) * 0.52;
      self.group.position.set(x, y + march, z);
      self.cardMesh.rotation.z = Math.sin(elapsed * 2.9 + 0.8) * 0.04;
      orientFacingMovement(self, vx, vz, camPos);
    },
  });

  // Main per-frame living animation + carved ink ripple update (zero allocations)
  const update = (elapsed: number, delta: number, cameraPos: THREE.Vector3) => {
    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (c.reactTimer > 0) {
        c.reactTimer = Math.max(0, c.reactTimer - delta * 1.15);
      }

      c.updateBehavior(elapsed, delta, cameraPos);

      if (Math.abs(c.currentScale - c.targetScale) > 0.0005) {
        c.currentScale = THREE.MathUtils.damp(c.currentScale, c.targetScale, 8.5, delta);
        c.group.scale.setScalar(c.currentScale);
      }

      if (c.ringProgress < 1.0) {
        c.ringProgress = Math.min(1.0, c.ringProgress + delta * 0.95);
        const s = 0.8 + c.ringProgress * 4.2;
        c.ringMesh.scale.set(s, s, 1);
        c.ringMat.uniforms.uOpacity.value = (1 - c.ringProgress) * 0.78;
      } else {
        c.ringMat.uniforms.uOpacity.value = 0;
      }
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    disposeCreatureSpriteCache();
  };

  return {
    creaturesGroup,
    creatures,
    clickableMeshes,
    update,
    dispose,
  };
}
