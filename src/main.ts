import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow/800.css';
import '@fontsource-variable/big-shoulders/wght.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ident.css';
import './styles/living.css';
import './styles/cover.css';
import './styles/hud.css';
import './styles/home.css';
import './styles/title.css';
import './styles/lab.css';
import './styles/tree.css';
import './styles/quests.css';
import './styles/codex.css';
import './styles/settings.css';
import './styles/run.css';
import './styles/reward.css';
import './styles/report.css';
import './styles/emblems.css';
import './styles/bosswin.css';
import './styles/ends.css';
import './styles/credits.css';
import './styles/fall.css';
import './styles/tale.css';
import './styles/bosscard.css';
import './styles/film.css';
import './styles/school.css';
import './styles/detours.css';
import './styles/language.css';
import './styles/upright.css';
import { chooseLang, chosenLang } from './i18n/choice';

// The first question of all, and it is asked once. A link can answer it.
const params=new URLSearchParams(location.search);
const requested=params.get('lang');
if (requested==='en'||requested==='sv') {
  chooseLang(requested);
  params.delete('lang');
  const search=params.toString();
  history.replaceState(history.state,'',location.pathname+(search?'?'+search:'')+location.hash);
} else if (params.has('language') || !(chosenLang() || (import.meta.env.DEV && navigator.webdriver))) {
  const { askLanguage }=await import('./ui/LanguageGate');
  await askLanguage();
}
(await import('./boot')).bootstrap();
