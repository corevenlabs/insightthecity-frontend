import {useEffect,useState} from 'react';
import {AppState} from 'react-native';
export type DropOffer={version:string;phase:'scheduled'|'active'|'ended';startsAt:string;endsAt:string;label:string;details:string;access:'free'|'premium';action:'qr'|'external';normalPriceCents:number|null;priceCents:number|null;currency:'usd'|'eur'|'brl';serverTime:string;receivedAt?:number};
export function dropState(drop:DropOffer|null|undefined,now=Date.now()){
 if(!drop)return {phase:'none' as const,remainingMs:0};
 const server=Date.parse(drop.serverTime),start=Date.parse(drop.startsAt),end=Date.parse(drop.endsAt);
 const clock=Number.isFinite(server)?server+Math.max(0,now-(drop.receivedAt??now)):now;
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return {phase:'unavailable' as const,remainingMs:0};
 if(clock>=end||drop.phase==='ended')return {phase:'ended' as const,remainingMs:0};
 // Only the server can authorize the start of the promotion.
 if(drop.phase==='scheduled')return {phase:clock>=start?'checking' as const:'scheduled' as const,remainingMs:Math.max(0,start-clock)};
 return {phase:'active' as const,remainingMs:end-clock};
}
export function useDropClock(drop:DropOffer|null|undefined,refresh?:()=>void){
 const [now,setNow]=useState(()=>Date.now()),state=dropState(drop,now);
 const hasDrop=Boolean(drop),version=drop?.version,phase=drop?.phase;
 useEffect(()=>{if(!hasDrop)return;const t=setInterval(()=>setNow(Date.now()),1000);const l=AppState.addEventListener('change',s=>{if(s==='active'){setNow(Date.now());refresh?.();}});return()=>{clearInterval(t);l.remove();};},[version,refresh,hasDrop]);
 useEffect(()=>{if(!hasDrop||!refresh)return;if(state.phase==='checking'||(state.phase==='ended'&&phase!=='ended'))refresh();const t=setInterval(refresh,30000);return()=>clearInterval(t);},[state.phase,version,phase,refresh,hasDrop]);
 return state;
}
export const dropPrice=(value:number,currency:string,language:string)=>new Intl.NumberFormat(language==='pt'?'pt-BR':language==='en'?'en-US':'es-US',{style:'currency',currency}).format(value/100);
