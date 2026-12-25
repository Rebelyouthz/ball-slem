import { directorGoal, sceneFinished, scenesPlayed, sceneIds, scenes } from '../rpg/Scenes';
import { lastLooks } from '../rpg/LastLooks';
import { recovered, reunionMerits } from '../rpg/Remains';
import { tr } from '../i18n';
import { pairs } from '../rpg/CardPairs';
import { frameOf, type Frame, type portraitOptions } from '../rpg/Profile';
import { saveStore } from '../rpg/SaveStore';
import { icon } from './Icons';
import { profilePortrait } from './Portraits';

type Portrait = ReturnType<typeof portraitOptions>;

// A common brass mounting with a moving insert. Paths stay in the rim, clear of the face.
function inlay(id:Exclude<Frame,'classic'>) {
  switch (id) {
    case 'director': {
      const gold=scenesPlayed()===sceneIds.length;
      const rim=gold?'#ffcd56':'#99dafa';
      return `
      <path d="M8 28V73M92 28V73" stroke="#291935" stroke-width="10"/>
      <path d="M8 28V73M92 28V73" stroke="${rim}" stroke-dasharray="3 7" stroke-width="5"/>
      <rect x="9" y="81" width="82" height="16" rx="6" fill="#20192c" stroke="${rim}"/>
      ${sceneIds.map((id,i)=>`<rect x="${14+i*12.5}" y="85" width="9.5" height="8" rx="2" fill="${sceneFinished(id)?scenes[id].color:'#455263'}" stroke="none"/>`).join('')}
      <rect x="14" y="9" width="67" height="8" rx="2" fill="#191f31"/>
      <path d="M24 11l5 4m9-4l5 4m9-4l5 4m9-4l5 4" stroke="${rim}" stroke-width="4"/>
      <g class="director-slate">
        <rect x="14" y="1" width="67" height="8" rx="2" fill="#191f31"/>
        <path d="M24 7l5-4m9 4l5-4m9 4l5-4m9 4l5-4" stroke="#fff9cd" stroke-width="4"/>
      </g>
      <circle cx="14" cy="10" r="6" fill="#ffe696"/>
      <g class="director-reel">
        <circle cx="86" cy="13" r="13" fill="${rim}"/>
        <circle cx="86" cy="13" r="8" stroke="#fffbd7" stroke-width="1"/>
        <path d="M86 6v1m0 12v1m-7-7h1m12 0h1" stroke-width="6"/>
      </g>`;
    }
    case 'wake': return `
      <path d="M7 39V19Q7 7 22 7H78Q92 7 92 20V43L84 30V19H17V35Z" fill="#489c9e"/>
      <path d="M6 69Q18 89 38 82L50 87L62 82Q83 87 94 68V83Q93 96 77 96H23Q7 96 6 81Z" fill="#247579"/>
      <path d="M13 21L18 12H76M12 80Q20 91 33 90M66 90L82 87" stroke="#99fff3" stroke-width="2.6"/>
      ${lastLooks.map((l,i)=>`<g transform="translate(${18+12.8*i} 88)">
        <path d="M-6 0L-3 -6H3L6 0L3 6H-3Z" fill="${recovered(l.id)?l.tint:'#364652'}" stroke-width="1.5"/>
        <path d="M-3 -1L0 -4H2" stroke="${recovered(l.id)?'#fff':'#798a95'}" stroke-width="1.8"/>
      </g>`).join('')}
      <g class="wake-ghost">
        <ellipse cx="70" cy="5" rx="14" ry="3" stroke="#ffda57" stroke-width="3.2"/>
        <path d="M54 31L56 17Q58 6 70 7Q85 6 84 19L88 31L78 26L71 32L64 26Z" fill="#afffea"/>
        <path d="M60 14Q63 10 69 11" stroke="white" stroke-width="3"/>
        <g fill="#13223d" stroke="none"><ellipse cx="65" cy="18" rx="2.8" ry="4"/><ellipse cx="76" cy="18" rx="2.8" ry="4"/></g>
        <path d="M68 23Q71 27 74 23" stroke-width="2"/>
      </g>`;
    case 'rain': return `
      <path d="M7 29Q3 10 20 8H78Q96 8 93 27Q85 17 74 20T53 17T33 21T7 29" fill="#529910"/>
      <path d="M10 20Q11 10 26 11H79Q90 12 90 19Q77 12 65 17Q48 11 31 16Z" fill="#c6ff32" stroke="none"/>
      <path class="acid-thread" d="M24 15C24 23 14 36 23 37C33 38 26 24 31 15" fill="#99ef17"/>
      <path d="M7 68Q22 91 38 82T66 83T93 68V80Q93 94 76 94H26Q6 95 7 80Z" fill="#9ad61a"/>
      <path d="M19 85Q25 89 34 85M44 83Q52 80 57 84M74 89L82 86M15 15L25 13" fill="none" stroke="#faffb6" stroke-width="3"/>
      <g fill="#c3fc31" stroke="#efffa2" stroke-width="1.7">
        <circle class="bubble-a" cx="76" cy="80" r="4.3"/><circle class="bubble-b" cx="83" cy="66" r="2.8"/>
        <circle class="bubble-b" cx="20" cy="76" r="3"/>
      </g>`;
    case 'shark': return `
      <path d="M7 39Q-2 17 21 9Q30 0 46 8Q53 3 67 8Q91 5 94 34L76 23Q44 13 7 39" fill="#2491c1"/>
      <path d="M12 27Q40 -2 85 19Q46 10 12 27" fill="#8efffa" stroke="none"/>
      <path fill="#fffada" d="M14 28L24 40L28 21L39 32L43 17L54 29L59 17L67 31L74 21L80 35L87 26Q50 3 14 28Z"/>
      <g class="chomp">
        <path d="M6 69Q45 94 94 68L90 86Q69 100 19 93Q6 89 6 69" fill="#1388a4"/>
        <path d="M10 72L18 60L24 77L32 69L38 81L49 70L56 81L65 67L71 78L79 63L87 72Q55 95 10 72Z" fill="#fffde7"/>
        <path d="M56 82L65 67L71 79Z" fill="#ffb502" stroke="#95451a"/>
        <path d="M25 88Q46 95 72 88" stroke="#b1fffe" fill="none"/>
      </g>
      <path class="gold-glint" stroke="none" fill="#fffbe0" d="M67 64L69 72L76 74L69 76L67 84L65 76L58 74L65 72Z"/>`;
    case 'fairy': return `
      <path d="M7 68Q22 90 44 82T92 68V88Q51 103 8 88Z" fill="#148e8e"/>
      <path d="M10 80Q21 87 36 87M55 86L80 85" stroke="#9dfffc" stroke-width="4"/>
      <g fill="#fff5c3">
        <path d="M14 82Q12 67 21 73Q32 69 26 82L23 92L20 83L17 91Z"/>
        <path d="M63 84Q60 69 71 74Q83 68 78 84L75 94L71 85L67 95Z"/>
      </g>
      <g class="fairy-wings" fill="#73ffef">
        <path d="M39 18C18 -8 2 17 20 17Q12 27 38 25Z"/>
        <path d="M61 18C82 -8 98 17 80 17Q88 27 62 25Z"/>
      </g>
      <path d="M50 10C32 3 32 16 40 29Q44 40 50 24Q56 40 60 29C68 16 68 3 50 10Z" fill="#fffbe0"/>
      <path d="M43 17L45 15L47 17M53 17L55 15L57 17M48 20Q50 23 52 20"/>
      <ellipse cx="50" cy="5" rx="11" ry="3" stroke="#ffdd70" stroke-width="3"/>`;
    case 'interest': return `
      <path d="M7 64Q23 88 47 82T93 66L89 87Q48 106 9 87Z" fill="#19726d"/>
      <path d="M13 78L23 84M74 84L87 77" stroke="#9efff0" stroke-width="3"/>
      <g fill="#ffb823">
        <path d="M29 81H68V94H29Z"/>
        <path d="M29 87H68M35 83V85M47 89V92M60 83V85" stroke="#9c4414"/>
      </g>
      <g class="interest-wings" fill="#a4ffef">
        <path d="M41 14L10 3Q9 12 20 16L13 17Q18 25 36 24Z"/>
        <path d="M59 14L90 3Q91 12 80 16L87 17Q82 25 64 24Z"/>
      </g>
      <circle cx="50" cy="17" r="15" fill="#ffb720"/>
      <circle cx="50" cy="17" r="11.5" fill="#a14b1a" stroke="#fff38a"/>
      <path d="M43 19C36 4 64 4 57 19L55 20V25H45V20Z" fill="#fff7b2" stroke-width="1.2"/>
      <path d="M45 15L48 17M55 15L52 17M48 24V22M52 24V22" stroke="#521b12"/>
      <path class="gold-glint" fill="#fffae5" stroke="none" d="M60 1L62 8L69 10L62 12L60 19L58 12L51 10L58 8Z"/>`;
    case 'toll': return `
      <path d="M5 38V17Q5 6 22 7H83L94 18V46L83 31L80 20H23L14 40Z" fill="#9e421d"/>
      <path d="M12 32L17 14H83M15 88H85" stroke="#ffba25" stroke-width="6"/>
      <path d="M8 68L23 80Q43 89 62 81L90 71L86 90Q62 97 14 92Z" fill="#fcb225"/>
      <path d="M22 86L38 89M58 90L72 87M22 12L49 12" stroke="#fff5ac" stroke-width="3"/>
      <path d="M9 65Q-2 84 9 84T9 65M25 81Q15 99 26 98T25 81" fill="#ea2548"/>
      <g class="toll-flip">
        <circle cx="75" cy="15" r="15" fill="#ffb400"/>
        <circle cx="75" cy="15" r="11.5" fill="#ad531f" stroke="#fff38a"/>
        <path d="M68 17C62 3 88 3 82 17L80 18V23H70V18Z" fill="#ffe698" stroke-width="1.2"/>
        <path d="M70 13L73 15M80 13L77 15M73 23V20M77 23V20" stroke="#673116"/>
      </g>`;
    case 'snap': return `
      <path d="M7 64Q-1 35 13 14Q46 1 88 16M14 85Q52 97 85 85Q96 70 91 44" fill="none" stroke="#8120b6" stroke-width="9"/>
      <path d="M9 49Q4 14 29 12L74 11M22 88Q84 98 88 75" stroke="#f497ff" stroke-width="4"/>
      <path d="M14 28Q29 19 43 23M57 83Q79 80 82 66" stroke="#ffce71" stroke-width="4"/>
      <g class="snap-glob">
        <circle cx="74" cy="14" r="13" fill="#c755ff"/>
        <path d="M63 11L73 14Q67 23 63 11M85 11L75 14Q81 23 85 11" fill="#fffae5" stroke-width="1.3"/>
        <path d="M69 21Q73 17 79 21M67 8L72 6" stroke="#fff" stroke-width="2.6"/>
      </g>
      <path d="M5 80Q13 70 23 81T49 89Q34 98 18 94T5 80" fill="#ce5fff"/>
      <path d="M10 80L16 79M28 89L34 90" stroke="#fff" stroke-width="3"/>`;
    case 'stitch': return `
      <path d="M15 13Q46 6 79 12M11 68V29M89 33V65M20 88H78" fill="none" stroke="#bd245e" stroke-width="8"/>
      <path d="M18 10H55M88 43V58M22 86H70" fill="none" stroke="#ff98c8" stroke-width="2.5"/>
      <path stroke="#ffe88b" stroke-width="4" d="M22 7L27 17M33 6L38 16M44 6L49 16M5 38L17 32M5 50L17 44M5 62L17 56M83 47L95 41M83 59L95 53M83 71L95 65M58 84L64 94M70 84L76 94"/>
      <g class="stitch-beat">
        <path d="M74 10C65 -4 48 10 74 30C103 9 84 -3 74 10Z" fill="#ff3365"/>
        <path d="M73 9L75 24M68 13L78 11M70 19L80 17" stroke="#ffebb5" stroke-width="2.6"/>
        <path d="M63 12Q64 7 68 9" stroke="#fff" fill="none"/>
      </g>
      <path d="M3 83Q4 71 16 72H34Q41 73 42 84L35 95H14Z" fill="#ff91b6"/>
      <path d="M14 83H30M22 76V90" stroke="white" stroke-width="5"/>`;
  }
}

