// The colours of the lesson drawings, light and dark, as in the prototypes. Each set has its own table because a
// name like 'v' means "the level's colour" there: violet in Forces, magenta in Momentum, orange in Energy.
// Only the names the drawings use are listed (art.test.ts paints every drawing in both themes).

export type SetColors = { light: Record<string, string>; dark: Record<string, string> };

// The equipment keeps its enamel blue in both themes; metal rims and
// chart ink change with the surface behind them.
const equipment: SetColors = {
  light: {
    shadow: '#E8EEFA', rail: '#E0EAFC', lip: '#B3C9ED', rim: '#90ADE2', paper: '#FFFFFF',
    iron: '#213860', steel: '#506EA4', cobalt: '#1B4296', enamel: '#376BDD', sky: '#7BAFFF',
    cream: '#FFF1B2', bronze: '#734000', plot: '#142E68', 'graph-axis': '#314C7D', 'sky-pane': '#D6EBFF',
  },
  dark: {
    shadow: '#0A101A', rail: '#364864', lip: '#263657', rim: '#7596D3', paper: '#EAF2FF',
    iron: '#16264A', steel: '#6586BF', cobalt: '#214DAA', enamel: '#3665CC', sky: '#8AB8FF',
    cream: '#FFF2C4', bronze: '#623000', plot: '#E5EEFF', 'graph-axis': '#96B6EA', 'sky-pane': '#456A92',
  },
};

export const motionColors: SetColors = {
  light: { ...equipment.light, 'a-left': '#AEBBDB', 'a-right': '#93A3CB', 'a-top': '#CDD7EE', 'b-band': '#7096F8', 'b-left': '#5C86F5', 'b-right': '#2F59D0', 'b-top': '#A9BEFF', ball: '#5C86F5', 'ball-hi': '#DDE6FF', 'ball-lit': '#86A6FF', ghost: '#D3DEFC', 'ghost-lit': '#E6EDFE', hub: '#C8D4F2', 'p-left': '#C3D3FD', 'p-right': '#A3BBF5', 'p-top': '#E4EBFF', 'axis-ink': '#284FB9', pa: '#AFC4FB', 'pa-side': '#7F9CEB', 's-left': '#DCE3F2', 's-mark': '#FFFFFF', 's-right': '#CBD5EA', 's-top': '#EEF2FB', tick: '#C5D0EA', tyre: '#27324D', 'tyre-side': '#1B2338', y: '#FFC531', 'y-side': '#D99A0B' },
  dark: { ...equipment.dark, 'a-left': '#2E3850', 'a-right': '#252E43', 'a-top': '#3A4560', 'b-band': '#668CF2', 'b-left': '#527CEB', 'b-right': '#2C4FB4', 'b-top': '#9FB6FF', ball: '#5A84F2', 'ball-hi': '#D6E1FF', 'ball-lit': '#82A3FF', ghost: '#2A3656', 'ghost-lit': '#34436A', hub: '#5B6A8E', 'p-left': '#2E3C61', 'p-right': '#243150', 'p-top': '#3A4A72', 'axis-ink': '#82A3FF', pa: '#6F8FE6', 'pa-side': '#4567C4', 's-left': '#232C3D', 's-mark': '#323D52', 's-right': '#2B364A', 's-top': '#1B2230', tick: '#334059', tyre: '#0C1018', 'tyre-side': '#06080D', y: '#FFC531', 'y-side': '#D99A0B' },
};

export const forcesColors: SetColors = {
  light: { 'a-left': '#AEBBDB', 'a-right': '#93A3CB', 'a-top': '#CDD7EE', air: '#E4DDFE', hub: '#C8D4F2', 's-left': '#DCE3F2', 's-right': '#CBD5EA', 's-top': '#EEF2FB', tyre: '#27324D', 'tyre-side': '#1B2338', 'v-band': '#9E88F5', 'v-left': '#8C72F2', 'v-right': '#5E43CC', 'v-top': '#CEC3FF', 'vp-left': '#DCD3FE', 'vp-right': '#C2B5F7', 'vp-top': '#F0ECFF', vpa: '#C6B8FC', 'vpa-side': '#977FEC', y: '#FFC531', 'y-side': '#D99A0B' },
  dark: { 'a-left': '#2E3850', 'a-right': '#252E43', 'a-top': '#3A4560', air: '#2C2652', hub: '#5B6A8E', 's-left': '#232C3D', 's-right': '#2B364A', 's-top': '#1B2230', tyre: '#0C1018', 'tyre-side': '#06080D', 'v-band': '#8B72EE', 'v-left': '#7A5FE6', 'v-right': '#4F35B5', 'v-top': '#B3A4FF', 'vp-left': '#322B5E', 'vp-right': '#28224C', 'vp-top': '#3D3570', vpa: '#8D76EE', 'vpa-side': '#6248CF', y: '#FFC531', 'y-side': '#D99A0B' },
};

