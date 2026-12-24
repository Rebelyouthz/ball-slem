import { tr } from '../../i18n';

export interface ShopItemDef {
  id: string;
  title: string;
  cost: number;
}

export const SHOP_ITEMS: readonly ShopItemDef[] = [
  { id: 'heal', title: 'Biogel', cost: 12 },
  { id: 'key', title: tr`Gruvnyckel`, cost: 16 },
  { id: 'draft', title: tr`Fältrelik`, cost: 26 },
];
