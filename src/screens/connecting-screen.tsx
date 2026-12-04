import { ActivityIndicator, View } from 'react-native';

import { copy } from '../copy';
import brand from '../theme/brand.json';

// Until the state is known: a phone opened mid-talk must not claim the talk is about to start.
export function ConnectingScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-background">
      <ActivityIndicator
        size="large"
        color={brand.colors.accent}
        accessibilityLabel={copy.connecting}
      />
    </View>
  );
}