export function framedPortrait(pic:Portrait, frame:Frame=frameOf()) {
  const img = `<img alt="" src="${profilePortrait(pic.mood,pic.helmet)}">`;
  return `<span class="portrait-frame frame-${frame}">${img}${frame==='classic'?'':`
    <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="#142331" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="7" y="7" width="86" height="86" rx="18" stroke="#04121d" stroke-width="12"/>
      <rect x="7" y="7" width="86" height="86" rx="18" stroke="#b27831" stroke-width="8"/>
      <rect x="5" y="5" width="89" height="89" rx="19" stroke="#ffe393" stroke-width="2.6"/>
      ${inlay(frame)}
      <g fill="#ffcc72"><circle cx="9" cy="21" r="4"/><circle cx="91" cy="79" r="4"/></g>
    </svg>`}</span>`;
}

export function frameShelf(pic:Portrait) {
  const current = frameOf();
  const saved=reunionMerits();
  const count=scenesPlayed();
  const unlocked = Number(count>=directorGoal)+pairs.filter(p=>saveStore.data.pairs?.[p.id]===true).length+Number(saved===lastLooks.length);
  const choices = [{id:'classic' as const, name:tr`Klassisk`,color:'#75f8c3'}, ...pairs,{id:'wake' as const,name:tr`Vila i bitar`,color:'#a6ffed'},
    {id:'director' as const,name:tr`Regissören`,color:'#ffd377'}];
  return `<details class="pins frame-shelf">
    <summary data-nav="frames">${tr`Profilramar`} · ${unlocked}/${choices.length-1}</summary>
    <p>${tr`Utlös ett kortpar för att få dess ram. Hämta hem sex miner för spökramen.`}</p>
    <div>${choices.map(f=>{
      const wake=f.id==='wake', director=f.id==='director';
      const locked=frameOf(f.id)!==f.id;
      return `<button type="button" class="frame-swatch" style="--ink:${f.color}" data-nav="frame-${f.id}"
        data-act="${locked?(director?'film-hint':wake?'reunions':'pair-demo'):'frame'}" data-arg="${f.id}" aria-pressed="${current===f.id}" data-locked="${locked}">
        ${framedPortrait(pic,f.id)}<b>${f.name}</b>
        ${locked ? `<small>${icon('lock')}${director ? `${tr`Brevscener`} · ${count}/${directorGoal}` : wake ? tr`Återföreningar · ${saved}/${lastLooks.length}` : tr`Visa kortparet`}</small>` : current===f.id ? `<small>✓ ${tr`Vald ram`}</small>` : director ? `<small>${tr`Brevscener`} · ${count}/${sceneIds.length}</small>` : ''}
      </button>`;
    }).join('')}</div>
  </details>`;
}
