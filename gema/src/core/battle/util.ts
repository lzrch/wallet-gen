/** Helper bersama engine, AI, dan UI. Logika murni. */
import type { SkillData, StatusId } from '../../schemas';
import type { Konten } from '../konten';
import type { BattleState, Tim, Unit } from './types';

export const STATUS_BURUK: readonly StatusId[] = ['terbakar', 'racun', 'kejut', 'lambat'];

export function lawanDari(t: Tim): Tim {
  return t === 'pemain' ? 'musuh' : 'pemain';
}

export function cariUnit(s: BattleState, id: string | undefined | null): Unit | undefined {
  if (!id) return undefined;
  return s.units.find((u) => u.id === id);
}

/** Gema di arena yang masih bisa bertarung, urut slot. */
export function aktifTim(s: BattleState, tim: Tim): Unit[] {
  return s.units.filter((u) => u.tim === tim && u.slot >= 0 && !u.pingsan).sort((a, b) => a.slot - b.slot);
}

/** Gema cadangan (di rover) yang masih bisa bertarung. */
export function cadanganTim(s: BattleState, tim: Tim): Unit[] {
  return s.units.filter((u) => u.tim === tim && u.slot < 0 && !u.pingsan);
}

export function skillData(k: Konten, id: string): SkillData {
  const sk = k.skill.get(id);
  if (!sk) throw new Error(`Skill tidak dikenal: ${id}`);
  return sk;
}

/** Biaya Semangat setelah diskon wujud kecil (Tunas/Remaja −1). */
export function biayaSemangat(k: Konten, u: Unit, sk: SkillData): number {
  if (sk.sm === 0) return 0;
  return Math.max(0, sk.sm - k.aturan.tahap[u.tahap].diskonSemangat);
}

/** HP yang dibayar kalau Semangat kurang (memaksakan diri): 8% HP maks per poin. */
export function biayaHpPaksa(k: Konten, u: Unit, sk: SkillData): number {
  const kurang = Math.max(0, biayaSemangat(k, u, sk) - u.semangat);
  if (kurang === 0) return 0;
  return Math.ceil(kurang * k.aturan.battle.paksaHpPerPoin * u.hpMaks);
}

/** Skill yang dimiliki unit (4 aktif + khas). Seruduk & Bertahan selalu tersedia terpisah. */
export function daftarSkillUnit(u: Unit): string[] {
  const s = [...u.skill];
  if (u.khas) s.push(u.khas);
  return s;
}

/** Target otomatis pindah: kalau target pingsan/tidak sah, pilih musuh terdekat secara slot. */
export function arahkanTarget(s: BattleState, tim: Tim, targetId: string | undefined): Unit | undefined {
  const lawan = aktifTim(s, lawanDari(tim));
  if (lawan.length === 0) return undefined;
  const t = cariUnit(s, targetId);
  if (t && t.tim !== tim && !t.pingsan && t.slot >= 0) return t;
  const slotAsal = t && t.slot >= 0 ? t.slot : 0;
  return [...lawan].sort((a, b) => Math.abs(a.slot - slotAsal) - Math.abs(b.slot - slotAsal) || a.slot - b.slot)[0];
}

export function jumlahBuruk(u: Unit): number {
  return u.status.filter((s) => STATUS_BURUK.includes(s.id)).length + u.mod.filter((m) => m.nilai < 0).length;
}
