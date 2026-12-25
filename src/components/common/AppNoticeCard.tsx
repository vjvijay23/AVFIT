import { useTheme, useThemeStyles } from '../../theme/ThemeContext';
import React from 'react';
import { Text, View } from 'react-native';
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react-native';
import { Colors } from '../../theme/colors';

type NoticeTone = 'info' | 'success' | 'warning' | 'error';
type Props = { message: string; tone?: NoticeTone; title?: string; compact?: boolean };

function getTonePalette(tone: NoticeTone, isDark: boolean) {
  if (isDark) {
    switch (tone) {
      case 'success':
        return { background: 'rgba(152, 201, 114, 0.14)', border: 'rgba(152, 201, 114, 0.35)', icon: Colors.success, title: Colors.success, text: Colors.textPrimary };
      case 'warning':
        return { background: 'rgba(232, 168, 104, 0.14)', border: 'rgba(232, 168, 104, 0.35)', icon: Colors.warning, title: Colors.warning, text: Colors.textPrimary };
      case 'error':
        return { background: 'rgba(232, 126, 109, 0.14)', border: 'rgba(232, 126, 109, 0.35)', icon: Colors.danger, title: Colors.danger, text: Colors.textPrimary };
      default:
        return { background: Colors.primarySoft, border: 'rgba(124, 98, 184, 0.35)', icon: Colors.primaryLight, title: Colors.primaryLight, text: Colors.textPrimary };
    }
  }
  switch (tone) {
    case 'success':
      return { background: '#E8F3EC', border: '#B9DAC5', icon: '#3D7A2E', title: '#2C5C20', text: '#121014' };
    case 'warning':
      return { background: '#FFF4E5', border: '#ECD09E', icon: '#A6631B', title: '#704B00', text: '#121014' };
    case 'error':
      return { background: '#FCE9E7', border: '#F0BDB7', icon: '#B53835', title: '#8E2C29', text: '#121014' };
    default:
      return { background: '#EFEAF8', border: '#D4C7ED', icon: '#5E4694', title: '#473373', text: '#121014' };
  }
}

export default function AppNoticeCard({ message, tone = 'info', title, compact = false }: Props) {
  const styles = useThemeStyles(createStyles);
  const { mode } = useTheme();
  const colors = getTonePalette(tone, mode === 'dark');
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'warning' ? TriangleAlert : tone === 'error' ? AlertCircle : Info;
  return (
    <View accessibilityRole="alert" style={[styles.card, compact && styles.compact, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <Icon size={compact ? 18 : 20} color={colors.icon} style={styles.icon} />
      <View style={styles.content}>
        {!!title && <Text style={[styles.title, compact && styles.compactTitle, { color: colors.title }]}>{title}</Text>}
        <Text style={[styles.message, compact && styles.compactMessage, { color: colors.text }]}>{message}</Text>
      </View>
    </View>
  );
}

const createStyles = () => ({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, padding: 15, borderWidth: 1, borderRadius: 17, marginBottom: 14 },
  compact: { padding: 12, borderRadius: 14, marginBottom: 12 },
  icon: { marginTop: 1 },
  content: { flex: 1 },
  title: { fontSize: 15, lineHeight: 20, fontWeight: '900', marginBottom: 2 },
  compactTitle: { fontSize: 14, lineHeight: 18 },
  message: { color: Colors.textPrimary, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  compactMessage: { fontSize: 13.5, lineHeight: 19 },
});
