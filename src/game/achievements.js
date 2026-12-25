/**
 * Başarımlar ve günlük seri.
 *
 * Tasarım kuralı: her başarım oyuncuya oyunu farklı oynamayı öğretmeli.
 * "1000 kez zıpla" tipi salt sayaçlar değil; duvardan sekmeyi, combo
 * zincirlemeyi, hız biriktirmeyi ödüllendiren hedefler.
 */

export const ACHIEVEMENTS = [
  {
    id: "ilk-tirmanis",
    name: "İlk Tırmanış",
    desc: "Bir oyunu tamamla",
    check: (s) => s.runs >= 1,
  },
  {
    id: "yukseliyor",
    name: "Yükseliyor",
    desc: "25. kata ulaş",
    check: (s) => s.bestFloor >= 25,
  },
  {
    id: "bulutlarin-ustu",
    name: "Bulutların Üstü",
    desc: "50. kata ulaş",
    check: (s) => s.bestFloor >= 50,
  },
  {
    id: "alaca-bolge",
    name: "Alaca Bölge",
    desc: "100. kata ulaşıp tema değiştir",
    check: (s) => s.bestFloor >= 100,
  },
  {
    id: "stratosfer",
    name: "Stratosfer",
    desc: "200. kata ulaş",
    check: (s) => s.bestFloor >= 200,
  },
  {
    id: "combo-baslangic",
    name: "Zincir",
    desc: "10 katlık combo yap",
    check: (s) => s.bestCombo >= 10,
  },
  {
    id: "combo-usta",
    name: "Wicked Sick",
    desc: "30 katlık combo yap",
    check: (s) => s.bestCombo >= 30,
  },
  {
    id: "godlike",
    name: "Godlike",
    desc: "40 katlık combo yap",
    check: (s) => s.bestCombo >= 40,
  },
  {
    id: "duvar-adami",
    name: "Duvar Adamı",
    desc: "Tek oyunda 30 kez duvardan sek",
    check: (s, run) => (run?.wallBounces ?? 0) >= 30,
  },
  {
    id: "tam-gaz",
    name: "Tam Gaz",
    desc: "Maksimum hızda zıpla",
    check: (s, run) => (run?.maxJumpPower ?? 0) >= 0.95,
  },
  {
    id: "maratoncu",
    name: "Maratoncu",
    desc: "Toplam 1000 kat tırman",
    check: (s) => s.totalFloors >= 1000,
  },
  {
    id: "sadik",
    name: "Sadık",
    desc: "7 gün üst üste oyna",
    check: (s) => (s.bestStreak ?? 0) >= 7,
  },
];

export function achievementById(id) {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

/**
 * Bir oyun bittikten sonra çağrılır.
 * @returns yeni kazanılan başarımlar
 */
export function evaluate(stats, unlockedIds, run) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (unlockedIds.includes(a.id)) continue;
    if (a.check(stats, run)) fresh.push(a);
  }
  return fresh;
}

/* ---------- günlük seri ---------- */

/** Yerel saate göre YYYY-MM-DD. UTC kullanmak gece yarısı kaymasına yol açar. */
export function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function daysBetween(a, b) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const da = Date.UTC(ay, am - 1, ad);
  const db = Date.UTC(by, bm - 1, bd);
  return Math.round((db - da) / 86400000);
}

/**
 * Seriyi günceller.
 * Bir veya daha fazla gün kaçırılırsa seri sıfırlanmaz,
 * yalnızca bir basamak düşer (en az 1 olur).
 * @returns {{streak:number, changed:boolean, dropped:boolean, broken:boolean}}
 */
export function updateStreak(stats, now = today()) {
  const last = stats.lastPlayDate;

  if (!last) {
    stats.streak = 1;
    stats.lastPlayDate = now;
    stats.bestStreak = Math.max(stats.bestStreak ?? 0, 1);
    return { streak: 1, changed: true, dropped: false, broken: false };
  }

  const gap = daysBetween(last, now);
  if (gap <= 0) {
    const current = Math.max(1, stats.streak ?? 1);
    stats.streak = current;
    return { streak: current, changed: false, dropped: false, broken: false };
  }

  if (gap === 1) {
    stats.streak = Math.max(1, (stats.streak ?? 0) + 1);
  } else {
    // Gün kaçırılınca sıfırlama: bir basamak düşür, en az 1 olsun
    stats.streak = Math.max(1, (stats.streak ?? 1) - 1);
  }
  stats.lastPlayDate = now;
  stats.bestStreak = Math.max(stats.bestStreak ?? 0, stats.streak);
  return { streak: stats.streak, changed: true, dropped: gap > 1, broken: gap > 1 };
}
