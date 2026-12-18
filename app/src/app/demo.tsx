import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useToast } from '@/components/Toast';
import { Header, Screen } from '@/components/ui';
import { ensureNotificationPermission } from '@/lib/notifications';
import { useStore } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';

function Action({ icon, title, body, onPress, danger }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; body: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.action, pressed && { backgroundColor: colors.signSoft }]}>
      <View style={[styles.icon, danger && { backgroundColor: colors.busySoft }]}>
        <Ionicons name={icon} size={22} color={danger ? colors.busy : colors.sign} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.h3}>{title}</Text>
        <Text style={type.small}>{body}</Text>
      </View>
    </Pressable>
  );
}

export default function Demo() {
  const toast = useToast();
  const { actions, offset } = useStore();

  return (
    <Screen header={<Header title="Demo tools" subtitle="For the live presentation" />}>
      <View style={styles.note}>
        <Ionicons name="information-circle" size={20} color={colors.sign} />
        <Text style={[type.body, { flex: 1 }]}>
          The data comes from the GaliPark server. These buttons act like other drivers, so one phone can show the whole story.
        </Text>
      </View>

      <Text style={styles.group}>Set up</Text>
      <View style={styles.list}>
        <Action icon="qr-code" title="Show the demo QR codes" body="Open them on another screen and scan with this app" onPress={() => router.push('/demo-qr')} />
        <Action icon="car-sport" title="Load sample vehicles" body="Adds three vehicles and some past trips" onPress={async () => { await actions.loadSamples(); toast('Sample vehicles loaded'); }} />
        <Action
          icon="notifications"
          title="Allow reminders"
          body="Needed for time-up notifications"
          onPress={async () => toast((await ensureNotificationPermission()) ? 'Reminders are on' : 'Reminders are blocked in settings', 'warn')}
        />
      </View>

      <Text style={styles.group}>Act like other drivers</Text>
      <View style={styles.list}>
        <Action
          icon="person-add"
          title="Another driver parks"
          body="A random free slot becomes occupied"
          onPress={async () => {
            const id = await actions.simulateOther();
            toast(id ? `Someone just parked at ${id}` : 'No free slot left', id ? 'ok' : 'warn');
          }}
        />
        <Action
          icon="exit"
          title="Another driver leaves"
          body="A busy slot becomes free again"
          onPress={async () => {
            const id = await actions.freeOne();
            toast(id ? `${id} is free again` : 'Nobody to remove', id ? 'ok' : 'warn');
          }}
        />
        <Action icon="speedometer" title="Rush hour" body="Most free slots fill up at once" onPress={async () => toast(`${await actions.rushHour()} slots filled`)} />
      </View>

      <Text style={styles.group}>Time</Text>
      <View style={styles.list}>
        <Action icon="play-forward" title="Skip ahead 5 minutes" body="See the time-almost-up prompt sooner" onPress={async () => { await actions.skipTime(5); toast('Skipped 5 minutes'); }} />
        <Action icon="play-skip-forward" title="Skip ahead 15 minutes" body="Pushes parked cars into time over" onPress={async () => { await actions.skipTime(15); toast('Skipped 15 minutes'); }} />
        {offset > 0 ? <Text style={[type.small, { paddingHorizontal: 4 }]}>{`Clock is ${Math.round(offset / 60000)} minutes ahead. Reset clears it.`}</Text> : null}
      </View>

      <Text style={styles.group}>Start over</Text>
      <View style={styles.list}>
        <Action
          icon="refresh"
          danger
          title="Reset the demo"
          body="Clears vehicles, trips and reports"
          onPress={() =>
            Alert.alert('Reset the demo?', 'This clears your saved vehicles, trips and reports.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Reset', style: 'destructive', onPress: async () => { await actions.resetDemo(); toast('Demo reset'); } },
            ])
          }
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', gap: 10, marginHorizontal: 16, backgroundColor: colors.signSoft, borderRadius: radius.row, padding: 14 },
  group: { ...type.h2, paddingHorizontal: 16, marginTop: 22, marginBottom: 10, fontFamily: fonts.bold },
  list: { paddingHorizontal: 16, gap: 10 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFFFFF', borderRadius: radius.row, borderWidth: 1, borderColor: colors.line, padding: 14 },
  icon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.signSoft, alignItems: 'center', justifyContent: 'center' },
});
