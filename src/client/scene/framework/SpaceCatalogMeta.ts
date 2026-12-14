import type { WorldCatalogEntry } from './types';

export type BuiltInSpaceMeta = Omit<WorldCatalogEntry, 'syncFactory' | 'loadFactory'>;

/**
 * Pure metadata for built-in spaces (zero Three.js or scene-class imports).
 * Used by the LandingPage so initial page load does not pull in Three.js or 3D environments.
 */
export const BUILT_IN_SPACE_META: readonly BuiltInSpaceMeta[] = [
  {
    id: 'space-starry-night',
    slug: 'starry-night',
    aliases: ['starry-night', 'space-starry-night'],
    keywordMatches: ['starry'],
    name: 'The Starry Night',
    viewerTitle: 'The Starry Night',
    viewerSubtitle: 'Saint-Rémy 1889 • StarryNight Horizon Loop',
    gallerySubtitle: 'Vincent van Gogh • Nocturnal Piano, Nylon Guitar, Sax & Cello',
    description:
      'Không gian 3D lấy cảm hứng từ kiệt tác của Vincent van Gogh với bầu trời sao xoáy chuyển động, sườn đồi tĩnh lặng, lối mòn đá cuội ánh đèn làng cổ và hàng cây bách vươn cao trong đêm.',
    accentColor: '#fbbf24',
    gradient: 'linear-gradient(135deg, #050a30 0%, #1e3a8a 55%, #f59e0b 135%)',
    tags: ['GLSL Swirl Sky', 'Photoreal Village & Cobblestone', 'Piano, Guitar & Mellow Sax'],
    tabLabel: 'Starry Night',
    tabTestId: 'switch-space-starry-night',
  },
  {
    id: 'space-cosmic-blackhole',
    slug: 'cosmic-blackhole',
    aliases: ['cosmic-blackhole', 'space-cosmic-blackhole'],
    keywordMatches: ['cosmic', 'blackhole'],
    name: 'Vũ trụ Hố đen & Mặt trời siêu thực',
    viewerTitle: 'Vũ trụ Hố đen & Mặt trời siêu thực',
    viewerSubtitle: "Lunar Observatory • Gravity's Edge Loop",
    gallerySubtitle: 'Lunar Cosmos & Singularity • Warm Brass Horn, Ambient Guitar, Piano & Cello',
    description:
      'Bề mặt Mặt Trăng phủ hố thiên thạch bạc mịn dưới bầu trời hố đen thấu kính hấp dẫn và mặt trời rực sáng, cùng trạm quan sát, xe tự hành rover, cổng dịch chuyển lượng tử và vành đai tiểu hành tinh.',
    accentColor: '#c084fc',
    gradient: 'linear-gradient(135deg, #03020b 0%, #4c1d95 50%, #f59e0b 130%)',
    tags: ['Bề Mặt Mặt Trăng & Hố Thiên Thạch', 'Trạm Vũ Trụ & Cổng Lượng Tử', 'Hố Đen & Mặt Trời'],
    tabLabel: 'Hố đen & Mặt trời',
    tabTestId: 'switch-space-cosmic-blackhole',
  },
  {
    id: 'space-misty-forest',
    slug: 'misty-forest',
    aliases: ['misty-forest', 'space-misty-forest'],
    keywordMatches: ['forest', 'mountain'],
    name: 'Không gian Núi rừng',
    viewerTitle: 'Không gian Núi rừng',
    viewerSubtitle: 'Misty Forest • Forest Loop',
    gallerySubtitle: 'Misty Forest • Fingerpicked Guitar, Bamboo Flute, Horn & Piano',
    description:
      'Thung lũng rừng thông sương sớm ẩn hiện giữa những dãy núi trùng điệp, có dòng suối trong veo róc rách, tiếng chim rừng và giai điệu mộc mạc của guitar, sáo trúc, kèn êm cùng piano.',
    accentColor: '#4ade80',
    gradient: 'linear-gradient(135deg, #0f3d34 0%, #2d6a4f 50%, #a7d7d5 120%)',
    tags: ['420+ Instanced Pines', 'Flowing Mountain Stream', 'Guitar, Bamboo Flute & Piano'],
    tabLabel: 'Núi rừng',
    tabTestId: 'switch-space-misty-forest',
  },
  {
    id: 'space-paradise-sanctuary',
    slug: 'paradise-sanctuary',
    aliases: ['paradise-sanctuary', 'space-paradise-sanctuary'],
    keywordMatches: ['paradise', 'sanctuary', 'heaven'],
    name: 'Thiên đường',
    viewerTitle: 'Thiên đường',
    viewerSubtitle: 'Paradise Sanctuary • Heaven Horizon Loop',
    gallerySubtitle: 'Paradise Sanctuary • Heavenly Harp, Guitar, Flute, Horn & Piano',
    description:
      'Thánh địa bồng bềnh trên biển mây ngọc trai với đền cẩm thạch vàng, cầu vồng cực quang, thác nước giữa tầng không, vườn hoa đào và đàn bồ câu trắng bay lượn.',
    accentColor: '#fcd34d',
    gradient: 'linear-gradient(135deg, #38bdf8 0%, #f9a8d4 52%, #fef08a 115%)',
    tags: ['Marble Rotunda & Falls', 'Aurora Rainbow & Cloud Sea', 'Harp, Guitar, Flute & Choir'],
    tabLabel: 'Thiên đường',
    tabTestId: 'switch-space-paradise',
  },
  {
    id: 'space-ghibli-valley',
    slug: 'ghibli-valley',
    aliases: ['ghibli-valley', 'space-ghibli-valley', 'breezy-meadow', 'space-breezy-meadow'],
    keywordMatches: ['ghibli', 'meadow'],
    name: 'Thế giới Ghibli',
    viewerTitle: 'Thế giới Ghibli',
    viewerSubtitle: 'Ghibli Valley & Breezy Hills • Ghibli Hill Loop',
    gallerySubtitle: 'Ghibli Coastal Valley & Flower Hills • Piano Waltz, Acoustic Guitar & Flugelhorn',
    description:
      'Thung lũng ven biển và đồi hoa cỏ gió thoảng rực nắng với tiệm bánh cối xay gió xoay êm đềm, thảm hoa dại dập dờn, cây cổ thụ linh hồn, vịnh biển ngọc lam và chuyến tàu ven bờ.',
    accentColor: '#2dd4bf',
    gradient: 'linear-gradient(135deg, #0284c7 0%, #2dd4bf 55%, #fb7185 130%)',
    tags: ['Đồi Hoa & Thung Lũng Ghibli', 'Cối Xay Gió & Tàu Biển', 'Piano, Guitar & Flugelhorn Waltz'],
    tabLabel: 'Ghibli',
    tabTestId: 'switch-space-ghibli',
  },
  {
    id: 'space-vietnam-heritage',
    slug: 'vietnam-heritage',
    aliases: ['vietnam-heritage', 'space-vietnam-heritage'],
    keywordMatches: ['vietnam'],
    name: 'Việt Nam Kỳ Vĩ: Danh Thắng Di Sản',
    viewerTitle: 'Việt Nam Kỳ Vĩ: Danh Thắng Di Sản',
    viewerSubtitle: '30 Địa Danh Bắc · Trung · Nam & Hải Đảo • Nhạc nền Việt Nam Loop',
    gallerySubtitle: 'Vietnam Heritage • Đàn Tranh, Sáo Trúc Ngũ Cung, Piano & Cello',
    description:
      'Hành trình quy tụ những danh thắng di sản Việt Nam: Cầu Vàng Bà Nà, Khuê Văn Các, Chùa Một Cột trên đầm sen, Tháp Rùa Hồ Gươm, ruộng bậc thang Tây Bắc và Vịnh Hạ Long với thuyền buồm cánh dơi.',
    accentColor: '#f43f5e',
    gradient: 'linear-gradient(135deg, #0f172a 0%, #be123c 48%, #f59e0b 125%)',
    tags: ['Cầu Vàng & Hạ Long', 'Khuê Văn Các & Một Cột', 'Đàn Tranh & Sáo Trúc'],
    tabLabel: 'Việt Nam',
    tabTestId: 'switch-space-vietnam',
  },
  {
    id: 'space-lantern-night',
    slug: 'lantern-night',
    aliases: ['lantern-night', 'space-lantern-night'],
    keywordMatches: ['lantern', 'hoa-dang', 'hoadang'],
    name: 'Đêm Hoa Đăng & Đèn Trời',
    viewerTitle: 'Đêm Hoa Đăng & Đèn Trời',
    viewerSubtitle: 'Biển Đêm Đen Mực • Hoa Đăng Gợn Sóng & Đèn Lồng Bay',
    gallerySubtitle: 'Lantern Night Void • Floating Lotus Lanterns & Sky Lantern Reflections',
    description:
      'Mặt nước đêm đen như mực hòa làm một với bầu trời, nơi hàng trăm hoa đăng trôi êm tạo gợn sóng vàng ấm và biển đèn trời lững lờ bay lên, soi bóng xuống mặt gương nước tĩnh lặng.',
    accentColor: '#f59e0b',
    gradient: 'linear-gradient(135deg, #010103 0%, #1c0c04 52%, #f59e0b 135%)',
    tags: ['420 Đèn Lồng Bay', '180 Hoa Đăng Gợn Sóng', 'Gương Nước Phản Chiếu'],
    tabLabel: 'Đêm Hoa Đăng',
    tabTestId: 'switch-space-lantern-night',
  },
  {
    id: 'space-wind-chime-sanctuary',
    slug: 'wind-chime-sanctuary',
    aliases: ['wind-chime-sanctuary', 'space-wind-chime-sanctuary', 'vuon-chuong-gio'],
    keywordMatches: ['wind-chime', 'chime', 'chuong-gio'],
    name: 'Vườn Chuông Gió Thanh Tịnh',
    viewerTitle: 'Vườn Chuông Gió Thanh Tịnh',
    viewerSubtitle: '3000m×3000m Đại Quần Thể • Chùa Cổ · Công Viên · Rừng Tre · Hoa Anh Đào',
    gallerySubtitle: 'Wind Chime Sanctuary • 5 Phân Khu Văn Hóa & 3 Kiểu Chuông Gió',
    description:
      'Quần thể vườn chuông gió thanh tịnh rộng lớn với 5 phân khu: Quảng trường Chuông Gió Furin Nhật Bản, Chùa Cổ Ngũ Tầng, Rừng Tre suối sen cùng bồ câu trắng, Vườn Hoa Anh Đào và Công Viên Đại Cảnh.',
    accentColor: '#f472b6',
    gradient: 'linear-gradient(135deg, #065f46 0%, #0ea5e9 52%, #f472b6 130%)',
    tags: ['5 Phân Khu (3000m)', '3 Kiểu Chuông Gió', '100K+ Khách Tham Quan'],
    tabLabel: 'Chuông Gió',
    tabTestId: 'switch-space-wind-chime',
  },
  {
    id: 'space-infinity-castle',
    slug: 'infinity-castle',
    aliases: ['infinity-castle', 'space-infinity-castle', 'vo-han-thanh'],
    keywordMatches: ['infinity', 'castle', 'vo-han-thanh', 'nakime'],
    name: 'Vô Hạn Thành: Infinity Castle',
    viewerTitle: 'Vô Hạn Thành: Infinity Castle',
    viewerSubtitle: 'Không Gian Phi Hình Học Vô Tận • Biwa Shift Loop',
    gallerySubtitle: 'Infinity Castle • Non-Euclidean Shoji Towers, Lantern Chasm & Biwa Shifts',
    description:
      'Pháo đài phi hình học trải dài bất tận giữa vực thẳm đỏ thẫm, quy tụ các tháp shoji đảo ngược trọng lực, sân khấu tỳ bà vàng, cầu thang liên thông, hoa tử đằng phát sáng và những nhịp chuyển dịch theo tiếng đàn Biwa.',
    accentColor: '#f59e0b',
    gradient: 'linear-gradient(135deg, #160607 0%, #7f1d1d 52%, #f59e0b 130%)',
    tags: ['Kiến Trúc Phi Hình Học', 'Chuyển Dịch Đàn Biwa', 'Vực Thẳm Shoji & Hoa Tử Đằng'],
    tabLabel: 'Vô Hạn Thành',
    tabTestId: 'switch-space-infinity-castle',
  },
  {
    id: 'space-van-gogh-sunflower',
    slug: 'van-gogh-sunflower',
    aliases: [
      'van-gogh-sunflower',
      'space-van-gogh-sunflower',
      'sunflower-field',
      'arles-sunflower',
      'canh-dong-hoa-huong-duong',
    ],
    keywordMatches: ['sunflower', 'arles', 'huong-duong'],
    name: 'Cánh Đồng Hoa Hướng Dương Arles 1888',
    viewerTitle: 'Cánh Đồng Hoa Hướng Dương Arles 1888',
    viewerSubtitle: 'Vincent van Gogh • Impasto Sunflowers & Spire Church Loop',
    gallerySubtitle: 'Arles 1888 • 11.500 Hoa Hướng Dương Impasto, Nhà Thờ Tháp Nhọn & Cối Xay Gió',
    description:
      'Bức tranh sơn dầu impasto vùng Arles 1888 của Vincent van Gogh bước vào không gian 3D: biển hoa hướng dương rực vàng đung đưa trong gió Mistral, bầu trời xoáy sắc vàng và xanh ngọc, nhà thờ tháp nhọn, ngôi nhà vàng La Maison Jaune và cối xay gió trên đồi cây bách.',
    accentColor: '#eab308',
    gradient: 'linear-gradient(135deg, #1e3a2f 0%, #ca8a04 52%, #fef08a 130%)',
    tags: ['Sơn Dầu Impasto Arles', '11.500 Hoa Hướng Dương', 'Nhà Thờ Tháp Nhọn & Cối Xay Gió'],
    tabLabel: 'Hướng Dương',
    tabTestId: 'switch-space-van-gogh-sunflower',
  },
  {
    id: 'space-ink-wash-sanctuary',
    slug: 'ink-wash-sanctuary',
    aliases: ['ink-wash-sanctuary', 'space-ink-wash-sanctuary', 'son-thuy-mac', 'tranh-thuy-mac'],
    keywordMatches: ['ink-wash', 'ink', 'son-thuy-mac', 'thuy-mac'],
    name: 'Sơn Thủy Mặc: Thế Giới Thủy Mặc Sống',
    viewerTitle: 'Sơn Thủy Mặc: Thế Giới Thủy Mặc Sống',
    viewerSubtitle: 'Cuộn Tranh Thủy Mặc Sống • Nét Mực Loang Giấy Dó',
    gallerySubtitle: 'Ink-Wash Sanctuary • Xuan Paper Sky, Ink Mist, Dragon Gate & Cranes',
    description:
      'Bước vào cuộn tranh thủy mặc sống nơi nét mực loang mở theo từng bước chân trên nền giấy dó cổ, quy tụ Lầu Thủy Tạ, Cầu Mực Vòm Cong, Long Môn Hóa Rồng, Kỳ Bàn Cờ Vây và Song Hạc Thiên Niên.',
    accentColor: '#c8231c',
    gradient: 'linear-gradient(135deg, #f4efe6 0%, #9ca3af 55%, #c8231c 130%)',
    tags: ['Tranh Thủy Mặc NPR', 'Nét Mực Loang Giấy Dó', 'Long Môn & Kỳ Bàn Cờ Vây'],
    tabLabel: 'Sơn Thủy Mặc',
    tabTestId: 'switch-space-ink-wash',
  },
  {
    id: 'space-kaleidoscope-sanctuary',
    slug: 'kaleidoscope-sanctuary',
    aliases: ['kaleidoscope-sanctuary', 'space-kaleidoscope-sanctuary', 'kinh-van-hoa'],
    keywordMatches: ['kaleidoscope', 'kinh-van-hoa', 'mirror'],
    name: 'Kính Vạn Hoa & Gương Vô Cực',
    viewerTitle: 'Kính Vạn Hoa & Gương Vô Cực',
    viewerSubtitle: 'Thánh Đường Quang Học 464m • 4 Chủ Đề Gương Vô Cực',
    gallerySubtitle: 'Kaleidoscope Sanctuary • KIFS Fractals, Dichroic Crystals & Infinity Mirrors',
    description:
      'Bước vào thánh đường quang học gương vô cực 464m với lõi hắc diện thạch phản xạ 360°, giếng gương 48 tầng sâu hun hút, cổng thị sai Kusama và 4 chủ đề ánh sáng tùy biến.',
    accentColor: '#F3D08B',
    gradient: 'linear-gradient(135deg, #030710 0%, #0f3d42 52%, #ffd17a 130%)',
    tags: ['Gương Vô Cực 48 Tầng', 'Pha Lê Tán Sắc', '4 Chủ Đề Quang Học'],
    tabLabel: 'Kính Vạn Hoa',
    tabTestId: 'switch-space-kaleidoscope',
  },
  {
    id: 'space-celestial-piano-sanctuary',
    slug: 'celestial-piano-sanctuary',
    aliases: ['celestial-piano-sanctuary', 'space-celestial-piano-sanctuary', 'dai-duong-cam'],
    keywordMatches: ['celestial', 'piano', 'dai-duong-cam'],
    name: 'Đại Dương Cầm & Giao Hưởng Linh Khí',
    viewerTitle: 'Đại Dương Cầm & Giao Hưởng Linh Khí',
    viewerSubtitle: 'Cây Cầu Đàn 88 Phím 202m • 6 Chủ Đề Sắc Màu Âm Nhạc',
    gallerySubtitle: 'Celestial Piano • 88-Key Water Bridge, Falling Notes & Symphony Realms',
    description:
      'Cây cầu đại dương cầm 88 phím bằng nước phát sáng giữa mặt hồ gương vô tận, nơi từng nốt nhạc rơi đánh thức vòng sóng ánh sáng cùng 40 nhạc cụ giao hưởng khổng lồ và 6 chủ đề sắc màu.',
    accentColor: '#7DD3FC',
    gradient: 'linear-gradient(135deg, #030714 0%, #0c4a6e 52%, #ffd166 130%)',
    tags: ['Cầu Đàn 88 Phím', 'Nốt Nhạc Rơi & Sóng Ánh Sáng', '6 Chủ Đề Sắc Màu'],
    tabLabel: 'Đại Dương Cầm',
    tabTestId: 'switch-space-celestial-piano',
  },
  {
    id: 'space-infinity-sea',
    slug: 'infinity-sea',
    aliases: ['infinity-sea', 'space-infinity-sea', 'bien-vo-cuc'],
    keywordMatches: ['infinity-sea', 'bien-vo-cuc', 'salt-flat'],
    name: 'Biển Vô Cực — Infinity Sea',
    viewerTitle: 'Biển Vô Cực — Infinity Sea',
    viewerSubtitle: 'Mặt Gương Muối Vô Tận • 3 Khí Quyển Bầu Trời',
    gallerySubtitle: 'Infinity Sea • Planar Mirror Reflections, Comet Sky & Ripple Wake',
    description:
      'Dạo bước trên mặt biển muối phẳng lặng như gương kéo dài vô tận với phản chiếu thời gian thực, sóng nước gợn theo bước chân, sao chổi rực sáng và 3 bầu trời bình minh, hoàng hôn, tinh hà.',
    accentColor: '#FFB36B',
    gradient: 'linear-gradient(135deg, #113068 0%, #f094a8 55%, #fff7e2 130%)',
    tags: ['Gương Biển Phản Chiếu Thực', 'Sóng Gợn Tương Tác', '3 Khí Quyển Bầu Trời'],
    tabLabel: 'Biển Vô Cực',
    tabTestId: 'switch-space-infinity-sea',
  },
  {
    id: 'space-ceramic-world',
    slug: 'ceramic-world',
    aliases: ['ceramic-world', 'space-ceramic-world', 'gom-su-viet', 'bon-mien-chat-men'],
    keywordMatches: ['ceramic', 'gom-su', 'chu-dau', 'bat-trang'],
    name: 'Thế Giới Gốm Sứ: Bốn Miền Chất Men',
    viewerTitle: 'Thế Giới Gốm Sứ: Bốn Miền Chất Men',
    viewerSubtitle: 'Chu Đậu · Bát Tràng · Phù Lãng · Bàu Trúc • 800 Tuyệt Tác Gốm',
    gallerySubtitle: 'Vietnamese Ceramic World • 4 Glaze Realms & 800 Monumental Vessels',
    description:
      'Khám phá 4 vùng đất gốm sứ cổ truyền Việt Nam — Chu Đậu men tro trấu hoa lam, Bát Tràng men rạn men ngọc, Phù Lãng men da lươn và Bàu Trúc đất nung Chăm — với 800 tuyệt tác gốm quy mô lớn.',
    accentColor: '#25528A',
    gradient: 'linear-gradient(135deg, #1e3a5f 0%, #c9963a 55%, #f5efe0 130%)',
    tags: ['4 Miền Chất Men Việt', '800 Tác Phẩm Gốm Sứ', 'Tháp Vòm Tứ Men'],
    tabLabel: 'Gốm Sứ Việt',
    tabTestId: 'switch-space-ceramic-world',
  },
  {
    id: 'space-mother-of-pearl-world',
    slug: 'mother-of-pearl-world',
    aliases: ['mother-of-pearl-world', 'space-mother-of-pearl-world', 'kham-trai', 'son-thep'],
    keywordMatches: ['mother-of-pearl', 'kham-trai', 'son-thep', 'lacquer'],
    name: 'Thế Giới Khảm Trai & Sơn Thếp',
    viewerTitle: 'Thế Giới Khảm Trai & Sơn Thếp',
    viewerSubtitle: '20 Phân Khu Hoàng Kim • 364 Tác Phẩm Ốc Xà Cừ & Sơn Mài',
    gallerySubtitle: 'Mother of Pearl & Gilded Sanctuary • 20 Heritage Realms',
    description:
      'Quần thể đêm sơn mài đen và vàng hoàng kim rộng 20 phân khu trưng bày 364 tác phẩm khảm trai, khảm ốc xà cừ ngũ sắc và 36 công trình kiến trúc di sản Việt Nam dưới ánh trăng ngọc.',
    accentColor: '#d4a238',
    gradient: 'linear-gradient(135deg, #0f0a06 0%, #7c2d12 52%, #d4a238 130%)',
    tags: ['Khảm Ốc Xà Cừ Ngũ Sắc', 'Sơn Son Thếp Vàng', '20 Phân Khu Di Sản'],
    tabLabel: 'Khảm Trai',
    tabTestId: 'switch-space-mother-of-pearl',
  },
  {
    id: 'space-dong-ho-world',
    slug: 'dong-ho-world',
    aliases: ['dong-ho-world', 'space-dong-ho-world', 'tranh-dong-ho', 'hon-moc-ban'],
    keywordMatches: ['dong-ho', 'moc-ban', 'woodblock'],
    name: 'Hồn Mộc Bản Đông Hồ',
    viewerTitle: 'Hồn Mộc Bản Đông Hồ',
    viewerSubtitle: '200 Tranh Dân Gian Giấy Dó Quét Điệp • Làng Tranh Sống Động',
    gallerySubtitle: 'Dong Ho Woodblock World • 200 Folk Prints & Living Village Biomes',
    description:
      'Bước vào thế giới tranh dân gian Đông Hồ trên nền giấy dó quét điệp vàng ấm áp, quy tụ 200 tác phẩm mộc bản nguyên bản, kiến trúc làng quê Bắc Bộ và các nhân vật tranh bước ra chuyển động.',
    accentColor: '#c8231c',
    gradient: 'linear-gradient(135deg, #78350f 0%, #d97706 52%, #fef3c7 130%)',
    tags: ['200 Tranh Đông Hồ Gốc', 'Giấy Dó Quét Điệp', 'Sinh Vật & Làng Quê Sống'],
    tabLabel: 'Đông Hồ',
    tabTestId: 'switch-space-dong-ho',
  },
];

