import {Text} from './typography';
import {View,StyleSheet} from 'react-native';
import type {Experience} from '../constants/experiences';
import {BenefitPreview} from './BenefitPreview';
import {useDropClock,dropPrice} from '../lib/drops';
import {formatBenefitCountdown} from '../lib/benefitSchedule';
import {useLanguage} from '../context/LanguageContext';
export function DropCard({experience,width}:{experience:Experience;width:number}){
 const {ui,language}=useLanguage(),state=useDropClock(experience.drop),drop=experience.drop;
 if(!drop||!['active','scheduled','checking'].includes(state.phase))return null;
 return <BenefitPreview experience={experience} width={width} benefitLabel={drop.label} footer={<View style={s.footer}>
 {drop.priceCents!==null&&drop.normalPriceCents!==null&&<Text style={s.price}><Text style={s.normal}>{dropPrice(drop.normalPriceCents,drop.currency,language)}</Text>  {dropPrice(drop.priceCents,drop.currency,language)}</Text>}
 <Text style={s.time}>{state.phase==='checking'?ui('Comprobando disponibilidad…'):`${ui(state.phase==='scheduled'?'Disponible en':'Termina en')} ${formatBenefitCountdown(state.remainingMs,ui)}`}</Text>
 </View>}/>;
}
const s=StyleSheet.create({footer:{gap:5,paddingTop:4},normal:{textDecorationLine:'line-through',color:'#B8B8B8',fontWeight:'400'},price:{color:'#FFFFFF',fontSize:14,lineHeight:20,fontWeight:'700'},time:{color:'#FFFFFF',fontSize:13,lineHeight:18}});
