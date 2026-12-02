import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { ApiError } from '../api/client';
import { useI18n } from '../i18n';
import { useTheme, type Theme } from '../theme';
import { getFormatLang } from '../utils/format';

export function Screen({ children, refreshing, onRefresh }: { children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  const t = useTheme();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={t.primary} colors={[t.primary]} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function T({ children, style, muted, small, bold, numberOfLines }: {
  children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; small?: boolean; bold?: boolean; numberOfLines?: number;
}) {
  const t = useTheme();
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: muted ? t.muted : t.text, fontSize: small ? 13 : 15 }, bold && { fontWeight: '600' }, style]}>
      {children}
    </Text>
  );
}

export function Title({ children, subtitle }: { children: ReactNode; subtitle?: ReactNode }) {
  return (
    <View style={{ gap: 2, marginBottom: 4 }}>
      <T style={{ fontSize: 22, fontWeight: '700' }}>{children}</T>
      {subtitle ? <T muted small>{subtitle}</T> : null}
    </View>
  );
}

export function Card({ title, right, children, style }: { title?: string; right?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: t.card, borderColor: t.line }, style]}>
      {(title || right) && (
        <View style={styles.cardHeader}>
          {title ? <T bold style={{ fontSize: 16 }}>{title}</T> : <View />}
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

type Tone = 'good' | 'warn' | 'bad' | 'info' | 'neutral';
const toneColors = (t: Theme, tone: Tone) =>
  tone === 'good' ? [t.goodSoft, t.good] : tone === 'warn' ? [t.warnSoft, t.warn] : tone === 'bad' ? [t.badSoft, t.bad]
    : tone === 'info' ? [t.infoSoft, t.info] : [t.card2, t.muted];

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: Tone }) {
  const t = useTheme();
  const accent = tone ? toneColors(t, tone)[1] : t.line;
  return (
    <View style={[styles.stat, { backgroundColor: t.card, borderColor: t.line, borderLeftColor: accent }]}>
      <T muted small>{label}</T>
      <T style={{ fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</T>
      {hint ? <T muted style={{ fontSize: 12 }}>{hint}</T> : null}
    </View>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  const t = useTheme();
  const [bg, fg] = toneColors(t, tone);
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '600' }}>{children}</Text>
    </View>
  );
}

export const severityTone = (s: string): Tone => (s === 'Critical' ? 'bad' : s === 'Warning' ? 'warn' : 'info');

export function Button({ title, onPress, variant = 'default', disabled, small }: {
  title: string; onPress: () => void; variant?: 'default' | 'primary' | 'ghost'; disabled?: boolean; small?: boolean;
}) {
  const t = useTheme();
  const bg = variant === 'primary' ? t.primary : variant === 'ghost' ? 'transparent' : t.card;
  const fg = variant === 'primary' ? t.primaryInk : variant === 'ghost' ? t.primary : t.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.btn, {
        backgroundColor: bg, borderColor: variant === 'default' ? t.line : bg,
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1, paddingVertical: small ? 6 : 11, paddingHorizontal: small ? 12 : 16,
      }]}
    >
      <Text style={{ color: fg, fontWeight: '600', fontSize: small ? 13 : 15 }}>{title}</Text>
    </Pressable>
  );
}

export function Row({ children, onPress, last }: { children: ReactNode; onPress?: () => void; last?: boolean }) {
  const t = useTheme();
  const content = <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line }]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>{content}</Pressable> : content;
}

export function Toggle({ value, onChange, disabled }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const t = useTheme();
  return <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: t.primary, false: t.line }} thumbColor="#ffffff" />;
}

export function Progress({ value }: { value: number }) {
  const t = useTheme();
  return (
    <View style={{ height: 8, borderRadius: 999, backgroundColor: t.card2, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height: '100%', backgroundColor: t.primary, borderRadius: 999 }} />
    </View>
  );
}

export function Loading() {
  const t = useTheme();
  return <View style={{ padding: 32, alignItems: 'center' }}><ActivityIndicator color={t.primary} /></View>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <View style={{ padding: 20, alignItems: 'center' }}><T muted>{children}</T></View>;
}

export function ErrorText({ error }: { error: unknown }) {
  const t = useTheme();
  const fallback = getFormatLang() === 'en' ? 'An error occurred' : 'Đã có lỗi xảy ra';
  const msg = error instanceof ApiError || error instanceof Error ? error.message : fallback;
  return (
    <View style={{ backgroundColor: t.badSoft, borderRadius: 8, padding: 12 }}>
      <Text style={{ color: t.bad }}>{msg}</Text>
    </View>
  );
}

export function LangSwitch() {
  const t = useTheme();
  const { lang, setLang } = useI18n();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.card2, borderRadius: 8, padding: 2, borderWidth: 1, borderColor: t.line }}>
      {(['vi', 'en'] as const).map((code) => (
        <Pressable
          key={code}
          onPress={() => setLang(code)}
          style={{
            paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6,
            backgroundColor: lang === code ? t.card : 'transparent',
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: lang === code ? '700' : '500', color: lang === code ? t.primary : t.muted }}>
            {code.toUpperCase()}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 14 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 },
  stat: { flexBasis: '47%', flexGrow: 1, borderWidth: StyleSheet.hairlineWidth, borderLeftWidth: 4, borderRadius: 12, padding: 12, gap: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  btn: { borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
});
