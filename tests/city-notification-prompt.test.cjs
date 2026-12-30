const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, dependencies = {}, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true } }).outputText,
    { module, exports: module.exports, require: name => { if (!(name in dependencies)) throw Error(name); return dependencies[name]; }, ...globals });
  return module.exports;
}
const helper = load('src/lib/cityNotificationPrompt.ts');
test('the new round re-asks supported devices once, independently of older decisions', () => {
  const fresh = { promotions: false, round: helper.CITY_NOTICE_ROUND, answered: false, localChoice: null, permission: 'granted' };
  assert.equal(helper.shouldOfferCityNotices(fresh), true);
  assert.equal(helper.shouldOfferCityNotices({ ...fresh, permission: 'undetermined' }), true);
  assert.equal(helper.shouldOfferCityNotices({ ...fresh, permission: 'denied' }), true);
  for (const change of [{ promotions: true }, { answered: true }, { answered: undefined }, { round: undefined }, { round: 'old-round' }, { localChoice: 'dismissed' }, { localChoice: 'enabled' }, { permission: 'unsupported' }]) {
    assert.equal(helper.shouldOfferCityNotices({ ...fresh, ...change }), false);
  }
  assert.notEqual(helper.cityNoticeChoiceKey(1), helper.cityNoticeChoiceKey(2));
});
test('approved copy is available in all app languages', () => {
  assert.equal(helper.CITY_NOTICE_COPY.es.title, 'No te pierdas los eventos y promociones de NY y NJ');
  assert.equal(helper.CITY_NOTICE_COPY.es.body, 'Recibe avisos para descubrir nuevos planes gratuitos, descuentos, experiencias y más.');
  for (const lang of ['es', 'en', 'pt']) for (const value of Object.values(helper.CITY_NOTICE_COPY[lang])) assert.ok(value.length > 0);
});

function setup() {
  let cursor = 0;
  const slots = [], effects = [], timers = new Map(), pendingEffects = [];
  let nextTimer = 1, appListener;
  const state = {
    user: { id: 1, notification_preferences: { promotions: false, promotionsChoiceMade: false, cityNoticeRound: helper.CITY_NOTICE_ROUND, cityNoticeAnswered: false } }, token: 'session-1',
    language: 'es', path: '/home', permission: 'granted', activation: 'enabled', calls: [], storage: new Map(), loading: false, biometricLocked: false,
  };
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }), Fragment: 'fragment',
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
    useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
    useEffect(fn, deps) { const i = cursor++; const old = effects[i]; if (!old || !deps || deps.some((dep, j) => !Object.is(dep, old.deps?.[j]))) {
      effects[i] = { deps, cleanup: old?.cleanup };
      pendingEffects.push(() => { effects[i].cleanup?.(); effects[i].cleanup = fn(); });
    } },
  };
  const auth = () => ({ ...state, refreshUser: async () => { state.calls.push('refresh'); } });
  const Component = load('src/components/CityNotificationsPrompt.tsx', {
    react, '@react-native-async-storage/async-storage': { getItem: async key => state.storage.get(key) ?? null, setItem: async (key, value) => state.storage.set(key, value) },
    '@expo/vector-icons': { Ionicons: 'icon' }, 'expo-router': { usePathname: () => state.path },
    'react-native': { ActivityIndicator: 'spinner', AppState: { currentState: 'active', addEventListener: (_, listener) => { appListener = listener; return { remove() {} }; } }, Modal: 'modal', Pressable: 'press', ScrollView: 'scroll', View: 'view', StyleSheet: { create: value => value } },
    './typography': { Text: 'text' }, '../context/AuthContext': { useAuth: auth }, '../context/LanguageContext': { useLanguage: () => ({ language: state.language }) },
    '../lib/cityNotificationPrompt': helper,
    '../lib/accountLocalData': { saveAccountLocalItem: async (key, value) => state.storage.set(key, value) },
    '../lib/pushNotifications': {
      pushPermission: async () => state.permission,
      enablePromotionNotifications: async (...args) => { state.calls.push('activate'); if (state.waitActivation) await state.waitActivation; return args[2]() ? state.activation : 'canceled'; },
      setPromotionNotices: async (...args) => { state.calls.push(args); }, openNotificationSettings: () => state.calls.push('settings'),
    },
  }, { React: react, setTimeout: (fn, delay) => { const id = nextTimer++; timers.set(id, { fn, delay }); return id; }, clearTimeout: id => timers.delete(id) }).CityNotificationsPromptSession;
  const all = node => Array.isArray(node) ? node.flatMap(all) : node && typeof node === 'object' ? [node, ...all(node.children || [])] : [];
  const render = () => { cursor = 0; const nodes = all(Component()); pendingEffects.splice(0).forEach(fn => fn()); return nodes; };
  return { state, render, foreground: active => appListener(active ? 'active' : 'background'), timer(delay) { for (const [id, item] of timers) if (item.delay === delay) { timers.delete(id); item.fn(); } }, unmount() { effects.forEach(effect => effect.cleanup?.()); } };
}
const settle = () => new Promise(resolve => setImmediate(resolve));
async function offer(r) { r.render(); r.timer(900); await settle(); return r.render(); }
const modal = nodes => nodes.find(node => node.type === 'modal');
const buttons = nodes => nodes.filter(node => node.type === 'press');
const text = nodes => nodes.filter(node => node.type === 'text').flatMap(node => node.children).join(' ');

