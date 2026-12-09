import type { ExclusionCircle } from '../../environments/vietnam/vietnamGeometryHelpers';
import type { LandmarkSpec, PoiSpec } from '../core/types';

/**
 * Canonical 33 autonomous camera wander waypoints across all 3 regions + macro sanctuaries.
 * Single source of truth consumed by VietnamHeritageScene camera config.
 */
export const VIETNAM_WANDER_WAYPOINTS: ReadonlyArray<[number, number, number]> = [
  [0, 3.8, 58],
  [0, 6.0, 22],
  [-32, 6.0, 22],
  [35, 6.0, 22],
  [0, 12.0, -40],
  [0, 26.0, -96],
  [-158, 22.0, -172],
  [-385, 52.0, -330],
  [392, 82.0, -338],
  [178, 12.0, -138],
  [-132, 12.0, 52],
  [175, 10.0, 86],
  [335, 18.0, 28],
  [-152, 12.0, 132],
  [0, 14.0, 178],
  [138, 16.0, 130],
  [-72, 10.0, 330],
  [18, 12.0, 445],
  [305, 16.0, 462],
  [680, 12.0, -175],
  [640, 8.0, 206],
  [705, 8.0, 318],
  [-646, 8.0, 80],
  [0, 10.0, -494],
  [-640, 10.0, -108],
  [820, 14.0, 42],
  [-680, 12.0, 438],
  [-840, 20.0, 198],
  [-560, 28.0, -562],
  [0, 10.0, -274],
  [740, 16.0, -432],
  [-820, 38.0, -422],
  [-240, 14.0, -618],
  [-876, 8.0, -120],
  [958, 11.0, -222],
  [446, 17.0, -566],
  [248, 28.0, -768],
  [-946, 9.0, 176],
  [-1108, 9.5, -278],
  [1032, 11.0, 194],
  [912, 13.0, 584],
  [618, 20.0, 374],
  [-536, 19.0, 734]
];

/**
 * Canonical plaza & waterfront exclusion halos preventing wild foliage / rice stalks from clipping plazas.
 * Unifies the Mũi Cà Mau exclusion radius to 34m across core and South builders.
 */
export const VIETNAM_PLAZA_EXCLUSION_HALOS: ReadonlyArray<ExclusionCircle> = [
  // Existing plazas & waterfronts
  { x: -185, z: 52, r: 44.0 },
  { x: -136, z: 52, r: 22.0 },
  { x: 175, z: 45, r: 42.0 },
  { x: -152, z: 190, r: 52.0 },
  { x: 0, z: 250, r: 60.0 },
  { x: 0, z: 195, r: 28.0 },
  { x: 138, z: 190, r: 52.0 },
  { x: 138, z: 146, r: 18.0 },
  { x: -72, z: 336, r: 22.0 },
  { x: 0, z: 475, r: 34.0 },
  { x: -335, z: 515, r: 44.0 },
  { x: 335, z: 510, r: 44.0 },
  // Core architectural complexes (Văn Miếu / Khuê Văn Các, Chùa Một Cột, Tháp Rùa, Hoàng Thành, Cầu Vàng)
  { x: 0, z: -12, r: 44.0 },
  { x: -48, z: 22, r: 30.0 },
  { x: 52, z: 22, r: 28.0 },
  { x: 0, z: -84, r: 46.0 },
  { x: 0, z: -155, r: 62.0 },
  // Huế Core Palace (Điện Thái Hòa core) & Central / Highlands landmarks
  { x: -237, z: 52, r: 36.0 },
  { x: 335, z: -35, r: 64.0 },
  { x: 395, z: -185, r: 58.0 },
  { x: 292, z: -268, r: 48.0 },
  { x: -350, z: -155, r: 46.0 },
  { x: 435, z: 95, r: 36.0 },
  { x: -375, z: 165, r: 48.0 },
  // Regional North landmarks
  { x: -410, z: -360, r: 40.0 },
  { x: 412, z: -360, r: 44.0 },
  { x: 210, z: -185, r: 46.0 },
  { x: -195, z: -210, r: 48.0 },
  // Regional South landmarks
  { x: -254, z: 270, r: 40.0 },
  { x: 265, z: 275, r: 40.0 },
  // Macro architectural sanctuaries
  { x: -692, z: 80, r: 92.0 },
  { x: 640, z: 128, r: 88.0 },
  { x: 775, z: 248, r: 78.0 },
  { x: -640, z: -196, r: 82.0 },
  { x: 0, z: -562, r: 74.0 },
  { x: -680, z: 385, r: 82.0 },
  { x: -840, z: 106, r: 76.0 },
  { x: -1160, z: 480, r: 84.0 },
  { x: 0, z: -338, r: 68.0 },
  { x: -820, z: -545, r: 88.0 },
  // 8-Landmark Expansion (10 new heritage, sea-island & modern skyline groups)
  { x: -940, z: -120, r: 88.0 },
  { x: 1030, z: -240, r: 95.0 },
  { x: 460, z: -640, r: 88.0 },
  { x: 240, z: -780, r: 78.0 },
  { x: -960, z: 128, r: 76.0 },
  { x: -1120, z: -340, r: 86.0 },
  { x: 1065, z: 165, r: 68.0 },
  { x: 955, z: 555, r: 68.0 },
  { x: 1045, z: 582, r: 38.0 },
  { x: 562, z: 322, r: 76.0 },
  { x: -540, z: 680, r: 98.0 }
];

