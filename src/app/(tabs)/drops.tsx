import {Text} from '../../components/typography';
import {DropCard} from '../../components/DropCard';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {useLanguage} from '../../context/LanguageContext';
import {TagFilter} from '../../components/TagFilter';
import {matchesExperienceTags} from '../../lib/experienceFilters';
import {fetchExperiences} from '../../lib/experiences';
import type {Experience} from '../../constants/experiences';
import {useCallback,useState} from 'react';
import {useFocusEffect,router} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {ScrollView,View,TouchableOpacity,StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
export default function DropsScreen(){
 const {contentWidth,gutter}=useResponsiveLayout(),{ui,language}=useLanguage();
 const [items,setItems]=useState<Experience[]>([]),[tags,setTags]=useState<string[]>([]),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 useFocusEffect(useCallback(()=>{void retry;let active=true;const load=()=>{void fetchExperiences('drops',language).then(rows=>{if(active){setItems(rows);setError(false);}}).catch(()=>{if(active)setError(true);});};load();const timer=setInterval(load,30000);return()=>{active=false;clearInterval(timer);};},[language,retry]));
 return <SafeAreaView style={s.page}><ScrollView contentContainerStyle={{paddingHorizontal:gutter,paddingBottom:100}}><View style={s.header}><TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Volver')} style={s.back} onPress={()=>router.back()}><Ionicons name="arrow-back" size={26} color="#FDDD56"/></TouchableOpacity><Text style={s.title}>DROPS <Text style={s.gold}>{ui('Por tiempo limitado').toUpperCase()}</Text></Text></View><TagFilter items={items} selected={tags} onChange={setTags}/>{error&&<TouchableOpacity accessibilityRole="button" style={s.back} onPress={()=>setRetry(n=>n+1)}><Text style={s.subtitle}>{ui('No se pudo cargar el contenido.')} {ui('Reintentar')}</Text></TouchableOpacity>}{items.filter(x=>matchesExperienceTags(x,tags)).map(x=><View key={x.id} style={{marginBottom:20}}><DropCard experience={x} width={contentWidth}/></View>)}{!items.some(x=>x.drop&&x.drop.phase!=='ended')&&<Text style={s.subtitle}>{ui('No hay Drops activos por ahora.')}</Text>}</ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#050505'},header:{flexDirection:'row',alignItems:'center',gap:16,marginBottom:16},back:{minWidth:48,minHeight:48,justifyContent:'center'},title:{fontSize:18,lineHeight:24,fontWeight:'700',letterSpacing:0.4,textTransform:'uppercase',flexShrink:1,color:'#FFFFFF'},gold:{color:'#FDDD56'},subtitle:{fontSize:15,lineHeight:22,color:'#FFFFFF',marginVertical:16}});
