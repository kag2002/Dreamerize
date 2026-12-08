import * as THREE from 'three';
import { PbrTextureSet } from '../textures/pbrTextures';

export const starryGroundVertexShader = /* glsl */ `
  #include <fog_pars_vertex>

  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);

    vec4 mvPosition = viewMatrix * worldPos;
    gl_Position = projectionMatrix * mvPosition;

    #include <fog_vertex>
  }
`;

export const starryGroundFragmentShader = /* glsl */ `
  #include <fog_pars_fragment>

  uniform float uTime;
  uniform vec3 uMoonDirection;
  #ifdef USE_DETAIL_TEX
  uniform sampler2D uDetailTex;
  #endif
  #ifdef USE_COBBLE_PBR
  uniform sampler2D uCobbleMap;
  uniform sampler2D uCobbleNormalMap;
  uniform sampler2D uCobbleRoughnessMap;
  #endif

  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;

  float gHash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 41.23);
    return fract(p.x * p.y);
  }

  float gNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x),
      mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float gFbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * gNoise(p);
      p = p * 2.04 + vec2(11.3, 19.7);
      a *= 0.45;
    }
    return v;
  }

  float roadCenterAtZ(float z) {
    return sin(z * 0.07 + 0.6) * 6.0 + (1.0 - smoothstep(-55.0, -25.0, z)) * 5.0;
  }

  float distSeg(vec2 p, vec2 a, vec2 b) {
    vec2 ba = b - a;
    float denom = max(dot(ba, ba), 0.0001);
    float t = clamp(dot(p - a, ba) / denom, 0.0, 1.0);
    return length(p - (a + ba * t));
  }

  float organicPatchMask(vec2 p, vec2 center, vec2 radii, float angle, float warpAmp) {
    float c = cos(angle);
    float s = sin(angle);
    vec2 d = p - center;
    vec2 r = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
    float warp = (gFbm(p * 0.042 + center * 0.013) - 0.5) * warpAmp + (gNoise(p * 0.14) - 0.5) * (warpAmp * 0.35);
    float dist = length(r / radii) + warp;
    return 1.0 - smoothstep(0.55, 1.18, dist);
  }

  // Polygonal/rectilinear Provençal agricultural parcel mask with FBM-feathered edges (zero concentric circles!)
  float parcelPatchMask(vec2 p, vec2 center, vec2 halfExt, float angle, float warpAmp) {
    float c = cos(angle);
    float s = sin(angle);
    vec2 d = p - center;
    vec2 r = abs(vec2(d.x * c - d.y * s, d.x * s + d.y * c)) / halfExt;
    float warp = (gFbm(p * 0.048 + center * 0.017) - 0.5) * warpAmp + (gNoise(p * 0.16) - 0.5) * (warpAmp * 0.32);
    float boxDist = max(r.x, r.y) + warp;
    return 1.0 - smoothstep(0.62, 1.12, boxDist);
  }

  // Multi-scale soil, pebble & turf micro-relief height for crisp per-pixel normal perturbation
  float soilReliefHeight(vec2 p) {
    float h = gFbm(p * 1.45) * 0.46;
    h += gNoise(p * 4.8 + vec2(2.3, -1.7)) * 0.28;
    h += gNoise(p * 13.5 + vec2(-5.1, 6.4)) * 0.16;
    h += gNoise(p * 32.0) * 0.10;
    return h;
  }

  void main() {
    vec2 p = vWorldPosition.xz;
    vec3 geomN = normalize(vWorldNormal);
    vec3 L = normalize(uMoonDirection);
    vec3 V = normalize(cameraPosition - vWorldPosition);

    float camDist = length(vWorldPosition - cameraPosition);
    float nearStroke = 1.0 - smoothstep(38.0, 150.0, camDist);
    float microFade = 1.0 - smoothstep(45.0, 145.0, camDist);
    float cobbleFade = 1.0 - smoothstep(54.0, 148.0, camDist);
    float radialDist = length(p);

    // Perturb terrain normal per-pixel so soil, turf, pebbles & rock strata catch moonlight crisply (zero plastic blur!)
    float eps = 0.070;
    float hC = soilReliefHeight(p);
    float hX = soilReliefHeight(p + vec2(eps, 0.0));
    float hZ = soilReliefHeight(p + vec2(0.0, eps));
    vec3 microN = normalize(geomN + vec3((hC - hX) * 3.4, 0.0, (hC - hZ) * 3.4) * (0.32 + 0.68 * microFade));
    vec3 N = microN;

    // Tactile 256x256 PBR soil/turf/straw micro-grain modulation
    float detailGrain = 1.0;
    #ifdef USE_DETAIL_TEX
    vec3 d1 = texture2D(uDetailTex, p * 0.42).rgb;
    vec3 d2 = texture2D(uDetailTex, p * 0.13 + vec2(0.31, 0.67)).rgb;
    float texLum = dot(mix(d1, d2, 0.45), vec3(0.333));
    float rawGrain = mix(0.66, 1.34, texLum);
    detailGrain = mix(1.0, rawGrain, 0.40 + 0.60 * nearStroke);
    #endif

    // Multi-scale Provençal garrigue, loam, moss & straw/leaf litter
    float macroFbm = gFbm(p * 0.032 + vec2(2.4, -1.7));
    float midFbm = gFbm(p * 0.115 + vec2(-5.3, 4.1));
    float fineFbm = gNoise(p * 0.45 + vec2(1.9, 6.2));
    float microTuft = hC;
    float litterSpeck = smoothstep(0.68, 0.92, gNoise(p * 9.5 + vec2(3.1, 7.2)) * 0.55 + gNoise(p * 24.0) * 0.45);
    float pebbleMask = smoothstep(0.72, 0.94, gNoise(p * 7.2 - vec2(4.7, 1.9)) * 0.6 + gNoise(p * 19.0) * 0.4);

    vec2 flowDir = normalize(vec2(0.75 + 0.25 * sin(p.y * 0.04), 0.55 + 0.25 * cos(p.x * 0.04)));
    vec2 flowPerp = vec2(-flowDir.y, flowDir.x);
    vec2 flowUv = vec2(dot(p, flowDir), dot(p, flowPerp));
    float subtleBrush = gNoise(vec2(flowUv.x * 0.65, flowUv.y * 1.45) + macroFbm * 2.2);

    // Calibrated linear-RGB Provençal nocturnal meadow, rich dark humus loam & limestone palette
    vec3 deepValleySoil = vec3(0.005, 0.009, 0.012);
    vec3 prussianTurf = vec3(0.007, 0.025, 0.024);
    vec3 viridianMeadow = vec3(0.013, 0.048, 0.026);
    vec3 sageGarrigue = vec3(0.024, 0.044, 0.028);
    vec3 leafStrawLitter = vec3(0.044, 0.036, 0.014);
    vec3 limestoneRock = vec3(0.052, 0.074, 0.115);
    vec3 moonFillTint = vec3(0.024, 0.058, 0.155);

    float moonDiff = clamp(dot(N, L) * 0.72 + 0.28, 0.0, 1.0);
    float hemiMix = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 hemiBounce = mix(vec3(0.004, 0.008, 0.022), vec3(0.010, 0.024, 0.068), hemiMix);
    float crestRim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0) * (0.35 + 0.65 * moonDiff);
    float elevBlend = clamp((vWorldPosition.y + 1.5) / 5.5, 0.0, 1.0);
    float slopeSteepness = clamp(1.0 - geomN.y, 0.0, 1.0);

    vec3 meadowColor = mix(prussianTurf, viridianMeadow, smoothstep(0.22, 0.78, macroFbm * 0.65 + midFbm * 0.35));
    meadowColor = mix(meadowColor, deepValleySoil, (1.0 - smoothstep(0.14, 0.60, fineFbm)) * 0.62);
    meadowColor = mix(meadowColor, sageGarrigue, smoothstep(0.45, 0.85, subtleBrush) * (0.32 + 0.24 * elevBlend));

    // Fine dark-loam, clover turf, dry leaf/straw litter & limestone grit under foreground & mid-vista grass
    float rootStubble = smoothstep(0.26, 0.76, microTuft);
    vec3 darkLoam = vec3(0.004, 0.008, 0.011);
    vec3 emeraldClover = vec3(0.010, 0.046, 0.022) * (0.72 + 0.42 * moonDiff);
    vec3 turfMicro = mix(darkLoam, emeraldClover, rootStubble);
    turfMicro = mix(turfMicro, leafStrawLitter * (0.68 + 0.52 * moonDiff), litterSpeck * 0.58);
    turfMicro = mix(turfMicro, limestoneRock * (0.62 + 0.55 * moonDiff), pebbleMask * 0.44);
    meadowColor = mix(meadowColor, turfMicro, 0.44 + nearStroke * 0.46);

    // Exposed Provençal limestone rock strata on steeper hillside slopes & outer ridges
    float rockStrata = gFbm(vec2(p.x * 0.09, p.y * 0.09 + vWorldPosition.y * 0.35));
    float rockMask = smoothstep(0.06, 0.26, slopeSteepness + (rockStrata - 0.5) * 0.12);
    vec3 rockLit = limestoneRock * (0.68 + 0.72 * moonDiff) * (0.76 + 0.48 * rockStrata);
    meadowColor = mix(meadowColor, rockLit, clamp(rockMask, 0.0, 0.90));

    meadowColor += hemiBounce * (0.10 + 0.08 * subtleBrush);
    meadowColor += moonFillTint * (moonDiff * 0.030 + crestRim * 0.040);
    meadowColor *= detailGrain;

    // Noise-feathered Provençal golden-ochre wheat & warm garrigue patchwork (polygonal farm parcels, zero concentric rings!)
    float wWest = parcelPatchMask(p, vec2(-34.0, -36.0), vec2(21.0, 22.0), 0.34, 0.38);
    float wOuterWest = parcelPatchMask(p, vec2(-76.0, -24.0), vec2(32.0, 34.0), -0.24, 0.42);
    float wNW = parcelPatchMask(p, vec2(-64.0, -62.0), vec2(30.0, 26.0), 0.48, 0.42);
    float wSW = parcelPatchMask(p, vec2(-68.0, 32.0), vec2(30.0, 28.0), -0.38, 0.42);
    float wEast = parcelPatchMask(p, vec2(35.0, -34.0), vec2(19.0, 22.0), -0.30, 0.38);
    float wEastFront = parcelPatchMask(p, vec2(36.0, -2.0), vec2(15.0, 14.0), 0.22, 0.36);
    float wOuterEast = parcelPatchMask(p, vec2(76.0, -18.0), vec2(32.0, 34.0), 0.28, 0.42);
    float wNE = parcelPatchMask(p, vec2(64.0, -60.0), vec2(30.0, 26.0), -0.44, 0.42);
    float wSE = parcelPatchMask(p, vec2(68.0, 30.0), vec2(30.0, 28.0), 0.36, 0.42);
    float wSouthW = parcelPatchMask(p, vec2(-32.0, 44.0), vec2(22.0, 20.0), 0.40, 0.40);
    float wSouthE = parcelPatchMask(p, vec2(34.0, 44.0), vec2(22.0, 20.0), -0.34, 0.40);
    float wValley = parcelPatchMask(p, vec2(0.0, -76.0), vec2(64.0, 22.0), 0.08, 0.44);
    float wFarNorthW = parcelPatchMask(p, vec2(-42.0, -96.0), vec2(28.0, 18.0), 0.28, 0.44);
    float wFarNorthE = parcelPatchMask(p, vec2(42.0, -96.0), vec2(28.0, 18.0), -0.26, 0.44);
    float slopeFade = 1.0 - smoothstep(0.08, 0.28, slopeSteepness);
    float fieldNoiseBreak = smoothstep(0.16, 0.72, gFbm(p * 0.036 + vec2(4.2, -3.1)));
    float fieldMask = clamp(
      max(
        max(max(wWest, wOuterWest), max(wNW, wSW)),
        max(
          max(max(wEast, wEastFront), max(wOuterEast, wNE)),
          max(max(wSE, wValley), max(max(wSouthW, wSouthE), max(wFarNorthW, wFarNorthE)))
        )
      ) * (0.52 + 0.62 * fieldNoiseBreak) * (0.25 + 0.75 * slopeFade),
      0.0,
      1.0
    );

    if (fieldMask > 0.01) {
      float parcelAngle = floor(gFbm(p * 0.018 + vec2(1.7, 5.3)) * 4.0) * 0.58 + 0.35;
      vec2 furrowDir = vec2(cos(parcelAngle), sin(parcelAngle));
      float furrowWave = sin(dot(p, furrowDir) * 2.0 + sin(p.x * 0.08 + p.y * 0.06) * 1.5 + gNoise(p * 0.18) * 1.4);
      float rawRidge = smoothstep(-0.65, 0.75, furrowWave);
      float furrowRidge = mix(0.55, rawRidge, nearStroke);
      float strawStroke = smoothstep(0.2, 0.85, gNoise(vec2(dot(p, furrowDir) * 1.8, dot(p, vec2(-furrowDir.y, furrowDir.x)) * 0.7)));
      vec3 furrowShadow = vec3(0.012, 0.018, 0.020);
      vec3 furrowGold = vec3(0.088, 0.062, 0.016);
      vec3 furrowOlive = vec3(0.022, 0.044, 0.024);
      vec3 fieldCol = mix(furrowShadow, mix(furrowOlive, furrowGold, strawStroke * 0.66 + 0.22), furrowRidge);
      fieldCol *= detailGrain * (0.78 + 0.38 * moonDiff);
      fieldCol += moonFillTint * crestRim * 0.04;
      meadowColor = mix(meadowColor, fieldCol, fieldMask * 0.72 * (1.0 - rockMask * 0.7));
    }

    // Irregular painterly Provençal lavender pockets tucked along dry-stone walls & meadows (zero crescent ribbons!)
    float lavBand1 = organicPatchMask(p, vec2(10.5, 22.0), vec2(7.0, 9.0), -0.42, 0.62);
    float lavBand2 = organicPatchMask(p, vec2(-18.5, 7.5), vec2(9.5, 8.5), 0.48, 0.64);
    float lavBand3 = organicPatchMask(p, vec2(-29.0, 19.0), vec2(8.5, 7.5), -0.35, 0.60);
    float lavBand4 = organicPatchMask(p, vec2(31.0, 16.0), vec2(8.5, 7.5), 0.32, 0.62);
    float lavBand5 = organicPatchMask(p, vec2(-56.0, 18.0), vec2(14.0, 12.0), -0.22, 0.58);
    float lavBand6 = organicPatchMask(p, vec2(58.0, 18.0), vec2(14.0, 12.0), 0.24, 0.58);
    float lavClumpNoise = smoothstep(0.28, 0.78, gFbm(p * 0.11 + vec2(3.4, -2.1)));
    float lavMask = clamp(max(max(max(lavBand1, lavBand2), max(lavBand3, lavBand4)), max(lavBand5, lavBand6)) * (0.40 + 0.72 * lavClumpNoise) * (1.0 - fieldMask * 0.72), 0.0, 1.0);
    if (lavMask > 0.01) {
      float clumpWave = gFbm(p * 0.28 + vec2(1.4, -2.7));
      float lavRow = smoothstep(0.32, 0.74, clumpWave * 0.68 + gNoise(p * 0.65) * 0.32);
      vec3 lavSoil = vec3(0.008, 0.016, 0.020);
      vec3 lavBloom = mix(vec3(0.018, 0.014, 0.068), vec3(0.032, 0.024, 0.096), subtleBrush);
      vec3 lavCol = mix(lavSoil, lavBloom, lavRow) * detailGrain * (0.82 + 0.32 * moonDiff);
      meadowColor = mix(meadowColor, lavCol, lavMask * 0.68 * (1.0 - rockMask * 0.6));
    }

    // Wet slate canal bed & damp mossy stone border along the winding Rhone/village stream
    float streamCenterX = 15.5 + 3.5 * sin(p.y * 0.065 + 0.5) + (1.0 - smoothstep(-60.0, -20.0, p.y)) * 5.0;
    float distToStream = abs(p.x - streamCenterX);
    float canalBedMask = 1.0 - smoothstep(2.15, 2.75, distToStream);
    float bankMask = (1.0 - smoothstep(2.65, 4.4, distToStream)) * (1.0 - canalBedMask);
    meadowColor = mix(meadowColor, vec3(0.004, 0.010, 0.024), canalBedMask * 0.92);
    meadowColor = mix(meadowColor, vec3(0.006, 0.024, 0.038), bankMask * 0.72);

    // Eastern moulin cobblestone courtyard apron & curved hillside footpath
    float dMoulin = length(p - vec2(32.5, -10.5));
    float moulinApron = 1.0 - smoothstep(3.8, 5.6, dMoulin);
    vec2 mStart = vec2(19.6, 4.0);
    vec2 mEnd = vec2(32.5, -10.5);
    vec2 mBa = mEnd - mStart;
    float mT = clamp(dot(p - mStart, mBa) / max(dot(mBa, mBa), 0.001), 0.0, 1.0);
    vec2 mCurvePt = mStart + mBa * mT + vec2(-0.74, -0.67) * sin(mT * 3.14159) * 1.45;
    float moulinPathMask = 1.0 - smoothstep(0.95, 1.75, length(p - mCurvePt));

    // Winding beaten dirt & stone-gravel footpaths linking outer W/NW/NE/E cottages & bories to village & carriage lane
    float outerDirtDist = min(
      min(
        min(distSeg(p, vec2(-27.0, -35.5), vec2(-56.0, -22.0)), distSeg(p, vec2(-56.0, -22.0), vec2(-64.0, -38.0))),
        min(distSeg(p, vec2(-56.0, -22.0), vec2(-68.0, -4.0)), distSeg(p, vec2(-68.0, -4.0), vec2(-58.0, 12.0)))
      ),
      min(
        min(distSeg(p, vec2(-58.0, 12.0), vec2(-32.0, 12.0)), distSeg(p, vec2(-32.0, 12.0), vec2(-13.5, 25.0))),
        min(
          min(distSeg(p, vec2(-13.5, 25.0), vec2(roadCenterAtZ(25.0), 25.0)), distSeg(p, vec2(-13.5, -45.2), vec2(-40.0, -60.5))),
          min(distSeg(p, vec2(-64.0, -38.0), vec2(-40.0, -60.5)), distSeg(p, vec2(-40.0, -60.5), vec2(-34.0, -78.0)))
        )
      )
    );
    float outerEastDirt = min(
      min(
        min(distSeg(p, vec2(26.5, -35.5), vec2(56.0, -24.0)), distSeg(p, vec2(56.0, -24.0), vec2(64.0, -40.0))),
        min(distSeg(p, vec2(32.5, -10.5), vec2(68.0, -6.0)), distSeg(p, vec2(68.0, -6.0), vec2(56.0, 14.0)))
      ),
      min(
        min(distSeg(p, vec2(56.0, 14.0), vec2(27.5, 22.0)), distSeg(p, vec2(27.5, 22.0), vec2(roadCenterAtZ(22.0), 22.0))),
        min(
          min(distSeg(p, vec2(24.5, -46.0), vec2(40.5, -59.5)), distSeg(p, vec2(64.0, -40.0), vec2(40.5, -59.5))),
          min(distSeg(p, vec2(38.0, -36.0), vec2(56.0, -24.0)), distSeg(p, vec2(40.5, -59.5), vec2(36.0, -77.5)))
        )
      )
    );
    float dirtLaneDist = min(outerDirtDist, outerEastDirt) + (gNoise(p * 0.22) - 0.5) * 0.55;
    float dirtLaneMask = 1.0 - smoothstep(0.95, 1.95, dirtLaneDist);
    vec3 dirtLaneCol = mix(vec3(0.032, 0.036, 0.044), vec3(0.068, 0.076, 0.105), (0.35 + 0.65 * moonDiff) * (0.75 + 0.25 * pebbleMask)) * detailGrain;
    meadowColor = mix(meadowColor, dirtLaneCol, dirtLaneMask * 0.90);

    // Winding cobblestone country path extending gently toward the village (-Z) and behind spawn (+Z)
    float pathCenterX = roadCenterAtZ(p.y);
    float distToPath = abs(p.x - pathCenterX);
    float pathWidth = 1.92 + sin(p.y * 0.25) * 0.32;
    float pathMask = 1.0 - smoothstep(pathWidth * 0.62, pathWidth + 0.85, distToPath);

    // Cross-town cobblestone carriage boulevard ellipse: center (0, -35.5), rx = 27.0, rz = 4.2
    vec2 ep = vec2(p.x / 27.0, (p.y + 35.5) / 4.2);
    float epLen = max(length(ep), 0.0001);
    float epGradLen = max(length(vec2(ep.x / 27.0, ep.y / 4.2)), 0.0001);
    float distToCarriageLane = abs(epLen - 1.0) / epGradLen;
    float laneMask = 1.0 - smoothstep(1.45, 2.35, distToCarriageLane);

    // Extended cobblestone town plaza apron reaching under the Café Terrace corner
    float plazaX = smoothstep(-17.4, -15.6, p.x) * (1.0 - smoothstep(9.8, 11.6, p.x));
    float plazaZ = (1.0 - smoothstep(-17.6, -16.4, p.y)) * smoothstep(-32.6, -30.8, p.y);
    float plazaMask = plazaX * plazaZ;

    // Saint-Rémy Church cobblestone forecourt connecting the Gothic portal south to the carriage lane
    float churchCourtX = smoothstep(3.2, 4.6, p.x) * (1.0 - smoothstep(13.4, 14.8, p.x));
    float churchCourtZ = smoothstep(-58.2, -56.6, p.y) * (1.0 - smoothstep(-39.6, -38.0, p.y));
    float churchCourtMask = churchCourtX * churchCourtZ;

    float roadMask = clamp(max(max(pathMask, laneMask), max(max(plazaMask, churchCourtMask), max(moulinApron, moulinPathMask))), 0.0, 1.0);
    float curbEdge = clamp(
      smoothstep(pathWidth * 0.55, pathWidth, distToPath) * (1.0 - smoothstep(pathWidth, pathWidth + 0.75, distToPath)) +
      smoothstep(1.3, 1.9, distToCarriageLane) * (1.0 - smoothstep(1.9, 2.6, distToCarriageLane)) * 0.75,
      0.0, 1.0
    );

    vec3 cobbleNormal = N;
    float cobbleRoughness = 0.56;
    float cobbleCrown = 0.65;
    vec3 pathStone;
    float puddleNoise = gNoise(p * 0.28 + vec2(2.3, -4.1)) * 0.62 + gNoise(p * 0.74) * 0.38;
    float wetPuddle = smoothstep(0.50, 0.76, puddleNoise) * roadMask;
    #ifdef USE_COBBLE_PBR
    vec2 cobbleUv = p * 0.72;
    vec2 cobbleMacroUv = p * 0.16 + vec2(0.37, 0.21);
    vec3 texCobbleFine = texture2D(uCobbleMap, cobbleUv).rgb;
    vec3 texCobbleMacro = texture2D(uCobbleMap, cobbleMacroUv).rgb;
    vec3 texCobbleCol = mix(texCobbleFine, texCobbleMacro, 0.20);
    vec3 texCobbleN = texture2D(uCobbleNormalMap, cobbleUv).xyz * 2.0 - 1.0;
    float texCobbleR = texture2D(uCobbleRoughnessMap, cobbleUv).r;
    float normalAmt = mix(1.55, 0.22, wetPuddle) * cobbleFade;
    cobbleNormal = normalize(geomN + vec3(texCobbleN.x * normalAmt, 0.0, texCobbleN.y * normalAmt));
    cobbleRoughness = mix(mix(0.46, texCobbleR * 0.68, cobbleFade), 0.06 + texCobbleR * 0.10, wetPuddle);
    float cobbleMoonDiff = clamp(dot(cobbleNormal, L) * 0.80 + 0.20, 0.0, 1.0);
    float texCobbleLum = dot(texCobbleFine, vec3(0.30, 0.59, 0.11));
    cobbleCrown = mix(0.65, smoothstep(0.18, 0.68, texCobbleLum) * (1.0 - texCobbleR * 0.36), cobbleFade);
    float cobbleCreviceAO = mix(0.32, 1.12, cobbleCrown);
    vec3 cobbleTint = mix(vec3(0.036, 0.058, 0.132), vec3(0.108, 0.162, 0.295), cobbleMoonDiff);
    pathStone = texCobbleCol * cobbleTint * cobbleCreviceAO * mix(0.84, 1.20, detailGrain) * mix(1.0, 0.64, wetPuddle);
    #else
    float cobble = mix(0.56, gNoise(p * 2.35), cobbleFade);
    float stoneCrevice = mix(0.75, smoothstep(0.24, 0.66, gNoise(p * 4.2)), cobbleFade);
    cobbleCrown = cobble * stoneCrevice;
    pathStone = mix(vec3(0.020, 0.036, 0.088), vec3(0.078, 0.120, 0.232), cobbleCrown);
    pathStone *= mix(0.88, 1.14, detailGrain) * mix(1.0, 0.64, wetPuddle);
    pathStone += vec3(0.036, 0.048, 0.088) * smoothstep(0.54, 0.88, cobble) * moonDiff;
    #endif

    // Moonlit rim & specular sheen on damp cobblestone crowns + mirror puddles
    vec3 H_moon = normalize(L + V);
    vec3 R_cobble = reflect(-V, cobbleNormal);
    float cobbleGloss = clamp(1.0 - cobbleRoughness, 0.18, 0.96);
    float cobbleSpec = pow(max(dot(cobbleNormal, H_moon), 0.0001), mix(20.0, 140.0, cobbleGloss));
    float cobbleFresnel = pow(max(1.0 - max(dot(cobbleNormal, V), 0.0), 0.0001), 3.0);
    vec3 skyMirrorTint = mix(vec3(0.024, 0.058, 0.165), vec3(0.072, 0.145, 0.320), clamp(R_cobble.y, 0.0, 1.0));
    pathStone += moonFillTint * cobbleSpec * (0.45 + 0.80 * wetPuddle) * cobbleFade * (0.40 + 0.60 * cobbleCrown);
    pathStone += skyMirrorTint * cobbleFresnel * (0.16 + 0.36 * wetPuddle) * cobbleFade;

    vec3 borderMoss = mix(vec3(0.008, 0.036, 0.032), vec3(0.026, 0.054, 0.105), smoothstep(0.45, 0.82, gNoise(p * 8.6)));

    vec3 groundCol = mix(meadowColor, pathStone, roadMask * 0.95);
    groundCol = mix(groundCol, borderMoss, curbEdge * (1.0 - roadMask * 0.72) * 0.62);

    // Grounded Contact AO along road curbs, canal quay walls, dry-stone walls, cypresses, cottages, carts & bories
    float contactAO = 1.0;
    contactAO *= mix(1.0, 0.56, curbEdge);
    contactAO *= mix(0.44, 1.0, smoothstep(0.15, 1.25, abs(distToStream - 2.68)));
    contactAO *= mix(0.38, 1.0, smoothstep(1.2, 4.4, length(p - vec2(-19.0, -14.5))));
    contactAO *= mix(0.46, 1.0, smoothstep(0.9, 3.2, length(p - vec2(-34.5, -5.5))));
    contactAO *= mix(0.44, 1.0, smoothstep(3.2, 8.2, length(p - vec2(9.0, -51.0))));
    contactAO *= mix(0.45, 1.0, smoothstep(2.4, 5.8, length(p - vec2(-12.6, -22.6))));
    contactAO *= mix(0.48, 1.0, smoothstep(2.0, 4.2, length(p - vec2(1.2, -24.5))));
    contactAO *= mix(0.50, 1.0, smoothstep(1.1, 2.8, length(p - vec2(5.2, -21.8))));
    contactAO *= mix(0.48, 1.0, smoothstep(2.2, 5.2, length(p - vec2(32.5, -10.5))));
    contactAO *= mix(0.50, 1.0, smoothstep(1.6, 4.2, length(p - vec2(-32.0, 12.0))));
    contactAO *= mix(0.50, 1.0, smoothstep(1.6, 4.2, length(p - vec2(38.0, -36.0))));
    contactAO *= mix(0.52, 1.0, smoothstep(0.9, 2.8, length(p - vec2(25.5, -5.5))));
    contactAO *= mix(0.52, 1.0, smoothstep(0.9, 2.8, length(p - vec2(-52.5, -18.5))));
    contactAO *= mix(0.52, 1.0, smoothstep(0.9, 2.8, length(p - vec2(-16.0, 14.0))));
    contactAO *= mix(0.52, 1.0, smoothstep(0.9, 2.8, length(p - vec2(29.0, 14.0))));
    contactAO *= mix(0.50, 1.0, smoothstep(1.8, 3.8, length(p - vec2(6.4, -18.5))));
    contactAO *= mix(0.50, 1.0, smoothstep(1.8, 3.8, length(p - vec2(20.5, -19.5))));
    contactAO *= mix(0.50, 1.0, smoothstep(1.8, 3.8, length(p - vec2(-13.5, 25.0))));
    contactAO *= mix(0.50, 1.0, smoothstep(1.8, 3.8, length(p - vec2(27.5, 22.0))));
    contactAO *= mix(0.54, 1.0, smoothstep(0.35, 1.35, distSeg(p, vec2(-22.0, -14.5), vec2(-16.0, -28.0))));
    contactAO *= mix(0.54, 1.0, smoothstep(0.35, 1.35, distSeg(p, vec2(-16.5, -43.5), vec2(2.5, -44.2))));
    contactAO *= mix(0.54, 1.0, smoothstep(0.35, 1.25, distSeg(p, vec2(-10.0, 22.0), vec2(-17.0, 13.0))));
    contactAO *= mix(0.54, 1.0, smoothstep(0.35, 1.25, distSeg(p, vec2(-17.0, 13.0), vec2(-22.0, 3.0))));
    contactAO *= mix(0.54, 1.0, smoothstep(0.35, 1.25, distSeg(p, vec2(23.0, 18.0), vec2(30.0, 12.0))));
    contactAO *= mix(0.54, 1.0, smoothstep(0.35, 1.25, distSeg(p, vec2(30.0, 12.0), vec2(38.0, 16.0))));
    contactAO *= mix(0.54, 1.0, smoothstep(0.35, 1.25, distSeg(p, vec2(-3.5, 22.0), vec2(-1.5, 13.0))));
    groundCol *= contactAO;

    // Warm golden radial light pools on grass & cobbles around Café, Church, Fountain & all 14 Streetlamps
    vec2 pCafe = vec2(-9.5, -22.5);
    vec2 pCafeTerrace = vec2(-8.2, -20.2);
    vec2 pFountain = vec2(1.2, -24.5);
    vec2 pChurch = vec2(9.0, -45.5);

    vec2 pL1 = vec2(roadCenterAtZ(38.0) - 2.3, 38.0);
    vec2 pL2 = vec2(roadCenterAtZ(28.0) + 2.3, 28.0);
    vec2 pL3 = vec2(roadCenterAtZ(14.0) - 2.3, 14.0);
    vec2 pL4 = vec2(roadCenterAtZ(2.0) + 2.3, 2.0);
    vec2 pL5 = vec2(roadCenterAtZ(-12.0) - 2.3, -12.0);
    vec2 pL6 = vec2(roadCenterAtZ(44.0) + 2.3, 44.0);
    vec2 pPlazaL = vec2(-7.2, -18.5);
    vec2 pPlazaR = vec2(6.5, -19.0);
    vec2 pPlazaBL = vec2(-7.2, -28.4);
    vec2 pPlazaBR = vec2(6.5, -28.8);
    vec2 pChurchL = vec2(-5.0, -42.5);
    vec2 pChurchR = vec2(4.6, -42.6);

    float dCafe = length(p - pCafe);
    float dCafeT = length(p - pCafeTerrace);
    float dFountain = length(p - pFountain);
    float dChurch = length(p - pChurch);
    float dL1 = length(p - pL1);
    float dL2 = length(p - pL2);
    float dL3 = length(p - pL3);
    float dL4 = length(p - pL4);
    float dL5 = length(p - pL5);
    float dL6 = length(p - pL6);
    float dPlazaL = length(p - pPlazaL);
    float dPlazaR = length(p - pPlazaR);
    float dPlazaBL = length(p - pPlazaBL);
    float dPlazaBR = length(p - pPlazaBR);
    float dChurchL = length(p - pChurchL);
    float dChurchR = length(p - pChurchR);

    float flicker = 0.94 + 0.06 * sin(uTime * 3.8 + p.x);
    float lampPools = (
      exp(-dL1 * dL1 * 0.115) * 0.72 +
      exp(-dL2 * dL2 * 0.115) * 0.72 +
      exp(-dL3 * dL3 * 0.115) * 0.78 +
      exp(-dL4 * dL4 * 0.115) * 0.80 +
      exp(-dL5 * dL5 * 0.115) * 0.78 +
      exp(-dL6 * dL6 * 0.115) * 0.70 +
      exp(-dPlazaL * dPlazaL * 0.075) * 0.78 +
      exp(-dPlazaR * dPlazaR * 0.075) * 0.78 +
      exp(-dPlazaBL * dPlazaBL * 0.075) * 0.74 +
      exp(-dPlazaBR * dPlazaBR * 0.075) * 0.74 +
      exp(-dChurchL * dChurchL * 0.075) * 0.76 +
      exp(-dChurchR * dChurchR * 0.075) * 0.76
    ) * flicker;

    float villagePools = (
      exp(-dCafe * 0.16) * 0.85 +
      exp(-dCafeT * 0.20) * 0.75 +
      exp(-dFountain * 0.18) * 0.42 +
      exp(-dChurch * 0.10) * 0.78 +
      exp(-dMoulin * 0.15) * 0.68
    ) * flicker;

    float dBr1 = length(p - vec2(15.5 + 3.5 * sin(-31.9 * 0.065 + 0.5) + (1.0 - smoothstep(-60.0, -20.0, -31.9)) * 5.0, -31.9));
    float dBr2 = length(p - vec2(15.5 + 3.5 * sin(-39.1 * 0.065 + 0.5) + (1.0 - smoothstep(-60.0, -20.0, -39.1)) * 5.0, -39.1));
    float dBr3 = length(p - vec2(15.5 + 3.5 * sin(4.0 * 0.065 + 0.5), 4.0));
    float dMp1 = length(p - vec2(27.8, -5.8));
    float dMp2 = length(p - vec2(23.2, -0.4));
    float dSw1 = length(p - vec2(-10.0, 22.0));
    float dSw2 = length(p - vec2(-22.0, 3.0));
    float dSe1 = length(p - vec2(23.0, 18.0));
    float dSe2 = length(p - vec2(38.0, 16.0));
    float dFl1 = length(p - vec2(-3.5, 22.0));
    float bridgePools = (
      exp(-dBr1 * dBr1 * 0.055) +
      exp(-dBr2 * dBr2 * 0.055) +
      exp(-dBr3 * dBr3 * 0.065) +
      exp(-dMp1 * dMp1 * 0.095) +
      exp(-dMp2 * dMp2 * 0.095) +
      exp(-dSw1 * dSw1 * 0.085) * 0.85 +
      exp(-dSw2 * dSw2 * 0.085) * 0.85 +
      exp(-dSe1 * dSe1 * 0.085) * 0.85 +
      exp(-dSe2 * dSe2 * 0.085) * 0.85 +
      exp(-dFl1 * dFl1 * 0.090) * 0.80
    ) * 0.58 * flicker;

    // Wet-cobblestone point specular glints
    float lanternSpec = 0.0;
    float specExp = mix(24.0, 128.0, cobbleGloss);
    lanternSpec += pow(max(dot(cobbleNormal, normalize(normalize(vec3(pCafe.x - p.x, 2.7, pCafe.y - p.y)) + V)), 0.0001), specExp) * exp(-dCafe * 0.13) * 1.45;
    lanternSpec += pow(max(dot(cobbleNormal, normalize(normalize(vec3(pCafeTerrace.x - p.x, 2.6, pCafeTerrace.y - p.y)) + V)), 0.0001), specExp) * exp(-dCafeT * 0.14) * 1.35;
    lanternSpec += pow(max(dot(cobbleNormal, normalize(normalize(vec3(pL3.x - p.x, 2.5, pL3.y - p.y)) + V)), 0.0001), specExp) * exp(-dL3 * 0.18) * 1.20;
    lanternSpec += pow(max(dot(cobbleNormal, normalize(normalize(vec3(pL4.x - p.x, 2.5, pL4.y - p.y)) + V)), 0.0001), specExp) * exp(-dL4 * 0.18) * 1.25;
    lanternSpec += pow(max(dot(cobbleNormal, normalize(normalize(vec3(pL5.x - p.x, 2.5, pL5.y - p.y)) + V)), 0.0001), specExp) * exp(-dL5 * 0.18) * 1.25;
    lanternSpec += pow(max(dot(cobbleNormal, normalize(normalize(vec3(pPlazaL.x - p.x, 2.5, pPlazaL.y - p.y)) + V)), 0.0001), specExp) * exp(-dPlazaL * 0.18) * 1.25;
    lanternSpec += pow(max(dot(cobbleNormal, normalize(normalize(vec3(pPlazaR.x - p.x, 2.5, pPlazaR.y - p.y)) + V)), 0.0001), specExp) * exp(-dPlazaR * 0.18) * 1.25;
    lanternSpec += pow(max(dot(cobbleNormal, normalize(normalize(vec3(pChurch.x - p.x, 3.2, pChurch.y - p.y)) + V)), 0.0001), specExp) * exp(-dChurch * 0.12) * 1.15;
    lanternSpec *= roadMask * (0.48 + 1.15 * wetPuddle + 0.55 * cobbleGloss) * flicker;

    vec3 warmGold = vec3(0.84, 0.44, 0.082);
    vec3 warmTerrace = vec3(0.92, 0.50, 0.10);
    float cobbleLightMod = mix(1.0, 0.30 + 0.88 * cobbleCrown, roadMask);
    groundCol += warmGold * (lampPools + bridgePools) * (0.30 + 0.24 * roadMask) * cobbleLightMod;
    groundCol += warmTerrace * villagePools * (0.18 + 0.24 * roadMask * cobbleGloss) * cobbleLightMod;
    float cafePlazaSpill = exp(-dCafeT * dCafeT * 0.018) * plazaMask;
    groundCol += vec3(0.75, 0.36, 0.06) * cafePlazaSpill * 0.45 * flicker;
    float roseSpill = exp(-dChurch * dChurch * 0.032) * churchCourtMask;
    groundCol += vec3(0.46, 0.22, 0.28) * roseSpill * 0.35;
    groundCol += vec3(0.95, 0.62, 0.14) * lanternSpec * 0.72;

    // Smooth radial horizon fade into moonlit indigo valley mist matching SkyDome & Alpilles foothills
    float horizonFade = smoothstep(135.0, 265.0, radialDist);
    vec3 horizonIndigo = vec3(0.016, 0.040, 0.125);
    groundCol = mix(groundCol, horizonIndigo, horizonFade * 0.75);

    gl_FragColor = vec4(groundCol, 1.0);

    #include <fog_fragment>
  }
`;