/**
 * All 57 scenic POIs (19 Miền Bắc, 19 Miền Trung & Tây Nguyên, 19 Miền Nam & Hải Đảo).
 */
export const VIETNAM_POI_SPECS: ReadonlyArray<PoiSpec> = [
  // I. Miền Bắc (15)
  {
    name: 'Khue Van Cac Courtyard',
    region: 'I. Miền Bắc',
    x: 4.5,
    z: 18.0,
    elevationOffset: 2.8,
    lookAt: [0.0, 6.4, 0.0],
    dwellTime: 9.0
  },
  {
    name: 'One Pillar Pagoda & Lotus Lake',
    region: 'I. Miền Bắc',
    x: -37.2,
    z: 33.2,
    elevationOffset: 3.6,
    lookAt: [-48.2, 4.1, 21.8],
    dwellTime: 10.0
  },
  {
    name: 'Turtle Tower Islet',
    region: 'I. Miền Bắc',
    x: 41.5,
    z: 43.5,
    elevationOffset: 3.3,
    lookAt: [59.0, 4.9, 16.5],
    dwellTime: 9.5
  },
  {
    name: 'Ha Long Bay & Rice Terraces Overlook',
    region: 'I. Miền Bắc',
    x: -18.0,
    z: -342.0,
    elevationOffset: 17.5,
    minY: 17.5,
    lookAt: [4.0, 12.0, -432.0],
    dwellTime: 10.0
  },
  {
    name: 'Ruộng bậc thang Mù Cang Chải',
    region: 'I. Miền Bắc',
    x: -124.0,
    z: -38.0,
    elevationOffset: 23.0,
    lookAt: [-234.0, 31.5, -54.0],
    dwellTime: 9.0
  },
  {
    name: 'Hoàng Thành Thăng Long',
    region: 'I. Miền Bắc',
    x: 0.0,
    z: -53.2,
    elevationOffset: 2.2,
    lookAt: [0.0, 9.2, -71.0],
    dwellTime: 9.0
  },
  {
    name: 'Cột cờ Lũng Cú — Hà Giang',
    region: 'I. Miền Bắc',
    x: -386.5,
    z: -321.0,
    elevationOffset: 33.5,
    lookAt: [-410.0, 59.5, -360.0],
    dwellTime: 9.5
  },
  {
    name: 'Đỉnh Fansipan — Nóc nhà Đông Dương',
    region: 'I. Miền Bắc',
    x: 386.5,
    z: -329.5,
    elevationOffset: 26.5,
    lookAt: [409.5, 84.0, -362.5],
    dwellTime: 10.0
  },
  {
    name: 'Chùa Hương & Suối Yến',
    region: 'I. Miền Bắc',
    x: 193.0,
    z: -154.0,
    elevationOffset: 11.8,
    lookAt: [213.0, 19.5, -184.5],
    dwellTime: 9.0
  },
  {
    name: 'Đền Hùng — Núi Nghĩa Lĩnh',
    region: 'I. Miền Bắc',
    x: -146.5,
    z: -161.5,
    elevationOffset: 4.5,
    lookAt: [-176.0, 26.0, -191.0],
    dwellTime: 9.0
  },
  {
    name: 'Thung Lũng Lúa Vàng Tràng An',
    region: 'I. Miền Bắc',
    x: 134.0,
    z: -56.0,
    elevationOffset: 2.2,
    lookAt: [135.5, 10.5, -104.0],
    dwellTime: 9.0
  },
  {
    name: 'Tam Cốc — Bích Động Hoàng Hôn',
    region: 'I. Miền Bắc',
    x: 680.0,
    z: -225.0,
    elevationOffset: 26.0,
    lookAt: [680.0, 11.0, -365.0],
    dwellTime: 10.0
  },
  {
    name: 'Làng Cổ Đường Lâm — Cây Đa Nghìn Năm',
    region: 'I. Miền Bắc',
    x: -644.5,
    z: -120.0,
    elevationOffset: 3.2,
    lookAt: [-640.0, 5.2, -162.0],
    dwellTime: 9.5
  },
  {
    name: 'Cứ Điểm Điện Biên Phủ — Đồi A1',
    region: 'I. Miền Bắc',
    x: -822.0,
    z: -468.0,
    elevationOffset: 6.2,
    lookAt: [-828.0, 26.5, -528.0],
    dwellTime: 9.5
  },
  {
    name: 'Đại Thuỷ Chiến Sông Bạch Đằng',
    region: 'I. Miền Bắc',
    x: -204.0,
    z: -644.0,
    elevationOffset: 10.6,
    lookAt: [-242.0, 9.6, -752.0],
    dwellTime: 10.0
  },
  {
    name: 'Lăng Chủ Tịch Hồ Chí Minh & Quảng Trường Ba Đình',
    region: 'I. Miền Bắc',
    x: -876.0,
    z: -98.0,
    elevationOffset: 6.4,
    lookAt: [-936.0, 10.5, -122.0],
    dwellTime: 10.0
  },
  {
    name: 'Nhà Hát Lớn Hà Nội & Cầu Long Biên',
    region: 'I. Miền Bắc',
    x: 954.0,
    z: -222.0,
    elevationOffset: 9.0,
    lookAt: [1024.0, 12.5, -240.0],
    dwellTime: 10.0
  },
  {
    name: 'Chùa Bái Đính & Cố Đô Hoa Lư — Ninh Bình',
    region: 'I. Miền Bắc',
    x: 438.5,
    z: -586.5,
    elevationOffset: 11.2,
    lookAt: [464.0, 27.5, -638.0],
    dwellTime: 10.0
  },
  {
    name: 'Núi Thiêng Yên Tử — Chùa Đồng & Phật Hoàng',
    region: 'I. Miền Bắc',
    x: 245.5,
    z: -774.0,
    elevationOffset: 27.5,
    lookAt: [240.0, 41.2, -803.5],
    dwellTime: 10.0
  },

  // II. Miền Trung & Tây Nguyên (19)
  {
    name: 'Golden Bridge & Giant Hands Vista',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 18.0,
    z: -102.0,
    elevationOffset: 21.0,
    minY: 23.0,
    lookAt: [0.0, 22.5, -155.0],
    dwellTime: 11.0
  },
  {
    name: 'Cố đô Huế — Ngọ Môn',
    region: 'II. Miền Trung & Tây Nguyên',
    x: -140.5,
    z: 61.5,
    elevationOffset: 5.6,
    lookAt: [-185.0, 9.6, 51.5],
    dwellTime: 9.5
  },
  {
    name: 'Phố cổ Hội An & Chùa Cầu',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 174.4,
    z: 67.5,
    elevationOffset: 3.1,
    lookAt: [175.0, 4.1, 45.0],
    dwellTime: 9.5
  },
  {
    name: 'Cầu Rồng — Đà Nẵng',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 422.0,
    z: -2.0,
    elevationOffset: 8.5,
    lookAt: [406.0, 15.5, -34.0],
    dwellTime: 9.0
  },
  {
    name: 'Hang Sơn Đoòng — Quảng Bình',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 364.5,
    z: -185.5,
    elevationOffset: 4.2,
    lookAt: [404.0, 17.5, -184.5],
    dwellTime: 10.0
  },
  {
    name: 'Động Phong Nha — Kẻ Bàng',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 288.5,
    z: -233.0,
    elevationOffset: 3.1,
    lookAt: [292.0, 9.2, -264.0],
    dwellTime: 9.0
  },
  {
    name: 'Thánh địa Mỹ Sơn — Quảng Nam',
    region: 'II. Miền Trung & Tây Nguyên',
    x: -332.5,
    z: -145.5,
    elevationOffset: 4.8,
    lookAt: [-355.0, 14.5, -156.0],
    dwellTime: 9.0
  },
  {
    name: 'Tháp Chàm Poshanư — Phan Thiết',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 451.8,
    z: 97.6,
    elevationOffset: 4.1,
    lookAt: [434.2, 25.8, 93.8],
    dwellTime: 8.5
  },
  {
    name: 'Thung lũng Tình Yêu & Langbiang — Đà Lạt',
    region: 'II. Miền Trung & Tây Nguyên',
    x: -355.5,
    z: 162.5,
    elevationOffset: 5.4,
    lookAt: [-376.5, 40.2, 163.5],
    dwellTime: 9.0
  },
  {
    name: "Biển hồ T'Nưng — Pleiku",
    region: 'II. Miền Trung & Tây Nguyên',
    x: -380.0,
    z: 75.0,
    elevationOffset: 24.5,
    lookAt: [-434.0, 14.5, 38.0],
    dwellTime: 9.0
  },
  {
    name: 'Đại Nội Huế — Điện Thái Hòa',
    region: 'II. Miền Trung & Tây Nguyên',
    x: -639.0,
    z: 80.0,
    elevationOffset: 3.4,
    lookAt: [-685.0, 5.4, 80.0],
    dwellTime: 10.0
  },
  {
    name: 'Quảng Trường Hội Quán & Đèn Lồng Hội An',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 640.0,
    z: 146.0,
    elevationOffset: 2.8,
    lookAt: [640.0, 6.4, 118.0],
    dwellTime: 9.5
  },
  {
    name: 'Bến Sông Hoài Đêm Hoa Đăng',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 744.0,
    z: 288.0,
    elevationOffset: 4.0,
    lookAt: [768.0, 4.0, 248.0],
    dwellTime: 9.5
  },
  {
    name: 'Thung Lũng Sơn Mài Long Vân — Rồng Đại Việt',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 820.0,
    z: -64.0,
    elevationOffset: 6.8,
    lookAt: [820.0, 29.0, -122.0],
    dwellTime: 10.0
  },
  {
    name: 'Không Gian Thổ Cẩm Tây Nguyên & Vòm Nón Lá',
    region: 'II. Miền Trung & Tây Nguyên',
    x: -393.5,
    z: 53.5,
    elevationOffset: 4.2,
    lookAt: [-405.0, 22.0, 42.0],
    dwellTime: 9.5
  },
  {
    name: 'Chùa Thiên Mụ — Tháp Phước Duyên 7 Tầng (Huế)',
    region: 'II. Miền Trung & Tây Nguyên',
    x: -960.0,
    z: 147.5,
    elevationOffset: 4.5,
    minY: 7.5,
    lookAt: [-960.0, 15.8, 126.0],
    dwellTime: 10.0
  },
  {
    name: 'Bến Thuyền Rồng Sông Hương — Ca Huế',
    region: 'II. Miền Trung & Tây Nguyên',
    x: -938.0,
    z: 171.0,
    elevationOffset: 4.5,
    minY: 5.5,
    lookAt: [-962.0, 5.2, 166.0],
    dwellTime: 9.5
  },
  {
    name: 'Thành Nhà Hồ — Cổng Đá Xanh UNESCO (Thanh Hóa)',
    region: 'II. Miền Trung & Tây Nguyên',
    x: -1108.0,
    z: -278.0,
    elevationOffset: 6.8,
    lookAt: [-1120.0, 7.2, -324.0],
    dwellTime: 10.0
  },
  {
    name: 'Quần Đảo Hoàng Sa — Cột Mốc Chủ Quyền (Đà Nẵng)',
    region: 'II. Miền Trung & Tây Nguyên',
    x: 1049.5,
    z: 162.5,
    elevationOffset: 3.4,
    minY: 5.4,
    lookAt: [1062.0, 9.5, 153.5],
    dwellTime: 10.0
  },

  // III. Miền Nam & Hải Đảo (19)
  {
    name: 'Chợ Bến Thành — TP. Hồ Chí Minh',
    region: 'III. Miền Nam & Hải Đảo',
    x: -135.0,
    z: 126.0,
    elevationOffset: 7.4,
    lookAt: [-152.0, 13.5, 186.0],
    dwellTime: 9.0
  },
  {
    name: 'Dinh Độc Lập — TP. Hồ Chí Minh',
    region: 'III. Miền Nam & Hải Đảo',
    x: 0.0,
    z: 158.0,
    elevationOffset: 7.4,
    lookAt: [0.0, 12.2, 222.0],
    dwellTime: 9.5
  },
  {
    name: 'Nhà thờ Đức Bà — Sài Gòn',
    region: 'III. Miền Nam & Hải Đảo',
    x: 138.0,
    z: 102.0,
    elevationOffset: 7.4,
    lookAt: [138.0, 24.5, 186.0],
    dwellTime: 9.5
  },
  {
    name: 'Địa đạo Củ Chi',
    region: 'III. Miền Nam & Hải Đảo',
    x: -264.0,
    z: 222.0,
    elevationOffset: 11.5,
    lookAt: [-251.0, 17.5, 278.0],
    dwellTime: 8.5
  },
  {
    name: 'Tháp Bà Ponagar — Nha Trang',
    region: 'III. Miền Nam & Hải Đảo',
    x: 232.0,
    z: 232.0,
    elevationOffset: 22.0,
    lookAt: [265.0, 24.0, 275.0],
    dwellTime: 9.5
  },
  {
    name: 'Chợ nổi Cái Răng — Cần Thơ',
    region: 'III. Miền Nam & Hải Đảo',
    x: -44.0,
    z: 344.0,
    elevationOffset: 8.8,
    lookAt: [-82.0, 3.2, 376.0],
    dwellTime: 9.5
  },
  {
    name: 'Rừng tràm Trà Sư — An Giang',
    region: 'III. Miền Nam & Hải Đảo',
    x: -199.5,
    z: 398.2,
    elevationOffset: 2.6,
    lookAt: [-234.0, 3.6, 395.5],
    dwellTime: 9.0
  },
  {
    name: 'Mũi Cà Mau — Cực Nam Tổ Quốc',
    region: 'III. Miền Nam & Hải Đảo',
    x: -11.5,
    z: 465.5,
    elevationOffset: 6.5,
    lookAt: [3.0, 10.6, 488.0],
    dwellTime: 9.5
  },
  {
    name: 'Đảo Ngọc Phú Quốc',
    region: 'III. Miền Nam & Hải Đảo',
    x: -312.0,
    z: 434.0,
    elevationOffset: 11.8,
    lookAt: [-338.0, 6.2, 488.0],
    dwellTime: 9.5
  },
  {
    name: 'Côn Đảo — Vịnh Côn Sơn',
    region: 'III. Miền Nam & Hải Đảo',
    x: 282.0,
    z: 424.0,
    elevationOffset: 14.5,
    lookAt: [335.0, 10.0, 488.0],
    dwellTime: 9.5
  },
  {
    name: 'Liên Hoa Bạch Ngọc Đài — Sen Hồng',
    region: 'III. Miền Nam & Hải Đảo',
    x: 0.0,
    z: -518.0,
    elevationOffset: 6.2,
    minY: 6.2,
    lookAt: [0.0, 6.2, -568.0],
    dwellTime: 10.0
  },
  {
    name: 'Quảng Trường Trống Đồng & Vườn Chuối Lạc Việt',
    region: 'III. Miền Nam & Hải Đảo',
    x: -680.0,
    z: 432.0,
    elevationOffset: 5.8,
    lookAt: [-680.0, 10.5, 382.0],
    dwellTime: 9.5
  },
  {
    name: 'Đại Tượng Đài Đất Nước — Trường Sơn',
    region: 'III. Miền Nam & Hải Đảo',
    x: -560.0,
    z: -622.0,
    elevationOffset: 5.5,
    lookAt: [-560.0, 29.5, -683.0],
    dwellTime: 10.0
  },
  {
    name: 'Quảng Trường Ký Ức Lịch Sử 35mm',
    region: 'III. Miền Nam & Hải Đảo',
    x: 0.0,
    z: -274.0,
    elevationOffset: 2.6,
    lookAt: [0.0, 6.2, -338.0],
    dwellTime: 9.5
  },
  {
    name: 'Hẻm Núi Trường Sơn Mùa Mưa Bão',
    region: 'III. Miền Nam & Hải Đảo',
    x: 740.0,
    z: -526.0,
    elevationOffset: 9.5,
    lookAt: [740.0, 14.0, -610.0],
    dwellTime: 9.5
  },
  {
    name: 'Quần Đảo Trường Sa — Hải Đăng Song Tử Tây & Chùa Trường Sa',
    region: 'III. Miền Nam & Hải Đảo',
    x: 936.0,
    z: 498.0,
    elevationOffset: 13.5,
    minY: 13.5,
    lookAt: [953.0, 12.2, 546.0],
    dwellTime: 10.5
  },
  {
    name: 'Nhà Giàn DK1 — Cột Mốc Sống Trên Thềm Lục Địa',
    region: 'III. Miền Nam & Hải Đảo',
    x: 1012.0,
    z: 606.0,
    elevationOffset: 13.5,
    minY: 13.5,
    lookAt: [1043.0, 12.0, 581.0],
    dwellTime: 10.0
  },
  {
    name: 'Landmark 81, Cầu Ba Son & Bến Bạch Đằng — TP.HCM',
    region: 'III. Miền Nam & Hải Đảo',
    x: 636.0,
    z: 356.0,
    elevationOffset: 20.0,
    minY: 21.0,
    lookAt: [558.0, 38.0, 318.0],
    dwellTime: 10.5
  },
  {
    name: 'Núi Bà Đen & Tòa Thánh Cao Đài — Tây Ninh',
    region: 'III. Miền Nam & Hải Đảo',
    x: -468.0,
    z: 614.0,
    elevationOffset: 10.5,
    lookAt: [-545.0, 35.5, 694.0],
    dwellTime: 10.5
  }
];

