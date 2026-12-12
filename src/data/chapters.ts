import type { Chapter } from './types'

/**
 * Five historical stages, following the parts of the 2021 textbook
 * "Lịch sử Đảng Cộng sản Việt Nam" (chương I–III, each split in two periods).
 * `roman` is the textbook reference; each stage unlocks one landmark on the island.
 */
export const CHAPTERS: Chapter[] = [
  {
    id: 0,
    roman: 'I.1',
    title: 'Đảng Cộng sản Việt Nam ra đời',
    period: '1920 – 1930',
    topics: [
      'Bối cảnh: khai thác thuộc địa, các phong trào yêu nước',
      'Nguyễn Ái Quốc tìm đường cứu nước',
      'Hội Việt Nam Cách mạng Thanh niên',
      'Ba tổ chức cộng sản năm 1929',
      'Hội nghị thành lập Đảng, Cương lĩnh chính trị đầu tiên',
    ],
  },
  {
    id: 1,
    roman: 'I.2',
    title: 'Lãnh đạo đấu tranh giành chính quyền',
    period: '1930 – 1945',
    topics: [
      'Cao trào 1930–1931, Luận cương tháng 10/1930',
      'Phong trào dân chủ 1936–1939',
      'Chuyển hướng chiến lược 1939–1941, Mặt trận Việt Minh',
      'Cao trào kháng Nhật cứu nước',
      'Tổng khởi nghĩa Tháng Tám 1945',
    ],
  },
  {
    id: 2,
    roman: 'II.1',
    title: 'Xây dựng chính quyền, kháng chiến chống Pháp',
    period: '1945 – 1954',
    topics: [
      'Tình thế "ngàn cân treo sợi tóc"',
      'Hiệp định Sơ bộ, Tạm ước 1946',
      'Toàn quốc kháng chiến, đường lối kháng chiến',
      'Đại hội II (1951)',
      'Điện Biên Phủ, Hiệp định Giơnevơ',
    ],
  },
  {
    id: 3,
    roman: 'II.2',
    title: 'Kháng chiến chống Mỹ, thống nhất đất nước',
    period: '1954 – 1975',
    topics: [
      'Hai miền, hai nhiệm vụ chiến lược',
      'Nghị quyết 15, phong trào Đồng khởi',
      'Đại hội III (1960)',
      '"Chiến tranh đặc biệt", "Chiến tranh cục bộ"',
      'Hiệp định Paris, Đại thắng mùa Xuân 1975',
    ],
  },
  {
    id: 4,
    roman: 'III',
    title: 'Quá độ lên chủ nghĩa xã hội và Đổi mới',
    period: '1975 – nay',
    topics: [
      'Thống nhất nhà nước, Đại hội IV, V',
      'Đại hội VI, đường lối Đổi mới',
      'Cương lĩnh 1991, công nghiệp hóa, hiện đại hóa',
      'Đại hội IX → XIII, hội nhập quốc tế',
      'Thắng lợi và bài học kinh nghiệm',
    ],
  },
]

export const CHAPTER_BY_ID = new Map(CHAPTERS.map((c) => [c.id, c]))

/** Short label such as "Chặng 2 · 1930 – 1945". */
export function chapterLabel(id: number): string {
  const c = CHAPTER_BY_ID.get(id)
  if (!c) return 'Chưa phân loại'
  return `Chặng ${c.id + 1} · ${c.period}`
}
