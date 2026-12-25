import React, { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plate } from '@/components/Plate';
import { useToast } from '@/components/Toast';
import { Button, Chip } from '@/components/ui';
import { DEMO_QRS, extractCode } from '@/data/seed';
import { fmtTime } from '@/lib/format';
import { useSlotState, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';
import type { Slot, SlotState } from '@/types';

export default function Scan() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const toast = useToast();
  const { slots, mine } = useStore();
  const stateOf = useSlotState();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  const [torch, setTorch] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<{ slot: Slot; st: SlotState } | null>(null);
  const lock = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        setTorch(false);
      };
    }, []),
  );

  const handle = (raw: string) => {
    if (lock.current) return;
    lock.current = true;
    setTimeout(() => {
      lock.current = false;
    }, 2200);

    const id = extractCode(raw);
    const slot = slots.find((s) => s.id === id);
    if (!slot) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      toast(t('notGali'), 'error');
      return;
    }
    const own = mine.find((m) => m.status === 'active' && m.slotId === slot.id);
    if (own) {
      router.push({ pathname: '/session/[id]', params: { id: own.id } });
      return;
    }
    const st = stateOf(slot);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (st.status === 'free') {
      setCode('');
      router.push({ pathname: '/book/[id]', params: { id: slot.id } });
    } else {
      setBusy({ slot, st });
    }
  };

  const granted = !!permission?.granted;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {granted && focused ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => handle(data)}
        />
      ) : null}

      <View style={[styles.top, { paddingTop: insets.top + 14 }]}>
        <Text style={styles.title}>{t('scanTitle')}</Text>
        <Text style={styles.sub}>{t('scanHint')}</Text>
      </View>

      <View style={styles.center} pointerEvents="none">
        {granted ? (
          <View style={styles.frame}>
            <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 18 }]} />
            <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 18 }]} />
            <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 18 }]} />
            <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 18 }]} />
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: 12, paddingHorizontal: 32 }}>
            <View style={styles.camIcon}>
              <Ionicons name="camera" size={34} color="#FFFFFF" />
            </View>
            <Text style={[type.h2, { color: '#FFFFFF', textAlign: 'center' }]}>{t('camTitle')}</Text>
            <Text style={[type.body, { color: 'rgba(255,255,255,0.75)', textAlign: 'center' }]}>{t('camBody')}</Text>
          </View>
        )}
      </View>

      {!granted ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
          <Button label={t('camAllow')} variant="orange" icon="camera" onPress={() => requestPermission()} />
        </View>
      ) : (
        <Pressable onPress={() => setTorch((v) => !v)} style={styles.torch}>
          <Ionicons name={torch ? 'flashlight' : 'flashlight-outline'} size={22} color="#FFFFFF" />
        </Pressable>
      )}

      <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, 12) + 74 }]}>
        <Text style={type.h3}>{t('enterCode')}</Text>
        <View style={styles.codeRow}>
          <TextInput
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            placeholder="GP-SIT-014"
            placeholderTextColor={colors.muted}
            autoCapitalize="characters"
            autoCorrect={false}
            style={styles.input}
            onSubmitEditing={() => code && handle(code)}
          />
          <Button label={t('go')} small onPress={() => code && handle(code)} style={{ width: 76 }} />
        </View>
        <Text style={[type.small, { marginTop: 4 }]}>{t('trySample')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {DEMO_QRS.map((q) => (
            <Chip key={q.code} label={q.code} onPress={() => handle(q.code)} />
          ))}
        </ScrollView>
      </View>

      <Modal transparent animationType="slide" visible={!!busy} onRequestClose={() => setBusy(null)}>
        <View style={styles.backdrop}>
          {busy ? (
            <View style={styles.sheet}>
              <View style={styles.busyIcon}>
                <Ionicons name="time" size={30} color={colors.busy} />
              </View>
              <Text style={[type.h1, { textAlign: 'center' }]}>{t('slotBusyTitle', { bay: busy.slot.label })}</Text>
              <Text style={[type.body, { textAlign: 'center' }]}>
                {busy.st.status === 'stand' ? t('standHeldNote') : busy.st.status === 'occupied' ? t('slotBusyBody', { time: fmtTime(busy.st.until ?? 0) }) : t('slotBusyOver')}
              </Text>
              {busy.st.session ? <Plate number={busy.st.session.plate} masked /> : null}
              <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 8 }}>
                <Button
                  label={t('seeFree')}
                  onPress={() => {
                    setBusy(null);
                    router.navigate('/');
                  }}
                />
                <Button label={t('close')} variant="ghost" onPress={() => setBusy(null)} />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B1322' },
  top: { paddingHorizontal: 20, gap: 4, backgroundColor: 'rgba(11,19,34,0.55)', paddingBottom: 14 },
  title: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 24, lineHeight: 32 },
  sub: { color: 'rgba(255,255,255,0.8)', fontFamily: fonts.medium, fontSize: 14, lineHeight: 21 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 240, height: 240 },
  corner: { position: 'absolute', width: 52, height: 52, borderColor: colors.orange },
  camIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  torch: { position: 'absolute', right: 16, top: '32%', width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(11,19,34,0.6)', alignItems: 'center', justifyContent: 'center' },
  panel: { backgroundColor: '#FFFFFF', borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, padding: 16, gap: 10 },
  codeRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  input: { flex: 1, height: 42, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line, paddingHorizontal: 14, fontFamily: fonts.semi, fontSize: 15, color: colors.ink },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,27,45,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, padding: 24, paddingBottom: 34, alignItems: 'center', gap: 12 },
  busyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.busySoft, alignItems: 'center', justifyContent: 'center' },
});
