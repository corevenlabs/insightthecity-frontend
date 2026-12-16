import { Image, type ImageProps } from 'expo-image';
import { useChristmasLogo } from '../hooks/useChristmasLogo';

const logoSource = require('../../assets/images/itc-club-brand.png');
const christmasLogoSource = require('../../assets/images/itc-club-christmas.png');

/** Shared interior brand mark; authentication keeps its existing identity. */
export function ClubLogo({ width = 96, style, header = false }: {
  width?: number;
  style?: ImageProps['style'];
  header?: boolean;
}) {
  const christmas = useChristmasLogo();
  return <Image
    source={christmas ? christmasLogoSource : logoSource}
    style={[{ width, height: width * 2 / 3, flexShrink: 0 }, style]}
    contentFit="contain"
    accessible
    accessibilityLabel="ITC CLUB"
    accessibilityRole={header ? 'header' : 'image'}
  />;
}
