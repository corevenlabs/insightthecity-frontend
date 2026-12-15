import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { christmasLogoActive, nextChristmasLogoCheck } from '../lib/christmasLogo';

export function useChristmasLogo(): boolean {
  const [active, setActive] = useState(christmasLogoActive);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      setActive(christmasLogoActive());
      timer = setTimeout(refresh, nextChristmasLogoCheck());
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, []);
  return active;
}
