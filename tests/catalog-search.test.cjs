const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const cache = new Map();
function read(name) {
  if (cache.has(name)) return cache.get(name);
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(`src/lib/${name}.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', code)(p => read(p.replace('./', '')), module, module.exports);
  cache.set(name, module.exports);
  return module.exports;
}
const { findExperienceResults, catalogSearchScore } = read('catalogSearch');
const { searchCatalog, findHomeResults } = read('homeSearch');
const venue = (id, title, description, extra = {}) => ({ id, title, description, category: 'EXPERIENCIA', tags: [], location: 'Queens', region: 'NY', includes: [], ...extra });
const catalog = [
  venue('jen', 'Beauty by Jen', 'Tratamientos faciales personalizados y maquillaje permanente.', { tags: ['Spa', 'Beauty'] }),
  venue('banzai', 'Banzai Spa', 'Tratamientos faciales y corporales avanzados.', { tags: ['NY', 'Beauty'] }),
  venue('perros', 'Perros y Vainas', 'Arepas, empanadas y perros calientes al estilo venezolano.', { category: 'FOOD', tags: ['FOOD', 'NY'] }),
  venue('criollas', 'Criollas', 'Empanadas argentinas de hojaldre.', { category: 'FOOD' }),
  venue('patria', 'Patria Station Café', 'Un espacio acogedor de gastronomía argentina.', { category: 'CAFÉ', region: 'NJ' }),
  venue('rise', 'RiseNY', 'Museo y simulador de vuelo. Una experiencia inmersiva.', { category: 'Museo' }),
  venue('simple-spa', 'Spa corporal', 'Masajes corporales, sin otros servicios documentados.', { category: 'Spa' }),
];
const ids = (rows) => rows.map(x => x.id).sort();
function both(query, expected) {
  assert.deepEqual(ids(findExperienceResults(catalog, query)), [...expected].sort(), `Explorar: ${query}`);
  assert.deepEqual(ids(findHomeResults(searchCatalog(catalog, [], []), query, [])), [...expected].sort(), `Inicio: ${query}`);
}
test('Inicio y Explorar encuentran faciales documentados y no cualquier spa', () => {
  for (const query of ['limpieza facial', 'faciales', 'facial cleansing', 'limpeza de pele']) both(query, ['jen', 'banzai']);
  both('spa', ['jen', 'banzai', 'simple-spa']);
  both('limpieza', []);
  both('botox', []);
});
test('cocina y país se relacionan sin inferir una nacionalidad por un plato', () => {
  for (const query of ['comida venezolana', 'Venezuela', 'venezolanos', 'Venezuelan food', 'comida venezuelana']) both(query, ['perros']);
  both('comida argentina', ['criollas', 'patria']);
  both('empanadas', ['criollas', 'perros']);
  both('comida mexicana', []);
  both('arepas', ['perros']);
});
test('corrige errores pequeños y transposiciones sin aproximar palabras cortas', () => {
  for (const query of ['venexuela', 'comida venexolana', 'venezeula', 'empañadas']) both(query, query === 'empañadas' ? ['criollas', 'perros'] : ['perros']);
  both('sp', []);
  both('ny', catalog.filter(x => x.region === 'NY').map(x => x.id));
  assert.equal(catalogSearchScore('Un espacio espacioso', 'Local', 'spa'), -1);
  assert.equal(catalogSearchScore('Servicios faciales', 'Local', 'facial laser'), -1);
});
test('ignora tildes y puntuación, acepta nombres parciales y prioriza nombres exactos', () => {
  both('CAFÉ', ['patria']);
  both('Beauty, by Jen', ['jen']);
  both('Patr', ['patria']);
  both('cri', ['criollas']);
  const rows = [venue('desc', 'Otro local', 'Visita Banzai Spa.'), catalog[1]];
  assert.equal(findExperienceResults(rows, 'Banzai')[0].id, 'banzai');
});
test('las traducciones conservan las mismas intenciones', () => {
  for (const description of ['Cocina venezolana con arepas.', 'Venezuelan cuisine with arepas.', 'Culinária venezuelana com arepas.']) {
    const rows = [venue('ve', 'Local', description)];
    for (const q of ['comida venezolana', 'Venezuelan food', 'comida venezuelana']) assert.deepEqual(ids(findExperienceResults(rows, q)), ['ve']);
  }
});
test('mantiene filtros, identidad y destino de cada tipo de contenido', () => {
  const index = searchCatalog(catalog, [{ id: 1, title: 'Restaurantes venezolanos', excerpt: 'Comida venezolana en NJ' }], [{ id: 1, title: 'Festival venezolano', excerpt: 'Actualidad de la comunidad' }]);
  assert.deepEqual(ids(findHomeResults(index, 'comida venezolana', ['NY'])), ['1', 'perros']);
  assert.equal(findHomeResults(index, 'facial', ['NJ']).length, 0);
  const found = findHomeResults(index, 'Venezuela', []);
  assert.equal(new Set(found.map(x => x.key)).size, found.length);
  assert.ok(found.some(x => x.kind === 'ny-al-dia'));
  assert.ok(found.some(x => x.kind === 'que-hacer'));
});
test('consulta vacía conserva el orden; entradas vacías o desconocidas no inventan resultados', () => {
  assert.deepEqual(findExperienceResults(catalog, ''), catalog);
  both('zzzxyunknown', []);
  both('de', []);
  assert.deepEqual(findExperienceResults([], 'comida'), []);
  assert.doesNotThrow(() => findExperienceResults([venue('empty', '', '', { tags: undefined, includes: undefined })], 'food'));
});
test('no indexa códigos privados ni URLs con códigos de descuento', () => {
  const rows = [venue('private', 'Local', 'Tratamientos faciales', { privateBenefitCode: 'SECRET999', benefitUrl: 'https://example.test/secret999' })];
  assert.deepEqual(findExperienceResults(rows, 'secret999'), []);
  assert.deepEqual(ids(findExperienceResults(rows, 'facial')), ['private']);
});
test('las publicaciones nuevas se encuentran sin registrar nombres o IDs en el buscador', () => {
  const fresh = [
    venue('new-art', 'Estudio Nuevo', 'Talleres de cerámica y exposiciones.'),
    venue('new-cuisine', 'Restaurante Nuevo', 'Cocina peruana.', { category: 'FOOD' }),
    venue('new-services', 'Centro Nuevo', '', { cardDescription: 'Tratamientos faciales personalizados.' }),
    venue('new-includes', 'Actividad Nueva', '', { includes: ['Degustación de empanadas argentinas.'] }),
  ];
  for (const [query, expected] of [['ceramica', ['new-art']], ['Peruvian food', ['new-cuisine']], ['faciais', ['new-services']], ['empanadas', ['new-includes']]]) {
    assert.deepEqual(ids(findExperienceResults(fresh, query)), expected);
    assert.deepEqual(ids(findHomeResults(searchCatalog(fresh, [], []), query, [])), expected);
  }
  assert.equal(findExperienceResults(fresh, 'comida venezolana').length, 0);
});