/**
 * Canonical Landmark catalog binding group names, regions, coordinates, and culling radii.
 */
export const VIETNAM_LANDMARK_SPECS: ReadonlyArray<LandmarkSpec> = [
  // Core landmarks
  { id: 'north.khue-van-cac', groupName: 'KhueVanCacComplex', region: 'north', center: [0, 0], radius: 48 },
  { id: 'north.one-pillar', groupName: 'OnePillarPagodaComplex', region: 'north', center: [-48, 22], radius: 36 },
  { id: 'north.turtle-tower', groupName: 'TurtleTowerIslet', region: 'north', center: [52, 22], radius: 42 },
  { id: 'central.golden-bridge', groupName: 'GoldenBridgeComplex', region: 'central', center: [0, -155], radius: 95 },
  { id: 'north.ha-long', groupName: 'HaLongBayComplex', region: 'north', center: [0, -420], radius: 220 },

  // Regional North
  { id: 'north.hoang-thanh', groupName: 'HoangThanhThangLongComplex', region: 'north', center: [0, -84], radius: 55 },
  { id: 'north.lung-cu', groupName: 'LungCuFlagpoleComplex', region: 'north', center: [-410, -360], radius: 48 },
  { id: 'north.fansipan', groupName: 'FansipanSummitComplex', region: 'north', center: [412, -360], radius: 58 },
  { id: 'north.chua-huong', groupName: 'ChuaHuongComplex', region: 'north', center: [210, -185], radius: 55 },
  { id: 'north.den-hung', groupName: 'DenHungComplex', region: 'north', center: [-195, -210], radius: 58 },
  { id: 'north.ba-dinh', groupName: 'BaDinhMausoleumComplex', region: 'north', center: [-940, -120], radius: 95, exclusionRadius: 88 },
  { id: 'north.opera-long-bien', groupName: 'HanoiOperaLongBienComplex', region: 'north', center: [1040, -240], radius: 115, exclusionRadius: 95 },
  { id: 'north.bai-dinh-hoa-lu', groupName: 'BaiDinhHoaLuComplex', region: 'north', center: [460, -640], radius: 110, exclusionRadius: 88 },
  { id: 'north.yen-tu', groupName: 'YenTuSacredMountainComplex', region: 'north', center: [240, -780], radius: 105, exclusionRadius: 78 },

  // Regional Central & Highlands
  { id: 'central.hue-citadel', groupName: 'HueImperialCitadelComplex', region: 'central', center: [-185, 52], radius: 68, exclusionRadius: 40 },
  { id: 'central.hoi-an', groupName: 'HoiAnAncientTownComplex', region: 'central', center: [175, 45], radius: 56, exclusionRadius: 38 },
  { id: 'central.dragon-bridge', groupName: 'DragonBridgeDaNangComplex', region: 'central', center: [335, -35], radius: 118 },
  { id: 'central.son-doong', groupName: 'SonDoongCaveComplex', region: 'central', center: [395, -185], radius: 82 },
  { id: 'central.phong-nha', groupName: 'PhongNhaGrottoComplex', region: 'central', center: [292, -268], radius: 66 },
  { id: 'central.my-son', groupName: 'MySonSanctuaryComplex', region: 'central', center: [-350, -155], radius: 56 },
  { id: 'central.poshanu', groupName: 'PoshanuTowerComplex', region: 'central', center: [435, 95], radius: 42 },
  { id: 'central.da-lat', groupName: 'DaLatLangbiangComplex', region: 'central', center: [-375, 165], radius: 62 },
  { id: 'central.bien-ho', groupName: 'BienHoTNungComplex', region: 'central', center: [-432, 42], radius: 75 },
  { id: 'central.thien-mu', groupName: 'ThienMuPagodaHueComplex', region: 'central', center: [-960, 120], radius: 95, exclusionRadius: 76 },
  { id: 'central.thanh-nha-ho', groupName: 'ThanhNhaHoCitadelComplex', region: 'central', center: [-1120, -360], radius: 105, exclusionRadius: 86 },
  { id: 'central.hoang-sa', groupName: 'HoangSaArchipelagoGroup', region: 'central', center: [1060, 160], radius: 95, exclusionRadius: 68 },

  // Regional South & Islands
  { id: 'south.ben-thanh', groupName: 'BenThanhMarketComplex', region: 'south', center: [-152, 190], radius: 52, exclusionRadius: 48 },
  { id: 'south.independence-palace', groupName: 'IndependencePalaceComplex', region: 'south', center: [0, 250], radius: 66, exclusionRadius: 56 },
  { id: 'south.notre-dame', groupName: 'NotreDameSaigonComplex', region: 'south', center: [138, 190], radius: 52, exclusionRadius: 48 },
  { id: 'south.cu-chi', groupName: 'CuChiTunnelsComplex', region: 'south', center: [-254, 270], radius: 56 },
  { id: 'south.po-nagar', groupName: 'PoNagarNhaTrangComplex', region: 'south', center: [265, 275], radius: 48 },
  { id: 'south.cai-rang', groupName: 'CaiRangFloatingMarketComplex', region: 'south', center: [-72, 365], radius: 62 },
  { id: 'south.tra-su', groupName: 'TraSuMelaleucaForestComplex', region: 'south', center: [-245, 395], radius: 76 },
  { id: 'south.mui-ca-mau', groupName: 'MuiCaMauComplex', region: 'south', center: [0, 482], radius: 56, exclusionRadius: 34 },
  { id: 'south.phu-quoc', groupName: 'PhuQuocIslandComplex', region: 'south', center: [-335, 515], radius: 78, exclusionRadius: 42 },
  { id: 'south.con-dao', groupName: 'ConDaoIslandComplex', region: 'south', center: [335, 510], radius: 78, exclusionRadius: 42 },
  { id: 'south.truong-sa-dk1', groupName: 'TruongSaAndDK1Complex', region: 'south', center: [980, 560], radius: 125, exclusionRadius: 68 },
  { id: 'south.saigon-modern', groupName: 'SaigonModernSkylineComplex', region: 'south', center: [560, 320], radius: 120, exclusionRadius: 76 },
  { id: 'south.tay-ninh', groupName: 'TayNinhSacredComplex', region: 'south', center: [-540, 680], radius: 125, exclusionRadius: 98 },

  // Macro sanctuaries
  { id: 'macro.tam-coc', groupName: 'TamCocMacroKarstValley', region: 'macro', center: [680, -340], radius: 210 },
  { id: 'macro.hoi-an-quarter', groupName: 'HoiAnGrandLanternQuarter', region: 'macro', center: [640, 128], radius: 135 },
  { id: 'macro.hoai-river', groupName: 'HoaiRiverNightPromenade', region: 'macro', center: [775, 248], radius: 120 },
  { id: 'macro.hue-grand-palace', groupName: 'HueGrandImperialPalace', region: 'macro', center: [-692, 80], radius: 145 },
  { id: 'macro.dai-lien-hoa', groupName: 'DaiLienHoaLotusSanctuary', region: 'macro', center: [0, -562], radius: 110 },
  { id: 'macro.duong-lam', groupName: 'DuongLamAncientVillageMacro', region: 'macro', center: [-640, -196], radius: 130 },
  { id: 'macro.long-van', groupName: 'LongVanLacquerValleyMacro', region: 'macro', center: [820, -96], radius: 160 },
  { id: 'macro.dong-son-sun', groupName: 'DongSonSunSanctuaryMacro', region: 'macro', center: [-680, 385], radius: 135 },
  { id: 'macro.tay-nguyen-brocade', groupName: 'TayNguyenBrocadeSanctuaryMacro', region: 'macro', center: [-1160, 480], radius: 140 },
  { id: 'macro.dat-nuoc', groupName: 'DatNuocHeroicCanyonMacro', region: 'macro', center: [-560, -680], radius: 165 },
  { id: 'macro.historical-memory', groupName: 'HistoricalMemoryColonnadeMacro', region: 'macro', center: [0, -338], radius: 95 },
  { id: 'macro.truong-son', groupName: 'TruongSonMonsoonJungleGorge', region: 'macro', center: [740, -595], radius: 195 },
  { id: 'macro.dien-bien', groupName: 'DienBienHighlandCitadelMacro', region: 'macro', center: [-820, -545], radius: 185 },
  { id: 'macro.bach-dang', groupName: 'BachDangGrandArmadaMacro', region: 'macro', center: [-240, -780], radius: 190 }
];