export const momentumColors: SetColors = {
  light: { 'a-left': '#AEBBDB', 'a-right': '#93A3CB', 'a-top': '#CDD7EE', hub: '#C8D4F2', 's-left': '#DCE3F2', 's-right': '#CBD5EA', 's-top': '#EEF2FB', tyre: '#27324D', 'tyre-side': '#1B2338', 'v-band': '#E46FAC', 'v-left': '#D9549A', 'v-right': '#A82B6C', 'v-top': '#F8BEDD', 'vp-left': '#F8D8E8', 'vp-right': '#EFBFD7', 'vp-top': '#FDEEF6', vpa: '#F2B3D2', 'vpa-side': '#D87BAA', y: '#FFC531', 'y-side': '#D99A0B' },
  dark: { 'a-left': '#2E3850', 'a-right': '#252E43', 'a-top': '#3A4560', hub: '#5B6A8E', 's-left': '#232C3D', 's-right': '#2B364A', 's-top': '#1B2230', tyre: '#0C1018', 'tyre-side': '#06080D', 'v-band': '#D55E9D', 'v-left': '#C8458A', 'v-right': '#8F2259', 'v-top': '#F29BCB', 'vp-left': '#3E1F37', 'vp-right': '#32192C', 'vp-top': '#4C2542', vpa: '#D673A8', 'vpa-side': '#A9497C', y: '#FFC531', 'y-side': '#D99A0B' },
};

export const energyColors: SetColors = {
  light: { 'a-left': '#AEBBDB', 'a-right': '#93A3CB', 'a-top': '#CDD7EE', ball: '#5C86F5', 'ball-hi': '#DDE6FF', 'ball-lit': '#86A6FF', hub: '#C8D4F2', rope: '#3A3F4B', 's-left': '#DCE3F2', 's-right': '#CBD5EA', 's-top': '#EEF2FB', tyre: '#27324D', 'tyre-side': '#1B2338', 'v-band': '#F09252', 'v-left': '#E8792F', 'v-right': '#B9530F', 'v-top': '#FFD5B8', 'vp-left': '#FCDFCB', 'vp-right': '#F5C7A8', 'vp-top': '#FFF2E8', vpa: '#F8C3A0', 'vpa-side': '#E0905C', y: '#FFC531', 'y-side': '#D99A0B' },
  dark: { 'a-left': '#2E3850', 'a-right': '#252E43', 'a-top': '#3A4560', ball: '#5A84F2', 'ball-hi': '#D6E1FF', 'ball-lit': '#82A3FF', hub: '#5B6A8E', rope: '#AEB6C6', 's-left': '#232C3D', 's-right': '#2B364A', 's-top': '#1B2230', tyre: '#0C1018', 'tyre-side': '#06080D', 'v-band': '#E3833F', 'v-left': '#D96A20', 'v-right': '#9E450B', 'v-top': '#FFBB8F', 'vp-left': '#3F2413', 'vp-right': '#331D0F', 'vp-top': '#4D2C17', vpa: '#E39461', 'vpa-side': '#B5622D', y: '#FFC531', 'y-side': '#D99A0B' },
};

export const fluidsMaterialsColors: SetColors = {
  light: { 'a-left': '#AEBBDB', 'a-right': '#93A3CB', 'a-top': '#CDD7EE', ball: '#5C86F5', 'ball-hi': '#DDE6FF', 'ball-lit': '#86A6FF', 'f-left': '#2BA3AE', 'fp-left': '#C4ECF0', 'fp-right': '#A2DDE3', 'fp-top': '#E4F6F8', fpa: '#9FD8DE', 'fpa-side': '#58AEB7', 'm-band': '#91B948', 'm-left': '#7BA72C', 'm-right': '#4F7A00', 'm-top': '#D5E9A8', 'mp-top': '#F2F8E5', mpa: '#C4DC93', 'mpa-side': '#90B353', 's-left': '#DCE3F2', 's-right': '#CBD5EA', 's-top': '#EEF2FB', 'w-left': '#93D5DC', 'w-right': '#66BEC7', 'w-top': '#D4F0F3', y: '#FFC531', 'y-side': '#D99A0B' },
  dark: { 'a-left': '#2E3850', 'a-right': '#252E43', 'a-top': '#3A4560', ball: '#5A84F2', 'ball-hi': '#D6E1FF', 'ball-lit': '#82A3FF', 'f-left': '#1B8F9A', 'fp-left': '#133338', 'fp-right': '#0F2A2E', 'fp-top': '#183C41', fpa: '#40A9B4', 'fpa-side': '#23818B', 'm-band': '#80AB37', 'm-left': '#6A9622', 'm-right': '#3E6000', 'm-top': '#B9D87C', 'mp-top': '#27341B', mpa: '#8EB04F', 'mpa-side': '#62862A', 's-left': '#232C3D', 's-right': '#2B364A', 's-top': '#1B2230', 'w-left': '#1B6C75', 'w-right': '#145158', 'w-top': '#1F4C52', y: '#FFC531', 'y-side': '#D99A0B' },
};
