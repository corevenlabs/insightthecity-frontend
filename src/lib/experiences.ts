import type { AppLanguage } from '../context/LanguageContext';
import { API_URL } from '../constants/api';
import type { Experience } from '../constants/experiences';

export async function fetchExperiences(section?: string, language: AppLanguage = 'es'): Promise<Experience[]> {
  const params = new URLSearchParams();
  if (section) params.set('section', section);
  params.set('lang', language);
  params.set('_fresh', String(Date.now()));
  const response = await fetch(`${API_URL}/api/experiences?${params.toString()}`, {
    headers: { 'Cache-Control': 'no-cache' },
  });
  if (!response.ok) throw new Error('No se pudo actualizar el contenido.');
  const rows=await response.json() as Experience[];
  return rows.map(item=>({...item,drop:item.drop?{...item.drop,receivedAt:Date.now()}:item.drop}));
}

export async function fetchExperience(id: string, language: AppLanguage = 'es', token?: string | null, signal?: AbortSignal): Promise<Experience> {
  const response = await fetch(`${API_URL}/api/experiences/${encodeURIComponent(id)}?lang=${language}&_fresh=${Date.now()}`, {
    ...(signal ? { signal } : {}),
    headers: { 'Cache-Control': 'no-cache', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!response.ok) throw new Error('Contenido no disponible.');
  const item = await response.json() as Experience;
  const responseDate = response.headers?.get?.('Date');
  const serverTime = responseDate && Number.isFinite(Date.parse(responseDate)) ? new Date(responseDate).toISOString() : item.couponServerTime;
  return { ...item, drop:item.drop?{...item.drop,receivedAt:Date.now()}:item.drop, couponServerTime: serverTime, couponReceivedAt: Date.now() };
}
