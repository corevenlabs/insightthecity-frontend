import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './typography';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { saveAccountLocalItem } from '../lib/accountLocalData';
import { CITY_NOTICE_ROUND, CITY_NOTICE_COPY, cityNoticeChoiceKey, shouldOfferCityNotices } from '../lib/cityNotificationPrompt';
import { enablePromotionNotifications, openNotificationSettings, pushPermission, setPromotionNotices } from '../lib/pushNotifications';

type Dialog = { account: number; phase: 'offer' | 'success'; error?: string; denied?: boolean } | null;

export function CityNotificationsPrompt() {
  const { user, token } = useAuth();
  return <CityNotificationsPromptSession key={`${user?.id ?? 'guest'}:${token ?? ''}`} />;
}

export function CityNotificationsPromptSession() {
  const { user, token, loading, biometricLocked, refreshUser } = useAuth();
  const { language } = useLanguage();
  const pathname = usePathname();
  const copy = CITY_NOTICE_COPY[language];
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const mounted = useRef(false);
  const actionPending = useRef(false);
  const offered = useRef(new Set<number>());
  const session = useRef({ id: user?.id, token });
  useEffect(() => { session.current = { id: user?.id, token }; }, [user?.id, token]);
  const accountId = user?.id;
  const eligibleScreen = pathname === '/home' && foreground && !loading && !biometricLocked;
  const promotions = user?.notification_preferences?.promotions;
  const round = user?.notification_preferences?.cityNoticeRound;
  const answered = user?.notification_preferences?.cityNoticeAnswered;

  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => { mounted.current = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!eligibleScreen || !accountId || !token || promotions === true || round !== CITY_NOTICE_ROUND || answered !== false || offered.current.has(accountId)) return;
    let active = true;
    const id = accountId;
    const timer = setTimeout(() => {
      void Promise.all([AsyncStorage.getItem(cityNoticeChoiceKey(id)), pushPermission()]).then(([localChoice, permission]) => {
        if (active && shouldOfferCityNotices({ promotions, round, answered, localChoice, permission })) {
          offered.current.add(id);
          setDialog({ account: id, phase: 'offer', denied: permission === 'denied', error: permission === 'denied' ? copy.denied : undefined });
        }
      }).catch(() => undefined); // Do not interrupt entering the app if local storage is unavailable.
    }, 900);
    return () => { active = false; clearTimeout(timer); };
  }, [eligibleScreen, accountId, token, promotions, round, answered, copy.denied]);

  useEffect(() => {
    if (dialog?.phase !== 'success') return;
    const timer = setTimeout(() => setDialog(null), 3500);
    return () => clearTimeout(timer);
  }, [dialog]);

  useEffect(() => {
    if (!foreground || !dialog?.denied) return;
    let active = true;
    void pushPermission().then(permission => {
      if (active && permission === 'granted') setDialog(previous => previous?.denied ? { ...previous, denied: false, error: undefined } : previous);
    });
    return () => { active = false; };
  }, [foreground, dialog?.denied]);

  const sameSession = (id: number, auth: string) => mounted.current && session.current.id === id && session.current.token === auth;
  const dismiss = () => {
    if (!user || !token || actionPending.current) return;
    const { id } = user, auth = token;
    setDialog(null);
    void saveAccountLocalItem(cityNoticeChoiceKey(id), 'dismissed').catch(() => undefined);
    // A first "Not now" is a decision too; it must survive signing in on another device.
    void setPromotionNotices(auth, false).then(() => {
      if (sameSession(id, auth)) void refreshUser().catch(() => undefined);
    }).catch(() => undefined); // Remains off; local dismissal is preserved if the network is unavailable.
  };
  const activate = async () => {
    if (!user || !token || actionPending.current) return;
    if (dialog?.denied) { openNotificationSettings(); return; }
    const { id } = user, auth = token;
    const current = () => sameSession(id, auth);
    actionPending.current = true;
    setBusy(true);
    setDialog({ account: id, phase: 'offer' });
    try {
      const result = await enablePromotionNotifications(auth, language, current);
      if (!current()) return;
      if (result !== 'enabled') {
        if (result !== 'canceled') setDialog({ account: id, phase: 'offer', denied: result === 'denied', error: result === 'denied' ? copy.denied : copy.failed });
        return;
      }
      await saveAccountLocalItem(cityNoticeChoiceKey(id), 'enabled').catch(() => undefined);
      if (!current()) return;
      setDialog({ account: id, phase: 'success' });
      void refreshUser().catch(() => undefined);
    } catch {
      if (current()) setDialog({ account: id, phase: 'offer', error: copy.failed });
    } finally {
      if (current()) { actionPending.current = false; setBusy(false); }
    }
  };

  const visible = !!dialog && dialog.account === user?.id && eligibleScreen
    && (dialog.phase === 'success' || (promotions !== true && round === CITY_NOTICE_ROUND && answered === false));
  return <Modal transparent visible={visible} animationType="fade" onRequestClose={dismiss}>
    <View style={styles.backdrop}>
      <View style={styles.card} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.icon}><Ionicons name={dialog?.phase === 'success' ? 'checkmark-outline' : 'notifications-outline'} size={34} color="#FDDD56" /></View>
          {dialog?.phase === 'success' ? <>
            <Text style={styles.title} accessibilityRole="header">{copy.success}</Text>
            <Text style={styles.body} accessibilityLiveRegion="polite">{copy.successBody}</Text>
          </> : <>
            <Text style={styles.title} accessibilityRole="header">{copy.title}</Text>
            <Text style={styles.body}>{copy.body}</Text>
            <Text style={styles.settings}>{copy.settings}</Text>
            {!!dialog?.error && <Text style={styles.error} accessibilityRole="alert">{dialog.error}</Text>}
            <Pressable accessibilityRole="button" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={() => void activate()} style={({ pressed }) => [styles.primary, { opacity: pressed || busy ? 0.75 : 1 }]}>
              {busy ? <ActivityIndicator color="#050505" accessibilityLabel={copy.busy} /> : <Text style={styles.primaryText}>{dialog?.denied ? copy.settingsButton : copy.activate}</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }} onPress={dismiss} style={styles.secondary}><Text style={styles.secondaryText}>{copy.later}</Text></Pressable>
          </>}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, maxHeight: '90%', backgroundColor: '#121212', borderColor: '#363636', borderWidth: 1, borderRadius: 26, overflow: 'hidden' },
  content: { padding: 24, alignItems: 'center' },
  icon: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#302A12', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  title: { color: '#FFF', fontSize: 25, lineHeight: 32, fontWeight: '800', textAlign: 'center' },
  body: { color: '#FFF', fontSize: 17, lineHeight: 25, textAlign: 'center', marginTop: 16 },
  settings: { color: '#C8C8C8', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 16 },
  error: { color: '#FFB7B7', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 16 },
  primary: { width: '100%', minHeight: 54, backgroundColor: '#FDDD56', borderRadius: 18, paddingHorizontal: 18, paddingVertical: 15, marginTop: 24, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#050505', fontWeight: '800', fontSize: 17, lineHeight: 24, textAlign: 'center' },
  secondary: { width: '100%', minHeight: 48, padding: 12, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: '#FFF', fontWeight: '600', fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
