import './global.css';

import { getDeviceId } from './src/device-id';
import { forgetPresenterCode, usePresenterCode } from './src/presenter-code';
import { PresenterScreen } from './src/screens/presenter-screen';
import { TalkScreen } from './src/screens/talk-screen';
import { getTalkBackend } from './src/talk-backend';

const deviceId = getDeviceId();

export default function App() {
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
