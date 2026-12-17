import { useWindowDimensions } from 'react-native';

// 200% zoom halves the CSS width: a 320 px phone lays out at 160 px. Below this width the longest
// Italian words («scegliereste?», «Candidato») no longer fit the normal type and padding, and wrap
// letter by letter, so the phone screens switch to tighter padding and smaller type.
const compactWidth = 300;

export const useCompact = () => useWindowDimensions().width < compactWidth;
