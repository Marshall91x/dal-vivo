import './global.css';

import { getDeviceId } from './src/device-id';
import { TalkScreen } from './src/screens/talk-screen';
import { getTalkBackend } from './src/talk-backend';

const deviceId = getDeviceId();

export default function App() {
  return <TalkScreen backend={getTalkBackend()} deviceId={deviceId} />;
}
