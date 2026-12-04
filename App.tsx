import { StatusBar } from 'expo-status-bar';

import { WaitingScreen } from './src/screens/waiting-screen';

export default function App() {
  return (
    <>
      <WaitingScreen />
      <StatusBar style="light" />
    </>
  );
}
