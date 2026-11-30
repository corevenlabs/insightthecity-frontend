import {API_URL} from '../constants/api';
import type {BenefitCode} from './benefits';
async function request<T>(id:string,action:string,token?:string|null,signal?:AbortSignal):Promise<T>{
 const r=await fetch(`${API_URL}/api/drops/${encodeURIComponent(id)}/${action}`,{method:action==='code'?'POST':'GET',signal,headers:{...(token?{Authorization:`Bearer ${token}`}:{})}});const body=await r.json();if(!r.ok)throw Error(body.message||'Promoción no disponible.');return body as T;
}
export const issueDropCode=(id:string,token:string)=>request<BenefitCode>(id,'code',token);
export const dropAccess=(id:string,token:string|null,signal:AbortSignal)=>request<{url:string;privateCode:string|null}>(id,'access',token,signal);
