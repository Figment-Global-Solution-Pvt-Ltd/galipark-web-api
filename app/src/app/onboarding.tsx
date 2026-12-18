import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/Logo';
import { Plate } from '@/components/Plate';
import { Button, Field, Screen, Segmented } from '@/components/ui';
import { normPlate, validPlate } from '@/lib/format';
import { useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';
import type { Lang, VehicleType } from '@/types';

const LANGS: { key: Lang; native: string; sub: string }[] = [
  { key: 'en', native: 'English', sub: 'English' },
  { key: 'hi', native: 'हिन्दी', sub: 'Hindi' },
  { key: 'mr', native: 'मराठी', sub: 'Marathi' },
];

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const { lang, actions } = useStore();
  const [step, setStep] = useState(0);
  const [num, setNum] = useState('');
  const [nick, setNick] = useState('');
  const [vt, setVt] = useState<VehicleType>('car');
  const [err, setErr] = useState('');

  const finish = () => {
    actions.finishOnboarding();
    router.replace('/');
  };

  const saveVehicle = async () => {
    const n = normPlate(num);
    if (!validPlate(n)) {
      setErr(t('plateInvalid'));
      return;
    }
    const r = await actions.addVehicle({ number: n, nickname: nick.trim() || (vt === 'car' ? t('car') : t('bike')), type: vt });
    if (!r.ok && r.error === 'other') return; // the server could not be reached: a message is shown, stay here
    finish();
  };

  const footer =
    step === 0 ? (
      <Button label={t('continue')} onPress={() => setStep(1)} />
    ) : step === 1 ? (
      <Button label={t('continue')} onPress={() => setStep(2)} />
    ) : (
      <>
        <Button label={t('saveAndStart')} onPress={saveVehicle} disabled={num.length < 6} />
        <Button label={t('skip')} variant="ghost" onPress={finish} />
      </>
    );

  return (
    <Screen
      footer={footer}
      header={
        <View style={[styles.top, { paddingTop: insets.top + 16 }]}>
          <Logo />
          <View style={styles.dots}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.dot, i === step && styles.dotOn]} />
            ))}
          </View>
        </View>
      }
    >
      {step === 0 ? (
        <View style={styles.body}>
          <Text style={type.display}>{t('chooseLang')}</Text>
          <Text style={type.body}>{t('chooseLangSub')}</Text>
          <View style={{ gap: 12, marginTop: 12 }}>
            {LANGS.map((l) => {
              const on = l.key === lang;
              return (
                <Pressable key={l.key} onPress={() => actions.setLang(l.key)} style={[styles.lang, on && styles.langOn]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.langNative}>{l.native}</Text>
                    <Text style={type.small}>{l.sub}</Text>
                  </View>
                  <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={26} color={on ? colors.sign : colors.line} />
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {step === 1 ? (
        <View style={styles.body}>
          <Text style={type.display}>{t('howTitle')}</Text>
          <View style={{ gap: 14, marginTop: 14 }}>
            {(
              [
                ['search', 'how1'],
                ['qr-code', 'how2'],
                ['notifications', 'how3'],
              ] as const
            ).map(([icon, key], i) => (
              <View key={key} style={styles.how}>
                <View style={styles.howNum}>
                  <Text style={styles.howNumText}>{i + 1}</Text>
                </View>
                <Text style={[type.h3, { flex: 1, fontSize: 16 }]}>{t(key)}</Text>
                <Ionicons name={icon} size={26} color={colors.sign} />
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.body}>
          <Text style={type.display}>{t('addFirstTitle')}</Text>
          <Text style={type.body}>{t('addFirstSub')}</Text>
          <View style={{ marginVertical: 14 }}>
            <Plate number={normPlate(num)} size="lg" />
          </View>
          <Segmented
            value={vt}
            onChange={setVt}
            options={[
              { key: 'car', label: t('car'), icon: 'car-sport' },
              { key: 'bike', label: t('bike'), icon: 'bicycle' },
            ]}
          />
          <View style={{ gap: 16, marginTop: 16 }}>
            <Field
              label={t('vehicleNumber')}
              value={num}
              onChangeText={(v) => {
                setNum(v.toUpperCase());
                setErr('');
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={13}
              placeholder="MH31AB1234"
              error={err}
            />
            <Field label={t('nickname')} value={nick} onChangeText={setNick} placeholder={t('nicknameHint')} maxLength={16} />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  dotOn: { width: 24, backgroundColor: colors.sign },
  body: { paddingHorizontal: 20, paddingTop: 20, gap: 8 },
  lang: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: radius.card,
    paddingVertical: 18,
    paddingHorizontal: 18,
  },
  langOn: { borderColor: colors.sign, backgroundColor: colors.signSoft },
  langNative: { fontFamily: fonts.black, fontSize: 24, lineHeight: 34, color: colors.ink },
  how: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16 },
  howNum: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.sign, alignItems: 'center', justifyContent: 'center' },
  howNumText: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 16, lineHeight: 22 },
});
