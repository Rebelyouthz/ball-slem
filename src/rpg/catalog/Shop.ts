export interface ShopItemDef {
  id: string;
  title: string;
  desc: string;
  cost: number;
}

export const SHOP_ITEMS: readonly ShopItemDef[] = [
  { id: 'heal',   title: 'Biogel',      desc: 'Läker 50 HP och kyler all överhettning', cost: 12 },
  { id: 'key',    title: 'Gruvnyckel',            desc: 'Öppnar en guldkista eller cyberkista', cost: 16 },
  { id: 'draft',  title: 'Fältrelik',     desc: 'Välj en av tre reliker', cost: 26 },
];
