import { tr } from '../../i18n';
import type { Fit } from '../Mods';
import { saveStore } from '../SaveStore';

/** Exactly the right things on one weapon at the same time, and something wakes up. Nobody says which. There are only riddles. */
export interface RecipeDef { id: `rc_${string}`; name: string; riddle: string; gain: string; color: string; fit: Readonly<Partial<Fit>> }
export const RECIPES: readonly RecipeDef[] = [
  { id: 'rc_rabbit', name: tr`Kaninen`, riddle: tr`Ett öga för detaljer, tänder i handen och tur i kedjan`, gain: tr`Den vill ha dem tillbaka. Biter allt som kommer nära.`, color: '#ff9a9a', fit: { sight: 'mod_dot', grip: 'mod_teeth', charm: 'mod_rabbit' } },
  { id: 'rc_teeth', name: tr`Garnityret`, riddle: tr`Tänder i handen, en mjölktand i kedjan och ett hjärta i magasinet`, gain: tr`Äter fiendernas skott.`, color: '#fff0d0', fit: { grip: 'mod_teeth', mag: 'mod_heart', charm: 'mod_milk' } },
  { id: 'rc_band', name: tr`Begravningsorkestern`, riddle: tr`Blås, slag och en klocka`, gain: tr`Vart fjärde skott är dubbelt, på slaget.`, color: '#ffd76a', fit: { barrel: 'mod_trombone', mag: 'mod_drum', charm: 'mod_bell' } },
  { id: 'rc_winter', name: tr`Vinterlov`, riddle: tr`Skaka jul i kedjan, kyl pipan och ladda med frost`, gain: tr`En landad volt fryser alla i bild.`, color: '#d6f7ff', fit: { barrel: 'mod_cool', ammo: 'mod_frost', charm: 'mod_globe' } },
  { id: 'rc_calf', name: tr`Guldkalven`, riddle: tr`Pengar i pipan, en prislapp i kedjan och en hink att samla i`, gain: tr`Varje fiende är värd 3 guld till.`, color: '#ffd257', fit: { ammo: 'mod_cash', mag: 'mod_bucket', charm: 'mod_price' } },
  { id: 'rc_stamp', name: tr`Stämpelkudden`, riddle: tr`Sista skottet, ett par döda ögon och en bricka med nummer 01`, gain: tr`Den du träffar får en stämpel. Tre sekunder senare finns den inte.`, color: '#ff5a5a', fit: { mag: 'mod_last', sight: 'mod_skull', charm: 'mod_tag' } },
  { id: 'rc_army', name: tr`Reservarmén`, riddle: tr`Två pipor, ett reservmagasin och en liten kopia`, gain: tr`Tre gamla pistoler hänger efter dig och skjuter när de vill.`, color: '#c4cdd4', fit: { barrel: 'mod_both', mag: 'mod_spare', charm: 'mod_mini' } },
  { id: 'rc_chair', name: tr`Flygstolen`, riddle: tr`Skjut åt båda hållen, skynda dig och håll i fallskärmen`, gain: tr`Medan du skjuter faller du långsamt.`, color: '#ff8a3c', fit: { barrel: 'mod_both', mag: 'mod_quick', grip: 'mod_chute' } },
  { id: 'rc_eye', name: tr`Tredje ögat`, riddle: tr`Ett öga i siktet, en tredje hand och blixtar`, gain: tr`Ser allt. 25 % mer skada på allt du siktar på.`, color: '#9fd8ff', fit: { sight: 'mod_eye', grip: 'mod_third', ammo: 'mod_spark' } },
  { id: 'rc_omelette', name: tr`Omeletten`, riddle: tr`Ägg, en trumma att vispa i och en gnutta tur`, gain: tr`Var åttonde fiende blir frukost. Läker 3 HP.`, color: '#ffe08a', fit: { ammo: 'mod_egg', mag: 'mod_drum', charm: 'mod_rabbit' } },
  { id: 'rc_soup', name: tr`Luts soppa`, riddle: tr`Syra i en hink, och någon som redan är aska`, gain: tr`Dubbelt så stark den första minuten av dyket.`, color: '#9dff5a', fit: { ammo: 'mod_acid', mag: 'mod_bucket', charm: 'mod_urn' } },
  { id: 'rc_eleven', name: tr`Elvan`, riddle: tr`Gruvpistolen, och ingenting annat. Ingenting alls.`, gain: tr`Något litet, grått och ensamt följer med. Du slår 20 % hårdare för dess skull.`, color: '#b8c0c8', fit: {} },
];
const PLACES = ['barrel', 'ammo', 'grip', 'sight', 'mag', 'charm'] as const;
/** What sleeps in this weapon. The last one wants an old pistol with nothing at all on it. */
export function recipeOf(weapon: string, fit: Fit): RecipeDef | undefined {
  if (PLACES.every((p) => !fit[p])) return weapon === 'wpn_pistol' && !fit.heart && !fit.trait && saveStore.data.mods.length >= 12 ? RECIPES[11] : undefined;
  return RECIPES.find((r) => { const want = Object.entries(r.fit); return want.length > 0 && want.every(([k, v]) => fit[k as keyof Fit] === v); });
}
export const foundRecipe = (id: string): boolean => !!saveStore.data.recipes?.includes(id);
