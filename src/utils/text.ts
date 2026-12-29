/** Minúsculo e sem acento, para a busca casar "agua" com "Água". */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
