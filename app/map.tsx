import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../src/theme';

export default function MapScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>🗺</Text>
      <Text style={styles.title}>マップビュー</Text>
      <Text style={styles.desc}>
        周辺の投稿を地図上に表示します{'\n'}
        （v2で実装予定）
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: 40,
  },
  emoji: { fontSize: 48, marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 8 },
  desc: { fontSize: 14, color: colors.textTertiary, textAlign: 'center', lineHeight: 22 },
});
