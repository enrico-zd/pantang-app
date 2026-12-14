import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('pengingat', {
      name: 'Pengingat check-in',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Menjadwalkan ulang semua pengingat lokal: satu per hari selama 7 hari ke depan
 * pada jam pengingat, ditambah susulan pukul 08.00 besok jika hari ini belum check-in.
 * Dipanggil setiap kali layar kebun dibuka dan setelah check-in.
 */
export async function scheduleReminders(reminderTime: string, checkedInToday: boolean): Promise<void> {
  if (Platform.OS === 'web') return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;

  await Notifications.cancelAllScheduledNotificationsAsync();
  const [h, m] = reminderTime.split(':').map(Number);
  const now = new Date();

  for (let i = 0; i < 7; i += 1) {
    const at = new Date(now);
    at.setDate(now.getDate() + i);
    at.setHours(h, m, 0, 0);
    if (i === 0 && (checkedInToday || at <= now)) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Pantangan', body: 'Tandonmu menunggu diisi. Bagaimana pantanganmu hari ini?' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'pengingat' },
    });
  }

  if (!checkedInToday) {
    const followUp = new Date(now);
    followUp.setDate(now.getDate() + 1);
    followUp.setHours(8, 0, 0, 0);
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Pantangan', body: 'Kebunmu menunggu kabarmu. Masih bisa lapor sampai jam 12 siang.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: followUp, channelId: 'pengingat' },
    });
  }
}

export async function cancelAllReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
