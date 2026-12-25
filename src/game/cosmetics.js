import { SHOP_PRICES } from "./economy.js";

/**
 * Mağaza kozmetik kataloğu.
 *
 * Önemli tasarım kuralı: güç satılmaz. Buradaki hiçbir eşya hız, zıplama
 * veya sürtünme değerini değiştirmez — hepsi yalnızca görünümdür ve 5
 * karakterin tamamında çalışır.
 *
 * Bütün fiyatlar ve reklam sayıları tek merkezden (economy.js) alınır.
 */

export const SLOTS = {
  ACCESSORY: "accessory", // şapka / aksesuar
  TRAIL: "trail",         // hareket izi
  COSTUME: "costume",     // kostüm
};

export const RARITY_META = {
  common: { label: "SIRADAN", color: "#7fc9dc", bg: "rgba(127,201,220,.14)" },
  rare: { label: "NADİR", color: "#b9aefc", bg: "rgba(185,174,252,.16)" },
  legendary: { label: "EFSANEVİ", color: "#ffb347", bg: "rgba(255,179,71,.18)" },
  starter: { label: "ÖZEL PAKET", color: "#ffd98a", bg: "rgba(255,217,138,.18)" },
};

/** 8 mağaza kozmetiği + Başlangıç Paketine özel Altın Kaşif kostümü */
export const COSMETICS = [
  // --- 4 Sıradan (500 kristal veya 2 reklam) ---
  {
    id: "kirmizi-atki",
    name: "Kırmızı Atkı",
    slot: SLOTS.ACCESSORY,
    rarity: "common",
    desc: "Koşarken rüzgârda savrulan parlak kırmızı atkı.",
    crystals: SHOP_PRICES.common.crystals,
    ads: SHOP_PRICES.common.ads,
    realMoney: null,
  },
  {
    id: "kar-gozlugu",
    name: "Kar Gözlüğü",
    slot: SLOTS.ACCESSORY,
    rarity: "common",
    desc: "Parlak turuncu camlı dağcı kar gözlüğü.",
    crystals: SHOP_PRICES.common.crystals,
    ads: SHOP_PRICES.common.ads,
    realMoney: null,
  },
  {
    id: "yesil-bere",
    name: "Yeşil Bere",
    slot: SLOTS.ACCESSORY,
    rarity: "common",
    desc: "Ponponlu zümrüt yeşili kış beresi.",
    crystals: SHOP_PRICES.common.crystals,
    ads: SHOP_PRICES.common.ads,
    realMoney: null,
  },
  {
    id: "penguen-sapkasi",
    name: "Penguen Şapkası",
    slot: SLOTS.ACCESSORY,
    rarity: "common",
    desc: "Gagalı ve sevimli penguen başlığı.",
    crystals: SHOP_PRICES.common.crystals,
    ads: SHOP_PRICES.common.ads,
    realMoney: null,
  },

  // --- 3 Nadir (1500 kristal veya 5 reklam) ---
  {
    id: "kar-izi",
    name: "Kar İzi",
    slot: SLOTS.TRAIL,
    rarity: "rare",
    desc: "Zıplarken arkanda hafif buz kristalleri süzülür.",
    crystals: SHOP_PRICES.rare.crystals,
    ads: SHOP_PRICES.rare.ads,
    realMoney: null,
  },
  {
    id: "alev-izi",
    name: "Alev İzi",
    slot: SLOTS.TRAIL,
    rarity: "rare",
    desc: "Hızlandıkça arkanda sıcak kıvılcımlar yükselir.",
    crystals: SHOP_PRICES.rare.crystals,
    ads: SHOP_PRICES.rare.ads,
    realMoney: null,
  },
  {
    id: "yildiz-izi",
    name: "Yıldız İzi",
    slot: SLOTS.TRAIL,
    rarity: "rare",
    desc: "Her sıçrayışta parlayan minik yıldızlar bırakır.",
    crystals: SHOP_PRICES.rare.crystals,
    ads: SHOP_PRICES.rare.ads,
    realMoney: null,
  },

  // --- 1 Efsanevi (4000 kristal veya gerçek para) ---
  {
    id: "buz-sovalyesi",
    name: "Buz Şövalyesi",
    slot: SLOTS.COSTUME,
    rarity: "legendary",
    desc: "Kristal zırh, pelerin ve şövalye miğferi.",
    crystals: SHOP_PRICES.legendary.crystals,
    ads: 0,
    realMoney: {
      productId: SHOP_PRICES.legendary.productId,
      priceLabel: SHOP_PRICES.legendary.priceLabel,
    },
  },

  // --- Başlangıç Paketi özel kostümü (yalnızca paketten gelir) ---
  {
    id: "altin-kasif",
    name: "Altın Kaşif",
    slot: SLOTS.COSTUME,
    rarity: "starter",
    desc: "Altın yelek, sırt çantası ve kâşif tacı.",
    crystals: 0,
    ads: 0,
    starterOnly: true,
    realMoney: {
      productId: SHOP_PRICES.starterPack.productId,
      priceLabel: SHOP_PRICES.starterPack.priceLabel,
      bonusCrystals: SHOP_PRICES.starterPack.bonusCrystals,
    },
  },
];

/** Başlangıç Paketi tanımı (tek seferlik gerçek para teklifi). */
export const STARTER_PACK = {
  productId: SHOP_PRICES.starterPack.productId,
  name: "Başlangıç Paketi",
  cosmeticId: "altin-kasif",
  bonusCrystals: SHOP_PRICES.starterPack.bonusCrystals,
  priceLabel: SHOP_PRICES.starterPack.priceLabel,
  desc: `Altın Kaşif kostümü + ${SHOP_PRICES.starterPack.bonusCrystals} Buz Kristali`,
};

export function getCosmetic(id) {
  return COSMETICS.find((item) => item.id === id) || null;
}

export function cosmeticsBySlot(slot) {
  return COSMETICS.filter((item) => item.slot === slot);
}