test('Not now persists an account-specific decline, without requesting device permission', async () => {
  const r = setup(); let nodes = await offer(r);
  assert.equal(modal(nodes).props.visible, true);
  buttons(nodes)[1].props.onPress(); await settle(); nodes = r.render();
  assert.equal(modal(nodes).props.visible, false);
  assert.equal(r.state.storage.get(helper.cityNoticeChoiceKey(1)), 'dismissed');
  assert.ok(r.state.calls.some(call => Array.isArray(call) && call[1] === false));
  assert.ok(!r.state.calls.includes('activate'));
});
test('activation blocks double taps and success follows confirmed registration and consent', async () => {
  const r = setup(); let release;
  r.state.waitActivation = new Promise(resolve => { release = resolve; });
  let nodes = await offer(r); const action = buttons(nodes)[0].props.onPress;
  action(); action(); nodes = r.render();
  assert.equal(buttons(nodes)[0].props.disabled, true);
  assert.equal(r.state.calls.filter(call => call === 'activate').length, 1);
  release(); await settle(); nodes = r.render();
  assert.match(text(nodes), /Avisos activados/);
  assert.equal(r.state.storage.get(helper.cityNoticeChoiceKey(1)), 'enabled');
  r.timer(3500); assert.equal(modal(r.render()).props.visible, false);
});
test('failed activation remains retryable and is never recorded as enabled', async () => {
  const r = setup(); r.state.activation = 'registration_failed';
  let nodes = await offer(r); buttons(nodes)[0].props.onPress(); await settle(); nodes = r.render();
  assert.match(text(nodes), /No pudimos activar/);
  assert.equal(r.state.storage.size, 0);
  assert.equal(buttons(nodes)[0].props.disabled, false);
});
test('returning from phone settings allows retrying registration after permission is granted', async () => {
  const r = setup(); let nodes = await offer(r); r.state.activation = 'denied';
  buttons(nodes)[0].props.onPress(); await settle(); nodes = r.render();
  buttons(nodes)[0].props.onPress(); assert.ok(r.state.calls.includes('settings'));
  r.foreground(false); r.render(); r.state.permission = 'granted'; r.foreground(true); r.render(); await settle(); nodes = r.render();
  assert.match(text(nodes), /Activar avisos/);
  assert.doesNotMatch(text(nodes), /Abrir ajustes/);
});
test('switching accounts during activation cannot show success for the new account', async () => {
  const r = setup(); let release; r.state.waitActivation = new Promise(resolve => { release = resolve; });
  let nodes = await offer(r); buttons(nodes)[0].props.onPress();
  r.state.user = { id: 2, notification_preferences: { promotions: false, promotionsChoiceMade: false, cityNoticeRound: helper.CITY_NOTICE_ROUND, cityNoticeAnswered: false } }; r.state.token = 'session-2'; r.render();
  release(); await settle(); nodes = r.render();
  assert.equal(modal(nodes).props.visible, false);
  assert.equal(r.state.storage.size, 0);
});
test('guests, explicit previous choices, and non-home screens are not interrupted', async () => {
  for (const configure of [r => { r.state.user = null; r.state.token = null; }, r => { r.state.path = '/experience-detail'; }, r => { r.state.user.notification_preferences.cityNoticeAnswered = true; }, r => { r.state.biometricLocked = true; }]) {
    const r = setup(); configure(r); assert.equal(modal(await offer(r)).props.visible, false);
  }
});

test('a previous rejection reappears in the new round without activating anything', async () => {
  const r = setup();
  r.state.user.notification_preferences.promotionsChoiceMade = true;
  r.state.storage.set('itc:city-notice-choice:1', 'dismissed');
  const nodes = await offer(r);
  assert.equal(modal(nodes).props.visible, true);
  assert.equal(r.state.calls.length, 0);
  assert.equal(r.state.user.notification_preferences.promotions, false);
});
test('a phone permission previously denied shows a one-time settings path without requesting permission', async () => {
  const r = setup(); r.state.permission = 'denied';
  r.state.user.notification_preferences.promotionsChoiceMade = true;
  let nodes = await offer(r);
  assert.equal(modal(nodes).props.visible, true);
  assert.match(text(nodes), /Abrir ajustes/);
  buttons(nodes)[0].props.onPress();
  assert.deepEqual(r.state.calls, ['settings']);
  buttons(nodes)[1].props.onPress(); await settle();
  assert.equal(modal(r.render()).props.visible, false);
  assert.ok(!r.state.calls.includes('activate'));
});
test('rejecting this round suppresses it after restarting, while the older rejection is retained', async () => {
  const first = setup(); first.state.storage.set('itc:city-notice-choice:1', 'dismissed');
  let nodes = await offer(first); buttons(nodes)[1].props.onPress(); await settle();
  const second = setup(); second.state.storage = new Map(first.state.storage);
  assert.equal(modal(await offer(second)).props.visible, false);
  assert.equal(second.state.storage.get('itc:city-notice-choice:1'), 'dismissed');
});
test('already enabled users are not interrupted and remain enabled', async () => {
  const r = setup(); r.state.user.notification_preferences.promotions = true;
  assert.equal(modal(await offer(r)).props.visible, false);
  assert.equal(r.state.calls.length, 0);
});
