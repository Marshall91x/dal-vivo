import './global.css';

import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { useFonts } from 'expo-font';

import { getDeviceId } from './src/device-id';
import { forgetPresenterCode, usePresenterCode } from './src/presenter-code';
import { PresenterScreen } from './src/screens/presenter-screen';
import { TalkScreen } from './src/screens/talk-screen';
import { getTalkBackend } from './src/talk-backend';

const deviceId = getDeviceId();

// The talk's typeface (DV-09): one family with real weights, so bold is never synthesized.
// global.css applies it to every text; until it loads the system font stands in.
const fonts = [
  {
    fontFamily: 'Inter',
    fontDefinitions: [
      { path: Inter_400Regular, weight: 400 },
      { path: Inter_700Bold, weight: 700 },
      { path: Inter_800ExtraBold, weight: 800 },
    ],
  },
];

export default function App() {
  useFonts(fonts);
  const presenterCode = usePresenterCode();
  if (presenterCode) {
    return (
      // Keyed by code: a new link starts a fresh check instead of showing the previous verdict.
      <PresenterScreen
        key={presenterCode}
        backend={getTalkBackend()}
        code={presenterCode}
        publicUrl={globalThis.location.origin}
        onInvalidCode={forgetPresenterCode}
      />
    );
  }
  return <TalkScreen backend={getTalkBackend()} deviceId={deviceId} />;
}
