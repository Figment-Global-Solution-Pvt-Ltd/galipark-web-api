import React, { useEffect } from 'react';
import { Pressable, Text } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Archivo_400Regular,
  Archivo_500Medium,
  Archivo_600SemiBold,
  Archivo_700Bold,
  Archivo_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/archivo';
import { AlertSheet, SessionWatcher } from '@/components/AlertSheet';
import { ToastProvider, useToast } from '@/components/Toast';
import { StoreProvider, useStore } from '@/store/AppStore';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const { hydrated, connection, actions } = useStore();
  const toast = useToast();
  // server errors raised inside store actions are shown as a toast
  useEffect(() => {
    actions.setErrorHandler((m) => toast(m, 'warn'));
    return () => actions.setErrorHandler(null);
  }, [actions, toast]);
  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);
  if (!hydrated) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="book/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="vehicle-add" options={{ presentation: 'modal' }} />
        <Stack.Screen name="report/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="summary/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
      </Stack>
      {connection === 'offline' ? (
        <Pressable onPress={() => actions.refresh()} style={{ position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.busy, paddingTop: 44, paddingBottom: 8, alignItems: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Cannot reach the GaliPark server. Tap to retry.</Text>
        </Pressable>
      ) : null}
      <SessionWatcher />
      <AlertSheet />
    </>
  );
}

export default function Root() {
  const [loaded] = useFonts({
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_800ExtraBold,
  });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <ToastProvider>
          <Gate />
        </ToastProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