export function createStarryGroundMaterial(
  moonDirection?: THREE.Vector3,
  detailTex?: THREE.Texture,
  cobblePbr?: PbrTextureSet
): THREE.ShaderMaterial {
  const custom: Record<string, THREE.IUniform> = {
    uTime: { value: 0.0 },
    uMoonDirection: {
      value: (moonDirection ?? new THREE.Vector3(115, 125, -165)).clone().normalize()
    }
  };

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);
  const defines: Record<string, number> = {};
  if (detailTex) {
    uniforms.uDetailTex = { value: detailTex };
    defines.USE_DETAIL_TEX = 1;
  }
  if (cobblePbr) {
    uniforms.uCobbleMap = { value: cobblePbr.map };
    uniforms.uCobbleNormalMap = { value: cobblePbr.normalMap };
    uniforms.uCobbleRoughnessMap = { value: cobblePbr.roughnessMap };
    defines.USE_COBBLE_PBR = 1;
  }

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: starryGroundVertexShader,
    fragmentShader: starryGroundFragmentShader,
    defines: Object.keys(defines).length > 0 ? defines : undefined,
    fog: true
  });
}

export const alpillesRidgeVertexShader = /* glsl */ `
  #include <fog_pars_vertex>

  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);

    vec4 mvPosition = viewMatrix * worldPos;
    gl_Position = projectionMatrix * mvPosition;

    #include <fog_vertex>
  }
`;

