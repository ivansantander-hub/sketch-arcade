import '@fontsource/bungee/latin.css';
import '@fontsource/creepster/latin.css';
import '@fontsource/fredoka/latin.css';
import '@fontsource/gaegu/latin.css';
import '@fontsource/kalam/latin.css';
import '@fontsource/luckiest-guy/latin.css';
import '@fontsource/pirata-one/latin.css';
import '@fontsource/pixelify-sans/latin.css';
import '@fontsource/rubik-spray-paint/latin.css';
import '@fontsource/bangers/latin.css';
import '@fontsource/cabin-sketch/latin.css';
import '@fontsource/caveat-brush/latin.css';
import '@fontsource/chewy/latin.css';
import '@fontsource/federo/latin.css';
import '@fontsource/im-fell-english/latin.css';
import '@fontsource/patrick-hand/latin.css';
import '@fontsource/share-tech-mono/latin.css';
import './style.css';
import { App } from './app';

const app = new App();
app.open();
// For the tests in e2e/ and for playing from the console.
Object.assign(globalThis, { arcade: app });
