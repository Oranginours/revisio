// 🕹️ Allure de l'interface : classique (arrondie) ou rétro (coins carrés, titres en pixels).
// Mis à jour par App.js avant chaque affichage ; toute l'appli passe par rad() et T9().
export const look = { px: false, font: false };
export const rad = (n) => (look.px ? (n <= 4 ? 0 : 3) : n);
export const T9 = () => (look.px && look.font ? { fontFamily: 'PixelifySans', fontWeight: 'normal', letterSpacing: 0 } : { fontWeight: '900' });

// Charge la police pixel si le téléphone le permet (sinon les titres restent en gras)
export async function loadPixelFont() {
  try {
    const { requireOptionalNativeModule } = require('expo');
    const web = typeof document !== 'undefined';
    if (!web && !(requireOptionalNativeModule && requireOptionalNativeModule('ExpoFontLoader'))) return false;
    const Font = require('expo-font');
    await Font.loadAsync({ PixelifySans: require('../assets/fonts/PixelifySans-Bold.ttf') });
    look.font = true;
    return true;
  } catch (e) { return false; }
}
