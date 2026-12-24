export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  goal: number;
  reward?: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_mission', name: 'ปฏิบัติการแรก', description: 'ผ่านภารกิจแรกให้สำเร็จ', icon: '⚑', goal: 1 },
  { id: 'survivor', name: 'ผู้รอดชีวิต', description: 'ผ่านด่านโดยไม่เสียชีวิต', icon: '♥', goal: 1 },
  { id: 'sharpshooter', name: 'มือปืนแม่นยำ', description: 'ทำคะแนนอย่างน้อย 3 ดาวในหนึ่งด่าน', icon: '◎', goal: 1, reward: 'ทำคะแนน 3 ดาวเพื่อแสดงความแม่นยำ' },
  { id: 'boss_hunter', name: 'นักล่าบอส', description: 'โค่นบอสประจำด่านสำเร็จ', icon: '✦', goal: 1, reward: 'Blood Moon — สกินอาวุธระดับมหากาพย์ทุกชนิด' },
  { id: 'campaign_complete', name: 'จบสงคราม', description: 'ผ่านครบทั้ง 5 ด่าน', icon: '★', goal: 1 },
  { id: 'perfect_score', name: 'คะแนนสมบูรณ์แบบ', description: 'ทำ 3 ดาวครบทุกด่าน', icon: '✪', goal: 5 },
  { id: 'weapon_standard', name: 'ผู้เชี่ยวชาญ Blaster', description: 'ผ่านด่านด้วย Standard Blaster', icon: '⌁', goal: 1 },
  { id: 'weapon_spread', name: 'ผู้เชี่ยวชาญ Scatter', description: 'ผ่านด่านด้วย Spread Blaster', icon: '⋇', goal: 1 },
  { id: 'weapon_cannon', name: 'ผู้เชี่ยวชาญ Havoc', description: 'ผ่านด่านด้วย Energy Cannon', icon: '◉', goal: 1 },
  { id: 'weapon_rapid', name: 'ผู้เชี่ยวชาญ Viper', description: 'ผ่านด่านด้วย Rapid Blaster', icon: '»', goal: 1 },
  { id: 'weapon_precision', name: 'ผู้เชี่ยวชาญ Longshot', description: 'ผ่านด่านด้วย Precision Blaster', icon: '⌖', goal: 1 },
];
