import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../src/theme';

export default function ProfileScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.avatarWrap}>
        <Ionicons name="person" size={40} color={colors.textTertiary} />
      </View>
      <Text style={styles.title}>マイページ</Text>
      <Text style={styles.desc}>
        ログインして料理を投稿しよう
      </Text>
      <TouchableOpacity style={styles.btn}>
        <Text style={styles.btnText}>ログイン / 新規登録</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: colors.background, padding: 40,
  },
  avatarWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: colors.surfaceSecondary,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 8 },
  desc: { fontSize: 14, color: colors.textTertiary, marginBottom: 24 },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: 14, paddingHorizontal: 32,
  },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
