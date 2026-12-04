import './global.css';

import { useState } from 'react';

import { getDeviceId } from './src/device-id';
import { takePresenterCode } from './src/presenter-code';
import { PresenterScreen } from './src/screens/presenter-screen';
import { TalkScreen } from './src/screens/talk-screen';
import { getTalkBackend } from './src/talk-backend';

const deviceId = getDeviceId();

export default function App() {
  // Read once: taking the code also removes it from the address bar.
  const [presenterCode] = useState(takePresenterCode);
  if (presenterCode) {
    return (
      <PresenterScreen
        backend={getTalkBackend()}
        code={presenterCode}
        publicUrl={globalThis.location.origin}
      />
    );
  }
  return <TalkScreen backend={getTalkBackend()} deviceId={deviceId} />;
}
