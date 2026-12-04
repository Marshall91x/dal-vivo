import { StyleSheet, Text, View } from 'react-native';

import { copy } from '../copy';
import { colors, fontSize, spacing } from '../theme/tokens';

export function WaitingScreen() {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {copy.waiting.title}
      </Text>
      <Text style={styles.privacy}>{copy.waiting.privacy}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.l,
    padding: spacing.l,
    backgroundColor: colors.background,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '800',
    textAlign: 'center',
  },
  privacy: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    textAlign: 'center',
  },
});
