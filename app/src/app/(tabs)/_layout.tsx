import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore, useT } from '@/store/AppStore';
import { colors, fonts, shadow } from '@/theme';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const { onboarded } = useStore();
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.sign,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.semi, fontSize: 11, lineHeight: 15 },
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: colors.line,
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 4,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabHome'),
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'compass' : 'compass-outline'} size={25} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: t('tabMap'),
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'map' : 'map-outline'} size={24} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: t('tabScan'),
          tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 15, color: colors.ink },
          tabBarIcon: () => (
            <View style={styles.scan}>
              <Ionicons name="qr-code" size={27} color={colors.ink} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="parking"
        options={{
          title: t('tabParking'),
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'car' : 'car-outline'} size={25} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabProfile'),
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'person' : 'person-outline'} size={24} color={color as string} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  scan: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    ...shadow,
  },
});
