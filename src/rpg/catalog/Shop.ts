export interface ShopItemDef {
  id: string;
  title: string;
  cost: number;
}

export const SHOP_ITEMS: readonly ShopItemDef[] = [
  { id: 'heal', title: 'Biogel', cost: 12 },
  { id: 'key', title: 'Gruvnyckel', cost: 16 },
  { id: 'draft', title: 'Fältrelik', cost: 26 },
];
