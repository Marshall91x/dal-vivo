import './global.css';

import { useEffect, useState } from 'react';

import { getDeviceId } from './src/device-id';
import { forgetPresenterCode, takePresenterCode } from './src/presenter-code';
import { PresenterScreen } from './src/screens/presenter-screen';
import { TalkScreen } from './src/screens/talk-screen';
import { getTalkBackend } from './src/talk-backend';

const deviceId = getDeviceId();

export default function App() {
  // Taking the code also removes it from the address bar.
  const [presenterCode, setPresenterCode] = useState(takePresenterCode);

  useEffect(() => {
    if (presenterCode) return;
    // Pasting the presenter link into a tab already on the public page changes only the fragment.
    const onHashChange = () => setPresenterCode(takePresenterCode());
    globalThis.addEventListener?.('hashchange', onHashChange);
    return () => globalThis.removeEventListener?.('hashchange', onHashChange);
  }, [presenterCode]);

  if (presenterCode) {
    return (
      <PresenterScreen
        backend={getTalkBackend()}
        code={presenterCode}
        publicUrl={globalThis.location.origin}
        onInvalidCode={forgetPresenterCode}
      />
    );
  }
  return <TalkScreen backend={getTalkBackend()} deviceId={deviceId} />;
}
