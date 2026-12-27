import type { VoiceLine } from '../audio/Lines';
import type { Mood } from '../rendering/vex/Face';

// A take keeps its ID across languages. Punchlines land on different words in each
// recording, so both indices refer to the same marks the subtitles already use.
type Acting = { pose: Mood; lead?: Mood; en?: number; sv?: number };
function beat(lead: Mood, pose: Mood, en: number, sv: number): Acting {
  return { lead, pose, en, sv };
}

const takes: Partial<Record<VoiceLine, Acting>> = {
  // Campaign
  talk2: { pose: 'fierce' },
  talk6: beat('curious', 'crosseyed', 7, 6), // The key stares back.
  talk14: { pose: 'cocky' },
  talk22: { pose: 'smug' },
  talk34: { pose: 'curious' },
  talk39: { pose: 'shock' },
  talk41: { pose: 'proud' },
  talk47: { pose: 'happy' },
  talk50: { pose: 'angry' },
  talk58: { pose: 'wow' },
  talk63: { pose: 'focus' },
  talk65: { pose: 'content' },
  talk74: { pose: 'weary' },
  talk79: beat('curious', 'wow', 4, 4),
  talk81: { pose: 'scared' },
  talk87: { pose: 'wow' },
  talk93: { pose: 'happy' },

  // Radio, side conversations and letters
  talk95: beat('curious', 'shock', 8, 7),
  talk97: { pose: 'wow' },
  talk99: beat('focus', 'angry', 6, 6),
  talk106: { pose: 'curious' },
  talk109: { pose: 'scared' },
  talk165: beat('triumph', 'shock', 2, 2), // It works! Why is my death certificate…
  talk171: beat('focus', 'wow', 4, 4),
  talk177: beat('joy', 'shock', 2, 2),
  talk183: beat('focus', 'cheeky', 7, 7),
  talk189: beat('sick', 'smug', 5, 4),
  talk195: beat('curious', 'happy', 5, 5),
  talk201: beat('wow', 'weary', 8, 7),
  talk207: { pose: 'sob' },
  talk213: beat('weary', 'smug', 4, 6), // I've been practising dying. It usually kills.

  // Memories
  talk218: beat('content', 'wow', 19, 16),
  talk219: beat('focus', 'scared', 6, 6),
  talk220: beat('curious', 'scared', 12, 13),
  talk221: beat('curious', 'angry', 13, 13),
  talk222: beat('shiver', 'wow', 10, 11),
  talk223: beat('focus', 'content', 13, 13),
  talk224: beat('sick', 'wow', 17, 18),
  talk225: beat('scared', 'phew', 12, 10),
  talk226: beat('curious', 'wow', 17, 16),
  talk227: beat('focus', 'angry', 18, 16),
  talk228: beat('wow', 'weary', 13, 14),
  talk229: beat('focus', 'weary', 16, 16),
  talk230: beat('focus', 'wow', 18, 15),
  talk231: beat('weary', 'sob', 14, 14),
  talk265: beat('wow', 'content', 10, 9),
  talk267: beat('wow', 'joy', 6, 5),
};

export function vexLine(name?: VoiceLine): Acting {
  return (name && takes[name]) || { pose: 'calm' };
}
