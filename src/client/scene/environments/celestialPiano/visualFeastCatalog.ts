export type VisualFeastPresetId = 'serene' | 'radiant' | 'grand-feast';

export interface VisualFeastPreset {
  id: VisualFeastPresetId;
  nameVi: string;
  intensity: number;
  activeCount: number;
}

export const VISUAL_FEAST_PRESETS: readonly VisualFeastPreset[] = [
  { id: 'serene', nameVi: 'Thanh Tịnh', intensity: 0.38, activeCount: 40 },
  { id: 'radiant', nameVi: 'Lộng Lẫy', intensity: 0.72, activeCount: 75 },
  { id: 'grand-feast', nameVi: 'Đại Tiệc 100', intensity: 1.0, activeCount: 100 },
];

export interface VisualFeastChapter {
  id: string;
  chapterNumber: number;
  titleVi: string;
  titleEn: string;
  accentHex: string;
  effects: readonly string[];
}

/**
 * 100 Real-Time Audio-Reactive Visual Feast Effects across 10 Orchestrated Chapters (10 x 10 = 100).
 * Every chapter is actively rendered via GPU shaders, InstancedMesh batches, and particle pools.
 */
export const VISUAL_FEAST_CHAPTERS: readonly VisualFeastChapter[] = [
  {
    id: 'cosmic-nebula',
    chapterNumber: 1,
    titleVi: 'Thiên Hà & Tinh Vân',
    titleEn: 'Cosmic Sky & Nebula',
    accentHex: '#818CF8',
    effects: [
      '01. Tinh vân xoắn kép đa tầng',
      '02. Màn lụa cực quang phản ứng cao trào',
      '03. Bầu trời sao lấp lánh 360°',
      '04. Chùm sáng chuẩn tinh (Quasar) đỉnh thiên đỉnh',
      '05. Dải Ngân Hà vắt ngang thánh đường',
      '06. Vầng hào quang siêu tân tinh chân trời',
      '07. Sương mù bụi vũ trụ tầng cao',
      '08. Vành nhật thực thiên quang sau Đại Phong Cầm',
      '09. Lưới chòm sao thiên thể cổ điển',
      '10. Mưa sao băng vệt sáng xé ngang bầu trời',
    ],
  },
  {
    id: 'mirror-lake',
    chapterNumber: 2,
    titleVi: 'Hồ Gương & Giao Thoa',
    titleEn: 'Mirror Lake & Resonance',
    accentHex: '#38BDF8',
    effects: [
      '11. 32 vòng sóng nước giao thoa theo lực gõ',
      '12. Vòng sóng hòa âm thứ cấp lan tỏa',
      '13. Phản chiếu 88 phím đàn trực tiếp trên mặt nước',
      '14. Ánh cực quang phản chiếu uốn lượn dưới hồ',
      '15. Hạt sao lấp lánh gợn sóng trên mặt gương',
      '16. Mạng lưới tụ quang vàng lỏng (Liquid Caustics)',
      '17. Sóng dừng âm trầm (Bass Standing Waves)',
      '18. Sinh vật phù du phát quang dưới đáy nước',
      '19. Chân trời sương mù hòa tan vô cực 2400m',
      '20. Mạn-đà-la thánh nhạc phát sáng dưới đáy hồ',
    ],
  },
  {
    id: 'falling-crystal-notes',
    chapterNumber: 3,
    titleVi: 'Thác Nốt Nhạc Pha Lê',
    titleEn: 'Crystal Note Cascade',
    accentHex: '#7DD3FC',
    effects: [
      '21. Dải nốt lăng kính 8 cạnh GPU Instanced (1024 nốt)',
      '22. Lõi đầu nốt trắng ngọc trai rực sáng điểm chạm',
      '23. Dòng bụi sao chảy ngược trong thân nốt nhạc',
      '24. Khúc xạ viền pha lê Fresnel theo góc nhìn',
      '25. Hiệu ứng kết tụ từ mây tinh vân trên độ cao 236m',
      '26. Cắt tan mượt tại đúng mặt phẳng phím nước',
      '27. Tán sắc lăng kính cầu vồng theo cường độ lực gõ',
      '28. Ánh chớp kim cương trên quãng âm cao',
      '29. Lõi cộng hưởng lam trầm cho tay trái',
      '30. Đuôi sáng mờ tan ảo diệu cuối trường độ nốt',
    ],
  },
  {
    id: 'colossal-water-piano',
    chapterNumber: 4,
    titleVi: 'Đàn Phím Nước 202m',
    titleEn: 'Colossal 202m Liquid Piano',
    accentHex: '#67E8F9',
    effects: [
      '31. 52 phím trắng đá mặt trăng thủy tinh lỏng',
      '32. 36 phím đen hắc diện thạch cao bằng người đi dạo',
      '33. Vật lý lò xo lún bản lề mượt theo lực gõ',
      '34. Vùng bùng sáng điểm chạm trên từng phím',
      '35. Sợi ánh sáng viền Fresnel ngũ sắc dọc thân phím',
      '36. Thấu kính ánh sáng nước lơ lửng dưới gầm đàn',
      '37. Đường chân trời quang sợi trước & sau cầu đàn',
      '38. Cánh cung hào quang đồng tâm hai đầu A0 – C8',
      '39. Đệm hào quang mềm Additive trên từng phím',
      '40. Linh nhân tí hon dạo bước & vệt bụi sao trên phím',
    ],
  },
  {
    id: 'spirit-orchestra',
    chapterNumber: 5,
    titleVi: 'Linh Khí 40 Nhạc Cụ',
    titleEn: '40 Spirit Orchestra Auras',
    accentHex: '#A78BFA',
    effects: [
      '41. Hệ thống linh mạch phát sáng chạy dọc thân nhạc cụ',
      '42. Lớp vỏ ngọc linh khí bán trong suốt Fresnel',
      '43. Nhịp bay lơ lửng hòa âm theo từng dải tần',
      '44. Hơi thở giãn nở cộng hưởng theo nốt nhạc',
      '45. 40 Mạn-đà-la linh trận xoay dưới mặt hồ',
      '46. 40 Vòng hào quang vương miện xoay đỉnh nhạc cụ',
      '47. Xung trầm lan tỏa từ nhóm Đại Hồ Cầm & Tuba',
      '48. Ánh vĩ kéo quang phổ quanh Bộ Dây 10 nhạc cụ',
      '49. Vòng sóng kèn vàng rực quanh Bộ Đồng 8 nhạc cụ',
      '50. Tia chớp tinh quang từ Bộ Gõ & Đại Phong Cầm',
    ],
  },
  {
    id: 'beams-sparks-particles',
    chapterNumber: 6,
    titleVi: 'Cột Sáng & Vũ Điệu Hạt',
    titleEn: 'Beams, Sparks & Particles',
    accentHex: '#5EEAD4',
    effects: [
      '51. 88 cột sáng thể tích vút lên trời theo từng phím',
      '52. 2400 tia lửa pha lê & giọt nước bắn lên từ điểm chạm',
      '53. 36 trụ thạch anh đại phong cầm hai cánh hồ gương',
      '54. 3 dải khuông nhạc 5 dòng phát sáng uốn quanh bầu trời',
      '55. Mưa tàn lửa lông phượng hoàng bay bổng',
      '56. Chuỗi xoắn kép DNA hạt ánh sáng hài hòa',
      '57. Đèn hoa đăng linh khí trôi lấp lánh trên mặt hồ',
      '58. Đàn đom đóm phát quang uốn lượn quanh cầu đàn',
      '59. Cánh hoa ánh sáng rơi chậm từ vòm tinh vân',
      '60. Đài phun tia sáng siêu tân tinh lúc cao trào',
    ],
  },
  {
    id: 'sacred-geometry',
    chapterNumber: 7,
    titleVi: 'Hình Học Thiêng & Vòng Thiên',
    titleEn: 'Sacred Geometry & Rings',
    accentHex: '#FBBF24',
    effects: [
      '61. Vòng thiên cầu Astrolabe khổng lồ xoay trên đỉnh đàn',
      '62. Bánh xe hoàng đạo hòa âm xoay ngược chiều',
      '63. 24 khối bát diện pha lê Metatron lơ lửng',
      '64. Vòng sóng xung kích Torus bung rộng theo Bass',
      '65. Dải ánh sáng xoắn ốc vàng Fibonacci',
      '66. Đèn chùm tinh thể xoay đồng bộ nhịp bản nhạc',
      '67. 24 cột sáng thánh đường dựng dọc chân trời',
      '68. Cổng vòm cộng hưởng đồng tâm phía sau cây đàn',
      '69. Điêu khắc sóng ánh sáng 3D Lissajous giữa không trung',
      '70. Vương miện lăng kính đỉnh thiên đỉnh',
    ],
  },
  {
    id: 'spectral-waveforms',
    chapterNumber: 8,
    titleVi: 'Quang Phổ & Sóng Âm 360°',
    titleEn: '360° Spectral Waveforms',
    accentHex: '#34D399',
    effects: [
      '71. 128 cánh hoa Equalizer bao quanh vòng tròn 360°',
      '72. Dải lụa sóng sin phản chiếu đối xứng hai cánh',
      '73. Vòng cung sóng âm cao tần pha lê trong suốt',
      '74. Dòng năng lượng dải trung chảy uốn lượn mềm mại',
      '75. Vòng mạch đập Sub-Bass lan khắp chân trời',
      '76. Vương miện tán sắc cầu vồng quanh khuông nhạc',
      '77. Vòng pháo hoa quang phổ ánh xạ theo cao độ',
      '78. Đĩa vân sóng đứng Chladni tỏa sáng trên vòm trời',
      '79. 8 cầu vòng hòa âm nối liền Đàn Piano tới 40 Nhạc Cụ',
      '80. Nhịp sao đồng hồ Metronome chớp sáng theo phách',
    ],
  },
  {
    id: 'spirit-creatures-qi',
    chapterNumber: 9,
    titleVi: 'Linh Thú & Dòng Linh Khí',
    titleEn: 'Spirit Creatures & Qi Streams',
    accentHex: '#F472B6',
    effects: [
      '81. Dải cá voi / linh ngư ánh sáng bơi lượn trên không trung',
      '82. Đàn hạc giấy ánh sáng vỗ cánh bay vòng quanh thánh đường',
      '83. Song Long linh khí uốn lượn ôm trọn 40 đại nhạc cụ',
      '84. Sứa ánh sáng thiên giới trôi nổi tỏa xúc tu mềm',
      '85. Màn dây đàn hạc laser quét ngang không gian',
      '86. 48 biểu tượng khóa Sol & nốt nhạc phát sáng bay bổng',
      '87. Đàn bướm linh khí 64 cánh đập theo shader GPU',
      '88. Sao chổi linh châu kéo đuôi sáng quay quỹ đạo',
      '89. Song môn ánh sáng chảy tràn hai cực Đông – Tây',
      '90. Cột xoáy thăng hoa linh khí ngay trên phím Đô giữa (C4)',
    ],
  },
  {
    id: 'cinematic-climax',
    chapterNumber: 10,
    titleVi: 'Cao Trào Điện Ảnh & Quang Học',
    titleEn: 'Cinematic Climax & Optics',
    accentHex: '#FDE047',
    effects: [
      '91. Selective Bloom ngưỡng cao giữ độ sắc nét pha lê',
      '92. Bùng cháy ánh sáng chân trời ở đoạn cao trào',
      '93. 16 chùm tia God-Ray thánh đường tỏa từ nhật thực',
      '94. Vệt lóe ống kính Anamorphic khi đánh hợp âm mạnh',
      '95. Luồng đèn sân khấu quét nhịp nhàng qua dàn giao hưởng',
      '96. Vòm sóng năng lượng bùng nổ tại đỉnh cao trào',
      '97. Viền sắc sai ngũ sắc lấp lánh trên các cạnh pha lê',
      '98. Tia sao bùng sáng đỉnh thiên đỉnh khi chuyển hợp âm',
      '99. Chuyển sắc bầu trời – hồ gương mượt mà theo 3 tâm trạng',
      '100. Hào quang đại hòa tấu "Thiên Đường Đại Giao Hưởng"',
    ],
  },
];

export const TOTAL_VISUAL_FEAST_EFFECTS = VISUAL_FEAST_CHAPTERS.reduce(
  (sum, ch) => sum + ch.effects.length,
  0,
);
