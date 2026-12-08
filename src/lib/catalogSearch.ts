import type { Experience } from '../constants/experiences';
import { getExperienceTags } from './experienceFilters';

// Search concepts describe published content; they never add services to a venue.
// Keep this dependency-free so the same matcher can run in both installed runtimes.
const GROUPS: Record<string, string[]> = {
  food: ['food', 'comida', 'comer', 'restaurante', 'restaurantes', 'restaurant', 'restaurants', 'gastronomia', 'gastronomico', 'gastronomica', 'gastronomy', 'cuisine', 'culinaria', 'dining', 'eat', 'eating', 'cocina'],
  cafe: ['cafe', 'cafes', 'cafeteria', 'cafeterias', 'coffee', 'coffeeshop'],
  beauty: ['spa', 'spas', 'beauty', 'belleza', 'beleza', 'estetica', 'estetico', 'esteticos'],
  facial: ['facial', 'faciales', 'facials', 'faciais'],
  venezuela: ['venezuela', 'venezolano', 'venezolana', 'venezolanos', 'venezolanas', 'venezuelan', 'venezuelans', 'venezuelano', 'venezuelana', 'venezuelanos', 'venezuelanas'],
  argentina: ['argentina', 'argentino', 'argentinos', 'argentinas', 'argentinian', 'argentine', 'argentiniana'],
  peru: ['peru', 'peruano', 'peruana', 'peruanos', 'peruanas', 'peruvian'],
  mexico: ['mexico', 'mexicano', 'mexicana', 'mexicanos', 'mexicanas', 'mexican'],
  italy: ['italia', 'italiano', 'italiana', 'italianos', 'italianas', 'italian', 'italy'],
  japan: ['japon', 'japones', 'japonesa', 'japoneses', 'japonesas', 'japanese', 'japan', 'japao'],
  museum: ['museo', 'museos', 'museum', 'museums', 'museu', 'museus'],
  attraction: ['atraccion', 'atracciones', 'attraction', 'attractions', 'atracao', 'atracoes'],
  arepa: ['arepa', 'arepas'],
  empanada: ['empanada', 'empanadas'],
  pizza: ['pizza', 'pizzas'],
  burger: ['hamburguesa', 'hamburguesas', 'hamburguer', 'hamburgueres', 'burger', 'burgers'],
  vegetarian: ['vegetariano', 'vegetariana', 'vegetarianos', 'vegetarianas', 'vegetarian'],
  vegan: ['vegano', 'vegana', 'veganos', 'veganas', 'vegan'],
};
const CONCEPT = new Map(Object.entries(GROUPS).flatMap(([key, words]) => words.map(word => [word, key] as const)));
const STOP = new Set('de del el la los las un una unos unas en con para por al y o the a an of in at with for and or do does me my quiero busco buscar donde hay que puedo quisiera please want looking find to eu quero procurar onde com um uma os as dos das em e'.split(' '));

function words(text: string): string[] {
  return text.replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/g, ' ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}
// Exactly one insertion, deletion, substitution or adjacent transposition, never for short words.
function smallTypo(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  if (a === b) return true;
  if (a.length === b.length) {
    const different: number[] = [];
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) different.push(i);
    return different.length === 1 || (different.length === 2 && different[1] === different[0] + 1
      && a[different[0]] === b[different[1]] && a[different[1]] === b[different[0]]);
  }
  const shorter = a.length < b.length ? a : b, longer = a.length < b.length ? b : a;
  let i = 0, j = 0, skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) { i++; j++; }
    else { if (skipped) return false; skipped = true; j++; }
  }
  return true;
}
function queryWords(query: string): string[] {
  // Facial cleansing searches may discover documented facial treatments, not an invented specific service.
  const text = words(query).join(' ')
    .replace(/\b(?:limpieza facial|limpiezas faciales|limpeza facial|limpeza de pele|facial cleansing|facial cleaning|facial cleanse)\b/g, 'facial');
  return [...new Set(text.split(' ').filter(word => word && !STOP.has(word)))];
}
export function experienceSearchText(item: Experience): string {
  return [item.title, item.description, item.cardDescription, item.location, item.region,
    item.category, ...getExperienceTags(item), ...(item.includes ?? [])].filter(Boolean).join(' ');
}

// A higher score is a better match. Every meaningful query term must be supported.
export function catalogSearchScore(text: string, title: string, query: string): number {
  if (!query.trim()) return 0;
  const terms = queryWords(query);
  if (!terms.length) return -1;
  const tokens = new Set(words(text)), titleTokens = new Set(words(title));
  const concepts = new Set([...tokens].map(word => CONCEPT.get(word)).filter(Boolean));
  let score = 0;
  for (const term of terms) {
    if (tokens.has(term)) { score += titleTokens.has(term) ? 12 : 8; continue; }
    const concept = CONCEPT.get(term);
    if (concept && concepts.has(concept)) { score += 6; continue; }
    // Prefer concept correction before partial matches (venexuela -> Venezuela -> venezolano).
    const corrections = [...CONCEPT.keys()].filter(word => smallTypo(term, word));
    if (corrections.some(word => concepts.has(CONCEPT.get(word)))) { score += 3; continue; }
    if (!concept && term.length >= 3 && [...tokens].some(word => word.startsWith(term))) { score += 2; continue; }
    if ([...tokens].some(word => smallTypo(term, word))) { score += 1; continue; }
    return -1;
  }
  if (words(title).join(' ').startsWith(words(query).join(' '))) score += 15;
  return score;
}

export function findExperienceResults(items: Experience[], query: string): Experience[] {
  return items.map(item => ({ item, score: catalogSearchScore(experienceSearchText(item), item.title, query) }))
    .filter(result => result.score >= 0).sort((a, b) => b.score - a.score).map(result => result.item);
}
