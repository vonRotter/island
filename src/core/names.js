import { t, addStrings } from './i18n.js';

addStrings({ en: { 'names.and': '{a} and {b}', 'names.last': ',' }, no: { 'names.and': '{a} og {b}', 'names.last': '' } });

/** "Ola", "Ola and Kari", "Ola, Kari, and Ida" (Norwegian: without the last comma). */
export function nameList(names) {
  if (names.length < 2) return names[0] || '';
  return t('names.and', { a: names.slice(0, -1).join(', ') + (names.length > 2 ? t('names.last') : ''), b: names[names.length - 1] });
}
