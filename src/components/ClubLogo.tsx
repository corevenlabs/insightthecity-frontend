import { Image, type ImageProps } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useChristmasLogo } from '../hooks/useChristmasLogo';

// A small, flat decoration only. The existing logo asset and its colors stay intact.
const hatSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
<path fill="#D72632" d="M64 111C70 78 91 29 122 22C98 3 66 10 42 37C28 54 22 73 23 91L42 98C45 74 56 61 69 57C65 78 58 94 55 108Z"/>
<path fill="#D72632" d="M64 111C72 83 88 47 122 22C144 40 153 73 169 109L158 122L77 128Z"/>
<path fill="#FFFFFF" d="M66 105C96 99 137 101 168 109C174 111 176 126 170 132C139 124 98 123 68 131C60 131 57 111 66 105Z"/>
<circle cx="25" cy="96" r="17" fill="#FFFFFF"/>
</svg>`;
const hatSource = { uri: `data:image/svg+xml;utf8,${encodeURIComponent(hatSvg)}` };
const logoSource = require('../../assets/images/itc-club-brand.png');

/** Shared interior brand mark; authentication keeps its existing identity. */
export function ClubLogo({ width = 96, style, header = false }: {
  width?: number;
  style?: ImageProps['style'];
  header?: boolean;
}) {
  const christmas = useChristmasLogo();
  const size = { width, height: width * 2 / 3, flexShrink: 0 };
  if (!christmas) return <Image
    source={logoSource}
    style={[size, style]}
    contentFit="contain"
    accessible
    accessibilityLabel="ITC CLUB"
    accessibilityRole={header ? 'header' : 'image'}
  />;
  return <View
    style={[size, style as StyleProp<ViewStyle>]}
    accessible
    accessibilityLabel="ITC CLUB"
    accessibilityRole={header ? 'header' : 'image'}
  >
    <Image source={logoSource} style={{ width: '100%', height: '100%' }} contentFit="contain" accessible={false} />
    <Image source={hatSource} contentFit="contain" accessible={false} pointerEvents="none"
      style={{ position: 'absolute', left: width * 0.035, top: -width * 0.11, width: width * 0.30, height: width * 0.30 * 140 / 180 }} />
  </View>;
}
