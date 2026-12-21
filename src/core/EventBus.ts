import { StatLine } from '../rendering/MenuArtwork';

export interface RewardShowcasePayload {
  category: string;
  title: string;
  subtitle: string;
  svgHtml: string;
  accentColor: string;
  tier?: 'standard' | 'epic' | 'iconic';
  stats: StatLine[];
}

export interface GameEvents {
  'hud:dirty': void;
  'comms:show': { speaker: string; avatar: string; text: string; dur?: number; tone?: 'kaelen' | 'overseer' | 'vex' | 'ripper' };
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
