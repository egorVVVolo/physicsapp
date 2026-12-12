// The theme: light, dark, or following the phone (the default). The choice is kept in prefs/v1.
// Screens take their colours from `useTheme()` and never import `palette` from tokens directly;
// level colours go through `level()` so their text and tints stay readable on the dark page.
// Figures also take their material fills (`material`) and line weights (`stroke`) from here.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { loadPrefs, savePrefs, type Prefs } from '@/session/storage';
import { themed } from './levelColor';
import { darkMaterial, darkPalette, darkSoft, darkSoftMaterial, material, palette, soft, softMaterial, stroke, type LevelColor, type Material, type Palette, type Soft } from './tokens';

export type ThemeMode = Prefs['mode'];
type Theme = {
  palette: Palette;
  material: Material;
  /** Figure style 3: the white sheet, its grid, and soft bodies with an edge of the same hue. */
  soft: Soft;
  stroke: typeof stroke;
  dark: boolean;
  mode: ThemeMode;
  setMode: (m: ThemeMode) => Promise<void>;
  level: (c: LevelColor) => LevelColor;
};

const light: Theme = { palette, material, soft, stroke, dark: false, mode: 'system', setMode: async () => {}, level: (c) => c };
const ThemeCtx = createContext<Theme>(light);

export function useTheme(): Theme {
  return useContext(ThemeCtx);
}

function build(dark: boolean, mode: ThemeMode, setMode: Theme['setMode']): Theme {
  return {
    palette: dark ? darkPalette : palette,
    material: dark ? darkMaterial : material,
    soft: dark ? darkSoft : soft,
    stroke,
    dark,
    mode,
    setMode,
    level: (c) => themed(c, dark),
  };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  // Static web HTML is rendered with a light palette. Hydrating it with dark props can
  // leave the original inline colours on persistent nodes, even after tab navigation.
  const [storedMode, setModeState] = useState<ThemeMode | null>(null);
  const mode = storedMode ?? 'system';
  useEffect(() => {
    loadPrefs().then(prefs => setModeState(current => current ?? prefs.mode));
  }, []);
  const canFollowSystem = Platform.OS !== 'web' || storedMode !== null;
  const dark = mode === 'dark' || (mode === 'system' && canFollowSystem && scheme === 'dark');
  const value = useMemo<Theme>(
    () =>
      build(dark, mode, async (m) => {
        setModeState(m);
        await savePrefs({ mode: m });
      }),
    [dark, mode],
  );
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

/** Inside a style-3 sheet "paper" is the sheet's white, so label patches and fills match it. */
export function CleanTheme({ children }: { children: ReactNode }) {
  const outer = useTheme();
  const value = useMemo(() => ({ ...outer, material: outer.dark ? darkSoftMaterial : softMaterial, palette: { ...outer.palette, paper: outer.soft.paper, paperLine: outer.soft.grid } }), [outer]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}