export interface LocalizedSpaceText {
  name: string;
  viewerTitle: string;
  viewerSubtitle: string;
  description: string;
  tags: readonly string[];
  tabLabel: string;
}

const SPACE_META_EN: Record<string, LocalizedSpaceText> = {
  'starry-night': {
    name: 'The Starry Night',
    viewerTitle: 'The Starry Night',
    viewerSubtitle: 'Saint-Rémy 1889 • Starry Night Loop',
    description:
      'A 3D world inspired by Vincent van Gogh with a swirling night sky, quiet rolling hills, lantern-lit cobblestone paths, and tall cypress trees under the stars.',
    tags: ['Swirling Starry Sky', 'Cobblestone Village', 'Piano, Guitar & Sax'],
    tabLabel: 'Starry Night',
  },
  'cosmic-blackhole': {
    name: 'Cosmic Black Hole & Solar Sanctuary',
    viewerTitle: 'Cosmic Black Hole & Solar Sanctuary',
    viewerSubtitle: "Lunar Observatory • Gravity's Edge Loop",
    description:
      'A silver cratered lunar surface beneath a gravitational-lens black hole and blazing sun, featuring an observatory base, rover, quantum portal, and drifting asteroid belt.',
    tags: ['Lunar Surface & Craters', 'Space Station & Portal', 'Black Hole & Sun'],
    tabLabel: 'Black Hole & Sun',
  },
  'misty-forest': {
    name: 'Misty Mountain Forest',
    viewerTitle: 'Misty Mountain Forest',
    viewerSubtitle: 'Misty Forest • Forest Loop',
    description:
      'A morning-mist pine valley nestled between layered mountain ridges with a clear flowing stream, birdsong, and gentle acoustic guitar, bamboo flute, horn, and piano.',
    tags: ['Pine Forest Valley', 'Mountain Stream', 'Guitar, Flute & Piano'],
    tabLabel: 'Misty Forest',
  },
  'paradise-sanctuary': {
    name: 'Paradise Sanctuary',
    viewerTitle: 'Paradise Sanctuary',
    viewerSubtitle: 'Paradise Sanctuary • Heaven Horizon Loop',
    description:
      'A floating sanctuary above a pearlescent sea of clouds with a golden marble rotunda, aurora rainbow, cascading sky waterfalls, peach blossom gardens, and white doves.',
    tags: ['Marble Rotunda & Falls', 'Aurora & Cloud Sea', 'Harp, Flute & Choir'],
    tabLabel: 'Paradise',
  },
  'ghibli-valley': {
    name: 'Ghibli Coastal Valley',
    viewerTitle: 'Ghibli Coastal Valley',
    viewerSubtitle: 'Ghibli Valley & Breezy Hills • Hill Loop',
    description:
      'Sunlit coastal meadows and breezy flower hills with a gently turning bakery windmill, swaying wildflower carpets, an ancient spirit tree, turquoise bay, and seaside train.',
    tags: ['Coastal Flower Hills', 'Windmill & Seaside Train', 'Piano & Guitar Waltz'],
    tabLabel: 'Ghibli Valley',
  },
  'vietnam-heritage': {
    name: 'Majestic Vietnam: Heritage Landmarks',
    viewerTitle: 'Majestic Vietnam: Heritage Landmarks',
    viewerSubtitle: '30 Heritage Landmarks • Vietnamese Instrumental Loop',
    description:
      'A journey through iconic Vietnamese heritage landmarks: Golden Bridge in Ba Na Hills, Khue Van Cac, One Pillar Pagoda on a lotus pond, Turtle Tower, Northwest rice terraces, and Ha Long Bay.',
    tags: ['Golden Bridge & Ha Long', 'Khue Van Cac & Pagoda', 'Dan Tranh & Bamboo Flute'],
    tabLabel: 'Vietnam Heritage',
  },
  'lantern-night': {
    name: 'Lantern Night & Sky Lanterns',
    viewerTitle: 'Lantern Night & Sky Lanterns',
    viewerSubtitle: 'Inky Night Mirror • Lotus & Sky Lanterns',
    description:
      'An inky night sky merging seamlessly with still dark waters, where drifting lotus lanterns cast warm golden ripples and hundreds of sky lanterns rise and reflect across the mirror surface.',
    tags: ['Rising Sky Lanterns', 'Floating Lotus Lanterns', 'Mirror Water Reflections'],
    tabLabel: 'Lantern Night',
  },
  'wind-chime-sanctuary': {
    name: 'Serene Wind Chime Sanctuary',
    viewerTitle: 'Serene Wind Chime Sanctuary',
    viewerSubtitle: 'Grand Sanctuary • Pagoda · Park · Bamboo Grove · Cherry Blossoms',
    description:
      'An expansive wind chime sanctuary uniting five serene districts: Furin Wind Chime Plaza, Five-Tier Pagoda, Bamboo Grove with lotus stream and white doves, Cherry Blossom Garden, and Grand Park.',
    tags: ['5 Cultural Districts', '3 Wind Chime Styles', 'Bamboo & Cherry Blossoms'],
    tabLabel: 'Wind Chime',
  },
  'infinity-castle': {
    name: 'Infinity Castle',
    viewerTitle: 'Infinity Castle',
    viewerSubtitle: 'Endless Non-Euclidean Fortress • Biwa Shift Loop',
    description:
      'A boundless non-Euclidean fortress suspended in a crimson abyss, featuring gravity-defying shoji towers, a golden biwa stage, interconnected staircases, glowing wisteria, and shifting halls.',
    tags: ['Non-Euclidean Towers', 'Biwa Architectural Shifts', 'Shoji & Glowing Wisteria'],
    tabLabel: 'Infinity Castle',
  },
  'van-gogh-sunflower': {
    name: 'Sunflower Field Arles 1888',
    viewerTitle: 'Sunflower Field Arles 1888',
    viewerSubtitle: 'Vincent van Gogh • Impasto Sunflowers & Spire Church',
    description:
      'Step inside Vincent van Gogh’s 1888 Arles oil painting: golden impasto sunflowers swaying in the Mistral breeze, swirling yellow and turquoise skies, a spire church, the Yellow House, and a hillside windmill.',
    tags: ['Arles Impasto Oil Style', 'Swaying Sunflowers', 'Spire Church & Windmill'],
    tabLabel: 'Sunflowers',
  },
  'ink-wash-sanctuary': {
    name: 'Ink-Wash Mountain Sanctuary',
    viewerTitle: 'Ink-Wash Mountain Sanctuary',
    viewerSubtitle: 'Living Ink-Wash Scroll • Xuan Paper & Flowing Ink',
    description:
      'Walk through a living ink-wash scroll where brushstrokes bloom across textured paper, featuring a lakeside pavilion, arched ink bridge, Dragon Gate, Go courtyard, and soaring cranes.',
    tags: ['Living Ink-Wash Art', 'Flowing Brushstrokes', 'Dragon Gate & Cranes'],
    tabLabel: 'Ink-Wash',
  },
  'kaleidoscope-sanctuary': {
    name: 'Kaleidoscope & Infinity Mirror Sanctuary',
    viewerTitle: 'Kaleidoscope & Infinity Mirror Sanctuary',
    viewerSubtitle: '464m Optical Chamber • 4 Color Themes & 3 View Modes',
    description:
      'Enter an architectural sanctuary of infinity mirrors with a 360-degree obsidian core, 48-tier vertical infinity well, Kusama parallax portals, and three live optical viewing modes.',
    tags: ['48-Tier Infinity Well', 'Dichroic Crystals', '3 Optical Modes'],
    tabLabel: 'Kaleidoscope',
  },
  'celestial-piano-sanctuary': {
    name: 'Celestial Piano & Symphonic Sanctuary',
    viewerTitle: 'Celestial Piano & Symphonic Sanctuary',
    viewerSubtitle: '202m 88-Key Water Bridge • 6 Harmonic Moods',
    description:
      'Walk across a monumental 88-key luminous water piano bridge over a mirror lake where falling notes ignite concentric ripples amidst 40 colossal orchestral monuments.',
    tags: ['88-Key Water Bridge', 'Falling Note Ripples', '6 Color Moods'],
    tabLabel: 'Celestial Piano',
  },
  'infinity-sea': {
    name: 'Infinity Sea',
    viewerTitle: 'Infinity Sea',
    viewerSubtitle: 'Boundless Mirror Salt Flat • 3 Sky Presets',
    description:
      'Glide across a boundless mirror salt-flat sea with real-time planar reflections, interactive footstep ripples, sweeping comets, and three atmospheric sky presets.',
    tags: ['Planar Mirror Sea', 'Interactive Ripples', '3 Sky Presets'],
    tabLabel: 'Infinity Sea',
  },
  'ceramic-world': {
    name: 'Vietnamese Ceramic World: Four Glaze Realms',
    viewerTitle: 'Vietnamese Ceramic World: Four Glaze Realms',
    viewerSubtitle: 'Chu Dau · Bat Trang · Phu Lang · Bau Truc • 800 Works',
    description:
      'Explore four historic Vietnamese ceramic traditions across interconnected landscapes featuring 800 monumental vessels and architectural glaze landmarks.',
    tags: ['Four Glaze Realms', '800 Ceramic Works', 'Interactive Inspection'],
    tabLabel: 'Ceramics',
  },
  'mother-of-pearl-world': {
    name: 'Mother of Pearl & Gilded Sanctuary',
    viewerTitle: 'Mother of Pearl & Gilded Sanctuary',
    viewerSubtitle: '20 Gilded Heritage Realms • 364 Inlay & Lacquer Works',
    description:
      'A nocturnal Vietnamese lacquer and gilded sanctuary spanning 20 realms with iridescent mother-of-pearl artworks, lotus lakes, and live craft-finish tuning.',
    tags: ['Iridescent Mother-of-Pearl', 'Gilded Lacquer', '20 Heritage Realms'],
    tabLabel: 'Mother of Pearl',
  },
  'dong-ho-world': {
    name: 'Dong Ho Woodblock Print World',
    viewerTitle: 'Dong Ho Woodblock Print World',
    viewerSubtitle: '200 Folk Prints on Scallop-Shell Paper • Living Village',
    description:
      'Step into a warm scallop-shell paper village bringing 200 traditional Dong Ho woodblock prints and folk creatures to life with interactive inspection and scaling.',
    tags: ['200 Folk Woodblock Prints', 'Living Folk Creatures', 'Interactive Scale'],
    tabLabel: 'Dong Ho',
  },
};

export function getLocalizedSpaceMeta(
  meta: BuiltInSpaceMeta,
  locale: 'en' | 'vi'
): LocalizedSpaceText {
  if (locale === 'en') {
    const en = SPACE_META_EN[meta.slug];
    if (en) return en;
  }
  return {
    name: meta.name,
    viewerTitle: meta.viewerTitle,
    viewerSubtitle: meta.viewerSubtitle,
    description: meta.description,
    tags: meta.tags,
    tabLabel: meta.tabLabel,
  };
}

export function getBuiltInSpaceMeta(): readonly BuiltInSpaceMeta[] {
  return BUILT_IN_SPACE_META;
}
