import {StyleSheet,View} from 'react-native';
import type {StyleProp,ViewStyle} from 'react-native';
import {Text} from './typography';
import {useLanguage} from '../context/LanguageContext';

export function DropTimeLabel({style}:{style?:StyleProp<ViewStyle>}){
 const {ui}=useLanguage();
 return <View style={[s.badge,style]}><Text style={s.text}>{ui('Por tiempo limitado')}</Text></View>;
}
const s=StyleSheet.create({badge:{alignSelf:'flex-start',maxWidth:'100%',backgroundColor:'#FDDD56',borderRadius:10,paddingHorizontal:12,paddingVertical:6,flexShrink:1},text:{color:'#050505',fontSize:15,lineHeight:22,fontWeight:'700',textTransform:'uppercase',flexShrink:1}});
