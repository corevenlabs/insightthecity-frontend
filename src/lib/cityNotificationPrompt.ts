import type { PushPermission } from './pushNotifications';
import type { AppLanguage } from '../i18n/ui';

export const CITY_NOTICE_ROUND = 'city-events-2026-12-r2';
export const cityNoticeChoiceKey = (accountId: number | string) => `itc:city-notice-choice:${CITY_NOTICE_ROUND}:${accountId}`;

export function shouldOfferCityNotices(options: {
  promotions?: boolean; round?: string; answered?: boolean; localChoice: string | null; permission: PushPermission;
}): boolean {
  return options.promotions !== true && options.round === CITY_NOTICE_ROUND && options.answered === false && options.localChoice === null
    && ['granted', 'undetermined', 'denied'].includes(options.permission);
}

export const CITY_NOTICE_COPY: Record<AppLanguage, {
  title: string; body: string; settings: string; activate: string; later: string; busy: string;
  denied: string; settingsButton: string; failed: string; success: string; successBody: string;
}> = {
  es: {
    title: 'No te pierdas los eventos y promociones de NY y NJ',
    body: 'Recibe avisos para descubrir nuevos planes gratuitos, descuentos, experiencias y más.',
    settings: 'Puedes desactivarlos desde Perfil → Notificaciones.',
    activate: 'Activar avisos', later: 'Ahora no', busy: 'Activando avisos…',
    denied: 'Las notificaciones están desactivadas en tu teléfono. Puedes permitirlas desde sus ajustes.',
    settingsButton: 'Abrir ajustes', failed: 'No pudimos activar los avisos. Revisa tu conexión e inténtalo de nuevo.',
    success: 'Avisos activados', successBody: 'Puedes administrarlos desde Perfil → Notificaciones.',
  },
  en: {
    title: 'Don’t miss events and promotions in NY and NJ',
    body: 'Get alerts to discover new free things to do, discounts, experiences and more.',
    settings: 'You can turn them off in Profile → Notifications.',
    activate: 'Enable alerts', later: 'Not now', busy: 'Enabling alerts…',
    denied: 'Notifications are disabled on your phone. You can allow them in your phone settings.',
    settingsButton: 'Open settings', failed: 'We couldn’t enable alerts. Check your connection and try again.',
    success: 'Alerts enabled', successBody: 'Manage them in Profile → Notifications.',
  },
  pt: {
    title: 'Não perca os eventos e promoções de NY e NJ',
    body: 'Receba avisos para descobrir novos passeios gratuitos, descontos, experiências e muito mais.',
    settings: 'Você pode desativá-los em Perfil → Notificações.',
    activate: 'Ativar avisos', later: 'Agora não', busy: 'Ativando avisos…',
    denied: 'As notificações estão desativadas no seu celular. Você pode permiti-las nos ajustes do aparelho.',
    settingsButton: 'Abrir ajustes', failed: 'Não foi possível ativar os avisos. Verifique sua conexão e tente novamente.',
    success: 'Avisos ativados', successBody: 'Gerencie-os em Perfil → Notificações.',
  },
};
