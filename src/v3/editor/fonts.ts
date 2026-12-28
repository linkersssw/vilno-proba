import displayBold from '../../fonts/FixelDisplay-Bold.woff2?url';
import textBold from '../../fonts/FixelText-Bold.woff2?url';
import textRegular from '../../fonts/FixelText-Regular.woff2?url';

export const fontFiles = [['Fixel Display', 700, displayBold], ['Fixel Text', 400, textRegular], ['Fixel Text', 700, textBold]] as const;
export const face = (family: string, weight: number, url: string) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url("${url}") format("woff2")}\n`;
/** У рамки сторінки немає власної адреси, тому тут потрібні повні. */
export const fontCss = fontFiles.map(([family, weight, url]) => face(family, weight, new URL(url, location.href).href)).join('');
