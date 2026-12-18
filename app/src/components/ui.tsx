import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tone } from '@/lib/status';
import { useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';
import type { Status } from '@/types';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

// ---------- Button ----------

type Variant = 'primary' | 'orange' | 'outline' | 'light' | 'ghost' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  small,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = {
    primary: { bg: colors.sign, fg: '#FFFFFF', border: colors.sign },
    orange: { bg: colors.orange, fg: colors.ink, border: colors.orange },
    outline: { bg: 'transparent', fg: colors.sign, border: colors.sign },
    light: { bg: '#FFFFFF', fg: colors.ink, border: '#FFFFFF' },
    ghost: { bg: 'transparent', fg: colors.sign, border: 'transparent' },
    danger: { bg: colors.busySoft, fg: colors.busy, border: colors.busySoft },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: v.bg, borderColor: v.border, opacity: off ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 18 : 20} color={v.fg} /> : null}
          <Text style={[styles.btnText, small && { fontSize: 14 }, { color: v.fg }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

// ---------- Chip ----------

export function Chip({
  label,
  selected,
  onPress,
  icon,
  onDark,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  onDark?: boolean;
}) {
  const bg = selected ? (onDark ? '#FFFFFF' : colors.sign) : onDark ? 'rgba(255,255,255,0.14)' : '#FFFFFF';
  const fg = selected ? (onDark ? colors.sign : '#FFFFFF') : onDark ? '#FFFFFF' : colors.ink2;
  const border = selected ? bg : onDark ? 'rgba(255,255,255,0.25)' : colors.line;
  return (
    <Pressable onPress={onPress} style={[styles.chip, { backgroundColor: bg, borderColor: border }]}>
      {icon ? <Ionicons name={icon} size={15} color={fg} /> : null}
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

// ---------- Segmented ----------

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  onDark,
}: {
  options: { key: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (k: T) => void;
  onDark?: boolean;
}) {
  return (
    <View style={[styles.seg, { backgroundColor: onDark ? 'rgba(255,255,255,0.14)' : colors.offSoft }]}>
      {options.map((o) => {
        const on = o.key === value;
        const fg = on ? colors.ink : onDark ? '#FFFFFF' : colors.ink2;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} style={[styles.segItem, on && styles.segItemOn]}>
            {o.icon ? <Ionicons name={o.icon} size={17} color={fg} /> : null}
            <Text style={[styles.segText, { color: fg }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Status pill ----------

export function StatusPill({ status, big }: { status: Status; big?: boolean }) {
  const t = useT();
  const m = tone(status);
  return (
    <View style={[styles.pill, { backgroundColor: m.bg }, big && { paddingVertical: 7, paddingHorizontal: 12 }]}>
      <Ionicons name={m.icon} size={big ? 17 : 14} color={m.fg} />
      <Text style={[styles.pillText, { color: m.fg }, big && { fontSize: 14 }]}>{t(m.key)}</Text>
    </View>
  );
}

// ---------- Header ----------

export function Header({
  title,
  subtitle,
  back = true,
  right,
  dark,
  compact,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
  dark?: boolean;
  compact?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const fg = dark ? '#FFFFFF' : colors.ink;
  return (
    <View
      style={[
        styles.header,
        { paddingTop: (compact && Platform.OS === 'ios' ? 14 : insets.top) + 8, backgroundColor: dark ? colors.ink : colors.bg },
      ]}
    >
      {back ? (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={8}
          style={[styles.backBtn, { backgroundColor: dark ? 'rgba(255,255,255,0.12)' : '#FFFFFF', borderColor: dark ? 'transparent' : colors.line }]}
        >
          <Ionicons name={compact ? 'close' : 'chevron-back'} size={22} color={fg} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={[type.h1, { color: fg, fontSize: 22 }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[type.small, dark && { color: 'rgba(255,255,255,0.7)' }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

// ---------- Screen ----------

export function Screen({
  children,
  header,
  footer,
  scroll = true,
  dark,
  contentStyle,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  dark?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const bg = dark ? colors.ink : colors.bg;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {header}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ paddingBottom: footer ? 24 : insets.bottom + 28 }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

// ---------- Field ----------

export function Field({
  label,
  error,
  hint,
  style,
  ...rest
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.h3}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        {...rest}
        style={[styles.input, error ? { borderColor: colors.busy } : null, style]}
      />
      {error ? <Text style={[type.small, { color: colors.busy }]}>{error}</Text> : hint ? <Text style={type.small}>{hint}</Text> : null}
    </View>
  );
}

// ---------- small helpers ----------

export function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={type.h2}>{title}</Text>
      {right}
    </View>
  );
}

export function Meta({ icon, text, color }: { icon: IconName; text: string; color?: string }) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={14} color={color ?? colors.muted} />
      <Text style={[type.small, color ? { color } : null]}>{text}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: React.ReactNode }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={30} color={colors.sign} />
      </View>
      <Text style={[type.h2, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[type.body, { textAlign: 'center', maxWidth: 300 }]}>{body}</Text>
      {action}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  btn: {
    height: 54,
    borderRadius: radius.row,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnSmall: { height: 42, borderRadius: 12, paddingHorizontal: 14 },
  btnText: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontFamily: fonts.semi, fontSize: 14, lineHeight: 20 },
  seg: { flexDirection: 'row', padding: 4, borderRadius: 14, gap: 4 },
  segItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 11 },
  segItemOn: { backgroundColor: '#FFFFFF' },
  segText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, paddingHorizontal: 9, borderRadius: 999, alignSelf: 'flex-start' },
  pillText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  footer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: colors.line, gap: 10 },
  input: {
    height: 54,
    borderRadius: radius.row,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    fontFamily: fonts.semi,
    fontSize: 16,
    color: colors.ink,
  },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 22, marginBottom: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 24 },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.signSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16 },
});
