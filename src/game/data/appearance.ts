export interface Option<T extends string> {
  id: T;
  label: string;
}

export const UNIFORM_COLORS = [
  { id: '#4d6246', label: 'เขียวมะกอก' },
  { id: '#3d4f57', label: 'เทาอ่อน' },
  { id: '#5a4a3a', label: 'น้ำตาลทราย' },
  { id: '#2c3a32', label: 'เขียวกลางคืน' },
  { id: '#6b4a45', label: 'น้ำตาลสนิม' },
];

export const ACCENT_COLORS = [
  { id: '#c47d3a', label: 'สีอำพัน' },
  { id: '#a5c878', label: 'เขียวสัญญาณ' },
  { id: '#b84a3c', label: 'แดงเข้ม' },
  { id: '#72c7b8', label: 'ฟ้าเขียว' },
  { id: '#c9c3a8', label: 'ทราย' },
];

export const SKIN_COLORS = [
  { id: '#d6a47c', label: 'ผิวแทน' },
  { id: '#e8c19e', label: 'ผิวอ่อน' },
  { id: '#a87655', label: 'ผิวคล้ำ' },
  { id: '#7a523c', label: 'ผิวเข้ม' },
];

export const HAIR_COLORS = [
  { id: '#2e241e', label: 'ดำถ่าน' },
  { id: '#6b4a2b', label: 'น้ำตาลเกาลัด' },
  { id: '#b5a78c', label: 'บลอนด์อ่อน' },
  { id: '#8f3630', label: 'แดงสนิม' },
];

export const HELMET_OPTIONS: Option<'none' | 'cap' | 'helmet' | 'hood'>[] = [
  { id: 'none', label: 'ไม่สวม' },
  { id: 'cap', label: 'หมวกสนาม' },
  { id: 'helmet', label: 'หมวกยุทธวิธี' },
  { id: 'hood', label: 'ฮู้ดลาดตระเวน' },
];

export const HAIR_OPTIONS: Option<'short' | 'spiked' | 'buzz'>[] = [
  { id: 'short', label: 'สั้น' },
  { id: 'spiked', label: 'ตั้งแหลม' },
  { id: 'buzz', label: 'ตัดเกรียน' },
];

export const ACCESSORY_OPTIONS: Option<'none' | 'scarf' | 'visor' | 'badge'>[] = [
  { id: 'none', label: 'ไม่มี' },
  { id: 'scarf', label: 'ผ้าพันคอ' },
  { id: 'visor', label: 'แว่นเลนส์' },
  { id: 'badge', label: 'เครื่องหมายหน่วย' },
];
