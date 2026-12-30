import type { Stop } from '../rpg/Lift';
import type { StatLine } from '../rpg/StatLines';
import type { RewardChestTier } from '../rpg/catalog/Chests';

export type LootKind = 'gold' | 'shards' | 'gems' | 'keys' | 'hp' | 'lives' | 'blueprint';

export interface LootLine {
  kind: LootKind;
  amount: number;
}

export interface RewardShowcasePayload {
  category: string;
  title: string;
  subtitle: string;
  /** Id of the picture in `src/assets/art`, or a portrait as a data URL. */
  art: string;
  /** A second picture that comes flying from the other side and melts into the first. */
  melt?: string;
  /** Opens this chest before the content is shown. */
  chest?: RewardChestTier;
  /** Which of the containers of that worth. Any of them if it is not said. */
  kind?: import('../rpg/catalog/ChestKinds').ChestKind;
  accentColor: string;
  tier?: 'standard' | 'epic' | 'iconic';
  loot?: LootLine[];
  stats: StatLine[];
}

export interface GameEvents {
  'hud:dirty': void;
  /** One of his cards did something just now. */
  'card:works': { id: string };
  /** He has let his super power loose. */
  'power:go': { id: string };
  'power:full': void;
  'recipe:found': { name: string; color: string; art: string };
  'move:mastered': { id: import('../rpg/Mastery').MoveId };
  'wild:found': {name:string; color:string; art:string};
  'pair:found': {name:string; color:string; art:string};
  'stunt:done': {name:string; color:string; mood:import('../rendering/vex/Face').Mood; first:boolean; rank?:string; medal?:string; target:boolean; blueprint?:boolean};
  /** The wreck has blown up, and something is left of it. */
  'boss:won': import('../ui/BossWin').BossVictory;
  /** One of the 72. */
  'emblem:won': { id: string };
  /** The last piece has been found and the lift is up. */
  'street:done': { caught: number; gold: number };
  'slide:done': void;
  /** The shaft is plugged and the ore line waits. */
  /** Another picture was chosen in the settings. */
  'quality:chosen': void;
  'cart:called': void;
  /** Three chances, and they are gone. Vex lies among the carts at the bottom. */
  'cart:over': { why: string };
  /** Vex has touched a piece of One. */
  'limb:found': { id: import('../rpg/Mastery').MoveId };
  'lamp:home': { name: string; line: string; art: string; home: number; all: number };
  'piece:grown': { name: string; what: string; color: string; art: string };
  'ceiling:raised': { from: number; to: number };
  'comms:show': { take?: import('../story/Act').ActLine; who?: import('../rpg/catalog/Story').Speaker; tip?: import('../audio/Lines').Tip; speaker: string; avatar: string; text: string; dur?: number; tone?: 'kaelen' | 'overseer' | 'vex' | 'ripper' };
  'screen:changed': { top: string | null };
  'slimeware:updated': void;
  'combat:milestone': { combo: number; label: string; color: string };
  'boss:spawn': { name: string; hp: number; maxHp: number; phase: number };
  'boss:update': { hp: number; maxHp: number; phase: number; name?: string };
  'boss:defeated': void;
  'zone:entered': { index: number; name: string; accent: string };
  'reward:claim': RewardShowcasePayload;
  'levelup:draft': { level: number };
  'outpost:arrived': void;
  /** The story has moved on in the shaft: the id of the step that was finished. */
  'story:found': { id: string };
  /** The machine has let go, for the first time. */
  'story:credits': undefined;
  /** Gripen has let go of a memory. */
  'memory:found': { id: string };
  /** Vex has jumped into the shaft from home. */
  'shift:done': undefined;
  'home:badge': undefined;
  'home:dive': Stop | null;
}

type Handler<T> = (payload: T) => void;

class TypedEventBus {
  private listeners = new Map<keyof GameEvents, Set<Handler<any>>>();

  on<K extends keyof GameEvents>(event: K, fn: Handler<GameEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn);
    return () => set!.delete(fn);
  }

  emit<K extends keyof GameEvents>(event: K, payload: GameEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(payload);
  }
}

export const bus = new TypedEventBus();
