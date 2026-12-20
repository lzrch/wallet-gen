/**
 * Model tampilan battle: salinan ringan state unit yang diperbarui event demi
 * event selama animasi diputar, sehingga HP/Semangat di layar turun tepat saat
 * pukulan terlihat. Setelah semua event selesai, model disamakan lagi dengan
 * state asli dari mesin battle. Murni (tanpa DOM), jadi bisa dites.
 */
import type { BattleEvent, BattleState, Tim } from '../../core/battle/types';
import type { ElemenId, StatusId } from '../../schemas';

export interface UnitTampil {
  id: string;
  tim: Tim;
  wujud: string;
  level: number;
  hp: number;
  hpMaks: number;
  semangat: number;
  slot: number;
  pingsan: boolean;
  status: StatusId[];
  perisai: number;
  kebal: boolean;
  kuda: string | null;
  bertahan: boolean;
  menyiapkan: { skill: string; target: string | null } | null;
  retakan: ElemenId[] | null;
  retakanAwal: ElemenId[] | null;
  pecah: boolean;
  hampa: boolean;
  bos: boolean;
}

export type ModelTampil = Map<string, UnitTampil>;

export function modelDari(s: BattleState): ModelTampil {
  const m: ModelTampil = new Map();
  for (const u of s.units) {
    m.set(u.id, {
      id: u.id,
      tim: u.tim,
      wujud: u.wujud,
      level: u.level,
      hp: u.hp,
      hpMaks: u.hpMaks,
      semangat: u.semangat,
      slot: u.slot,
      pingsan: u.pingsan,
      status: u.status.map((x) => x.id),
      perisai: u.perisai,
      kebal: u.kebal,
      kuda: u.kuda?.skill ?? null,
      bertahan: u.bertahan > 0,
      menyiapkan: u.menyiapkan ? { ...u.menyiapkan } : null,
      retakan: u.retakan ? [...u.retakan] : null,
      retakanAwal: u.retakanAwal ? [...u.retakanAwal] : null,
      pecah: !!u.pecah,
      hampa: !!u.retakanAwal,
      bos: u.tipe === 'bos',
    });
  }
  return m;
}

/** Terapkan satu event ke model tampilan. Mengembalikan id unit yang berubah. */
export function terapkanEvent(m: ModelTampil, ev: BattleEvent): string[] {
  const u = (id: string | null | undefined) => (id ? m.get(id) : undefined);
  switch (ev.t) {
    case 'giliran': {
      // Kuda-kuda & Bertahan habis di awal giliran pemiliknya.
      const x = u(ev.unit);
      if (x && !ev.gelombang) {
        x.kuda = null;
        x.bertahan = false;
      }
      return x ? [x.id] : [];
    }
    case 'semangat': {
      const x = u(ev.unit);
      if (x) x.semangat = ev.nilai;
      return x ? [x.id] : [];
    }
    case 'paksa': {
      const x = u(ev.unit);
      if (x) x.hp = ev.hp;
      return x ? [x.id] : [];
    }
    case 'damage': {
      const x = u(ev.target);
      if (x) {
        x.hp = ev.hp;
        x.perisai = Math.max(0, x.perisai - ev.diserapPerisai);
      }
      return x ? [x.id] : [];
    }
    case 'heal': {
      const x = u(ev.target);
      if (x) x.hp = ev.hp;
      return x ? [x.id] : [];
    }
    case 'perisai': {
      const x = u(ev.target);
      if (x) x.perisai = ev.jumlah; // event membawa nilai perisai baru, bukan tambahan
      return x ? [x.id] : [];
    }
    case 'kebal': {
      const x = u(ev.target);
      if (x) x.kebal = ev.aktif;
      return x ? [x.id] : [];
    }
    case 'status': {
      const x = u(ev.target);
      if (!x) return [];
      x.status = x.status.filter((s) => s !== ev.status);
      if (ev.aktif) x.status.push(ev.status);
      return [x.id];
    }
    case 'hapusBuruk': {
      const x = u(ev.target);
      if (x) x.status = x.status.filter((s) => s !== 'terbakar' && s !== 'racun' && s !== 'kejut' && s !== 'lambat');
      return x ? [x.id] : [];
    }
    case 'kuda': {
      const x = u(ev.unit);
      if (x) x.kuda = ev.skill;
      return x ? [x.id] : [];
    }
    case 'bertahan': {
      const x = u(ev.unit);
      if (x) x.bertahan = true;
      return x ? [x.id] : [];
    }
    case 'balas': {
      const x = u(ev.unit);
      if (x) x.kuda = null;
      return x ? [x.id] : [];
    }
    case 'retak': {
      const x = u(ev.target);
      if (x?.retakan) {
        const i = x.retakan.indexOf(ev.elemen);
        if (i >= 0) x.retakan.splice(i, 1);
      }
      return x ? [x.id] : [];
    }
    case 'pecah': {
      const x = u(ev.target);
      if (x) x.pecah = true;
      return x ? [x.id] : [];
    }
    case 'pulihRetakan': {
      const x = u(ev.target);
      if (x) {
        x.pecah = false;
        x.retakan = x.retakanAwal ? [...x.retakanAwal] : null;
      }
      return x ? [x.id] : [];
    }
    case 'telegraf': {
      const x = u(ev.unit);
      if (x) x.menyiapkan = { skill: ev.skill, target: ev.target };
      return x ? [x.id] : [];
    }
    case 'batal': {
      const x = u(ev.unit);
      if (x) x.menyiapkan = null;
      return x ? [x.id] : [];
    }
    case 'skill': {
      // Jurus pamungkas yang dijalankan menghapus telegraf.
      const x = u(ev.unit);
      if (x?.menyiapkan?.skill === ev.skill) x.menyiapkan = null;
      return x ? [x.id] : [];
    }
    case 'pingsan': {
      const x = u(ev.unit);
      if (x) {
        x.pingsan = true;
        x.hp = 0;
        x.status = [];
        x.kuda = null;
        x.bertahan = false;
        x.menyiapkan = null;
      }
      return x ? [x.id] : [];
    }
    case 'hidup': {
      const x = u(ev.unit);
      if (x) {
        x.pingsan = false;
        x.hp = ev.hp;
      }
      return x ? [x.id] : [];
    }
    case 'masuk': {
      const x = u(ev.unit);
      const keluar = u(ev.menggantikan);
      if (keluar) keluar.slot = -1;
      if (x) x.slot = ev.slot;
      return [x?.id, keluar?.id].filter((id): id is string => !!id);
    }
    default:
      return [];
  }
}
