import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow/800.css';
import '@fontsource-variable/big-shoulders/wght.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ident.css';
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
import './styles/language.css';
import './styles/upright.css';
import { chosenLang } from './i18n/choice';
import { askLanguage, asksForLanguage } from './ui/LanguageGate';

/** The very first time, the language comes before everything else: every text is made while the game loads. */
if (!chosenLang() && asksForLanguage()) await askLanguage();
(await import('./boot')).bootstrap();