export const alpillesRidgeFragmentShader = /* glsl */ `
  #include <fog_pars_fragment>

  uniform float uTime;
  uniform float uLayerIndex;
  uniform vec3 uMoonDirection;

  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;

  float rHash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.56);
    return fract(p.x * p.y);
  }

  float rNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(rHash(i), rHash(i + vec2(1.0, 0.0)), u.x),
      mix(rHash(i + vec2(0.0, 1.0)), rHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float rFbm(vec2 p) {
    return rNoise(p) * 0.56 + rNoise(p * 2.15 + vec2(4.3, 8.1)) * 0.29 + rNoise(p * 4.7 - vec2(1.9, 3.7)) * 0.15;
  }

  float ridgeRockHeight(vec3 wp) {
    float strata = rFbm(vec2(wp.x * 0.045 + wp.z * 0.035, wp.y * 0.34));
    float gully = rFbm(vec2(wp.x * 0.13 - wp.z * 0.11, wp.y * 0.12));
    float crag = rNoise(vec2(wp.x * 0.32 + wp.z * 0.28, wp.y * 0.55));
    return strata * 0.50 + gully * 0.32 + crag * 0.18;
  }

  void main() {
    vec3 geomN = normalize(vWorldNormal);
    if (!gl_FrontFacing) geomN = -geomN;
    vec3 L = normalize(uMoonDirection);
    vec3 V = normalize(cameraPosition - vWorldPosition);

    vec3 wp = vWorldPosition;
    // Per-fragment normal perturbation for sculpted Provençal limestone cliff strata, ridges & gullies (zero black plastic!)
    float e = 0.65;
    float h0 = ridgeRockHeight(wp);
    float hx = ridgeRockHeight(wp + vec3(e, 0.0, 0.0));
    float hy = ridgeRockHeight(wp + vec3(0.0, e, 0.0));
    float hz = ridgeRockHeight(wp + vec3(0.0, 0.0, e));
    vec3 grad = vec3(hx - h0, hy - h0, hz - h0) / e;
    vec3 N = normalize(geomN - grad * 3.15);

    float strataNoise = rFbm(vec2(wp.x * 0.042, wp.z * 0.042));
    float rockCrag = rFbm(vec2(wp.x * 0.14 + wp.z * 0.11, wp.y * 0.30 + strataNoise * 1.6));
    float fineGrain = rNoise(vec2(wp.x * 0.48, wp.z * 0.48 + wp.y * 0.62));
    float brushStreak = smoothstep(0.28, 0.84, rNoise(vec2(wp.x * 0.22 + wp.y * 0.35, wp.z * 0.22)));

    // Mediterranean pine/cypress scrub on gentler mid/lower slopes, moonlit sculpted limestone crags on upper faces
    float slope = clamp(1.0 - abs(N.y), 0.0, 1.0);
    float treeline = clamp(1.0 - smoothstep(0.32, 0.78, vUv.y + (strataNoise - 0.5) * 0.30), 0.0, 1.0);
    float canopyTufts = rFbm(wp.xz * 0.26 + vec2(3.1, 7.2));
    float forestPatch = smoothstep(0.18, 0.62, canopyTufts) * treeline * (1.0 - smoothstep(0.38, 0.78, slope));

    vec3 deepPine = vec3(0.010, 0.028, 0.048);
    vec3 pineMoonCrown = vec3(0.026, 0.068, 0.112);
    vec3 limestoneShadow = vec3(0.014, 0.032, 0.095);
    vec3 limestoneMid = vec3(0.036, 0.072, 0.175);
    vec3 limestoneLit = vec3(0.108, 0.182, 0.355);
    vec3 atmosphericHaze = vec3(0.014, 0.036, 0.116);

    // Crisp moonlit crag relief + sky-bounce fill on south-facing slopes + exponential depth mist (zero black/grey bands!)
    float directMoon = clamp(dot(N, L), 0.0, 1.0);
    float skyBounce = clamp(dot(N, normalize(vec3(-0.30, 0.68, 0.66))) * 0.58 + 0.30, 0.0, 1.0);
    float moonLit = clamp(directMoon * 0.58 + skyBounce * 0.42, 0.0, 1.0);
    float strataRib = smoothstep(0.32, 0.86, sin(wp.y * 0.95 + strataNoise * 6.5) * 0.5 + 0.5);
    float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    float depthMist = 1.0 - exp(-uLayerIndex * 0.34);

    vec3 rockCol = mix(limestoneShadow, limestoneMid, smoothstep(0.10, 0.60, moonLit));
    rockCol = mix(rockCol, limestoneLit, smoothstep(0.42, 0.92, moonLit * (0.44 + 0.56 * rockCrag)) * (0.72 + 0.28 * strataRib));
    rockCol *= (0.74 + 0.46 * fineGrain) * (0.84 + 0.28 * brushStreak);
    rockCol += vec3(0.014, 0.034, 0.096) * hemi;

    vec3 forestCol = mix(deepPine, pineMoonCrown, smoothstep(0.24, 0.80, canopyTufts) * (0.30 + 0.70 * moonLit));
    vec3 ridgeCol = mix(rockCol, forestCol, forestPatch * 0.78);

    // Crisp cobalt moonlight rim-shading along upper Alpilles serrated crag ridges
    float crestHeight = smoothstep(0.44, 0.98, vUv.y);
    float fresnelRim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.2);
    ridgeCol += vec3(0.085, 0.175, 0.405) * crestHeight * (0.30 + 0.54 * moonLit + 0.48 * fresnelRim);

    // Smooth exponential cobalt depth mist across mountain layers (eliminates flat horizontal grey band)
    ridgeCol = mix(ridgeCol, atmosphericHaze, depthMist * 0.56);

    gl_FragColor = vec4(ridgeCol, 1.0);

    #include <fog_fragment>
  }
`;

export function createAlpillesRidgeMaterial(
  moonDirection?: THREE.Vector3,
  layerIndex = 0
): THREE.ShaderMaterial {
  const custom: Record<string, THREE.IUniform> = {
    uTime: { value: 0.0 },
    uLayerIndex: { value: layerIndex },
    uMoonDirection: {
      value: (moonDirection ?? new THREE.Vector3(115, 125, -165)).clone().normalize()
    }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: alpillesRidgeVertexShader,
    fragmentShader: alpillesRidgeFragmentShader,
    side: THREE.DoubleSide,
    fog: true
  });
}
