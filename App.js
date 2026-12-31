import * as Notifications from 'expo-notifications';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  DEFAULT_SETTINGS,
  loadAttendance,
  loadLogs,
  loadSettings,
  saveAttendance,
  saveLogs,
  saveSettings,
} from './src/storage';

const Tab = createBottomTabNavigator();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function getTodayInfo() {
  const now = new Date();
  const dayName = DAYS[(now.getDay() + 6) % 7];
  const dateStr = now.toISOString().slice(0, 10);
  return { dayName, dateStr };
}

function cleanPhone(phone) {
  return (phone || '').replace(/[^\d]/g, '');
}

function TodayScreen({
  settings,
  logs,
  setLogs,
  attendance,
  setAttendance,
  error,
  onReload,
  onScheduleAlert,
}) {
  const { dayName, dateStr } = useMemo(() => getTodayInfo(), []);
  const subjects = settings.timetable?.[dayName] || [];
  const status = attendance[dateStr] || 'Absent';

  async function markAttendance(nextStatus) {
    const updated = { ...attendance, [dateStr]: nextStatus };
    setAttendance(updated);
    try {
      await saveAttendance(updated);
    } catch (e) {
      Alert.alert('Error', e.message || 'Attendance save nahi ho saki.');
    }
  }

  async function sendRequest(subject, useFallback = false) {
    const fellowName = useFallback ? settings.fellow2Name : settings.fellow1Name;
    const rawPhone = useFallback ? settings.fellow2Phone : settings.fellow1Phone;
    const phone = cleanPhone(rawPhone);

    const message = `Hi ${fellowName}, aaj (${dayName}, ${dateStr}) meri chutti hai. Kya ${subject} ke notes share kar sakte hain?`;

    const newItem = {
      id: `${Date.now()}-${subject}`,
      subject,
      date: dateStr,
      day: dayName,
      fellowName,
      fellowSlot: useFallback ? 2 : 1,
      status: useFallback ? 'Re-assigned' : 'Pending',
      deadline: settings.deadlineTime,
    };

    try {
      const updated = [newItem, ...logs];
      setLogs(updated);
      await saveLogs(updated);
    } catch (e) {
      Alert.alert('Error', e.message || 'Log could not be saved.');
    }

    if (!phone) {
      Alert.alert('Number missing', `${fellowName} 's WhatsApp number add in Settings.`);
      return;
    }

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    Linking.openURL(url).catch(() =>
      Alert.alert('WhatsApp Error', 'WhatsApp could not be opened.')
    );

    onScheduleAlert?.(subject, 1);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Today — {dayName}</Text>
      <Text style={styles.subtitle}>
        Date: {dateStr} | Deadline: {settings.deadlineTime}
      </Text>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.smallBtn} onPress={onReload}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.row}>
        {['Present', 'Absent'].map((item) => (
          <TouchableOpacity
            key={item}
            style={[styles.chip, status === item && styles.chipActive]}
            onPress={() => markAttendance(item)}
          >
            <Text style={status === item ? styles.btnText : styles.chipText}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Aaj ke Subjects</Text>
      {subjects.length === 0 ? (
        <Text style={styles.emptyText}>
          Aaj ke liye koi lecture saved nahi hai. Settings mein add karo.
        </Text>
      ) : (
        subjects.map((subj) => (
          <View key={subj} style={styles.card}>
            <Text style={styles.cardTitle}>{subj}</Text>
            {status === 'Present' ? (
              <Text style={styles.meta}>Aaj Present ho — notes request ki zaroorat nahi.</Text>
            ) : (
              <View style={styles.row}>
                <TouchableOpacity style={styles.btn} onPress={() => sendRequest(subj, false)}>
                  <Text style={styles.btnText}>Ask {settings.fellow1Name || 'Fellow 1'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btnAlt} onPress={() => sendRequest(subj, true)}>
                  <Text style={styles.btnText}>Fallback {settings.fellow2Name || 'Fellow 2'}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

function NotesLogScreen({ logs, setLogs, error, onReload }) {
  const [filterSubject, setFilterSubject] = useState('');

  const filtered = useMemo(() => {
    const q = filterSubject.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((item) => item.subject.toLowerCase().includes(q));
  }, [logs, filterSubject]);

  async function toggleReceived(id) {
    const updated = logs.map((item) =>
      item.id === id
        ? { ...item, status: item.status === 'Received' ? 'Pending' : 'Received' }
        : item
    );
    setLogs(updated);
    try {
      await saveLogs(updated);
    } catch (e) {
      Alert.alert('Error', e.message || 'Log update nahi ho saka.');
    }
  }

  async function deleteItem(id) {
    const updated = logs.filter((item) => item.id !== id);
    setLogs(updated);
    try {
      await saveLogs(updated);
    } catch (e) {
      Alert.alert('Error', e.message || 'Log delete nahi ho saka.');
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Notes Log</Text>
      <TextInput
        style={styles.input}
        placeholder="Subject se filter karo (e.g. OS)"
        value={filterSubject}
        onChangeText={setFilterSubject}
      />

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.smallBtn} onPress={onReload}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            Koi notes record nahi hai. Today tab se request bhejo.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {item.subject} — {item.status}
            </Text>
            <Text style={styles.meta}>
              {item.day}, {item.date} | {item.fellowName} | Due {item.deadline}
            </Text>
            <View style={styles.row}>
              <TouchableOpacity style={styles.smallBtn} onPress={() => toggleReceived(item.id)}>
                <Text style={styles.btnText}>
                  {item.status === 'Received' ? 'Mark Pending' : 'Mark Received'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteBtn} onPress={() => deleteItem(item.id)}>
                <Text style={styles.btnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

function SettingsScreen({ settings, setSettings }) {
  const [f1Name, setF1Name] = useState(settings.fellow1Name);
  const [f1Phone, setF1Phone] = useState(settings.fellow1Phone);
  const [f2Name, setF2Name] = useState(settings.fellow2Name);
  const [f2Phone, setF2Phone] = useState(settings.fellow2Phone);
  const [deadline, setDeadline] = useState(settings.deadlineTime);
  const [timetableText, setTimetableText] = useState(() => {
    const obj = {};
    DAYS.forEach((d) => {
      obj[d] = (settings.timetable?.[d] || []).join(', ');
    });
    return obj;
  });

  async function handleSave() {
    const parsedTimetable = {};
    DAYS.forEach((d) => {
      parsedTimetable[d] = (timetableText[d] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    });

    const nextSettings = {
      fellow1Name: f1Name.trim() || 'Fellow 1',
      fellow1Phone: f1Phone.trim(),
      fellow2Name: f2Name.trim() || 'Fellow 2',
      fellow2Phone: f2Phone.trim(),
      deadlineTime: deadline.trim() || '18:00',
      timetable: parsedTimetable,
    };

    try {
      await saveSettings(nextSettings);
      setSettings(nextSettings);
      Alert.alert('Saved', 'Timetable aur fellows save ho gaye.');
    } catch (e) {
      Alert.alert('Error', e.message || 'Settings save nahi ho sakein.');
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Settings & Timetable</Text>

      <Text style={styles.label}>Fellow 1 Name & WhatsApp (country code ke saath, e.g. 92300...)</Text>
      <TextInput style={styles.input} value={f1Name} onChangeText={setF1Name} placeholder="Fellow 1" />
      <TextInput
        style={styles.input}
        value={f1Phone}
        onChangeText={setF1Phone}
        placeholder="923001234567"
        keyboardType="phone-pad"
      />

      <Text style={styles.label}>Fellow 2 (Fallback) Name & WhatsApp</Text>
      <TextInput style={styles.input} value={f2Name} onChangeText={setF2Name} placeholder="Fellow 2" />
      <TextInput
        style={styles.input}
        value={f2Phone}
        onChangeText={setF2Phone}
        placeholder="923007654321"
        keyboardType="phone-pad"
      />

      <Text style={styles.label}>Deadline Time</Text>
      <TextInput style={styles.input} value={deadline} onChangeText={setDeadline} placeholder="18:00" />

      <Text style={styles.sectionTitle}>Weekly Timetable (comma-separated subjects)</Text>
      {DAYS.map((day) => (
        <View key={day} style={{ marginBottom: 10 }}>
          <Text style={styles.label}>{day}</Text>
          <TextInput
            style={styles.input}
            value={timetableText[day] || ''}
            onChangeText={(val) => setTimetableText((prev) => ({ ...prev, [day]: val }))}
            placeholder="OS, DBMS, Algorithms..."
          />
        </View>
      ))}

      <TouchableOpacity style={styles.btn} onPress={handleSave}>
        <Text style={styles.btnText}>Save Settings</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

export default function App() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');
  const [attendance, setAttendance] = useState({});

  async function initData() {
    setError('');
    try {
      const [s, l, a] = await Promise.all([loadSettings(), loadLogs(), loadAttendance()]);
      setSettings(s);
      setLogs(l);
      setAttendance(a || {});
    } catch (e) {
      setError(e.message || 'Data load nahi ho saka.');
    }
  }

  useEffect(() => {
    initData();
  }, []);

  useEffect(() => {
    Notifications.requestPermissionsAsync();
  }, []);

  async function scheduleDeadlineAlert(subject, minutesFromNow = 1) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'MissNote Reminder',
        body: `${subject} ke notes ka deadline check kar lo.`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: minutesFromNow * 60,
      },
    });
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }}>
        <NavigationContainer>
          <Tab.Navigator>
            <Tab.Screen name="Today">
              {(props) => (
                <TodayScreen
                  {...props}
                  settings={settings}
                  setLogs={setLogs}
                  logs={logs}
                  setAttendance={setAttendance}
                  attendance={attendance}
                  onReload={initData}
                  error={error}
                  onScheduleAlert={scheduleDeadlineAlert}
                />
              )}
            </Tab.Screen>
            <Tab.Screen name="Notes Log">
              {() => (
                <NotesLogScreen
                  logs={logs}
                  setLogs={setLogs}
                  error={error}
                  onReload={initData}
                />
              )}
            </Tab.Screen>
            <Tab.Screen name="Settings">
              {() => <SettingsScreen settings={settings} setSettings={setSettings} />}
            </Tab.Screen>
          </Tab.Navigator>
        </NavigationContainer>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 16, backgroundColor: '#f8fafc' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#475569', marginBottom: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 12, marginBottom: 8, color: '#0f172a' },
  label: { fontSize: 12, color: '#334155', marginBottom: 4 },
  row: { flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: '#94a3b8' },
  chipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { color: '#0f172a', fontWeight: '600' },
  card: { backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 4 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, marginBottom: 8 },
  btn: { backgroundColor: '#0f172a', padding: 12, borderRadius: 8, alignItems: 'center', flex: 1 },
  btnAlt: { backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center', flex: 1 },
  smallBtn: { backgroundColor: '#0f172a', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 },
  deleteBtn: { backgroundColor: '#b91c1c', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  emptyText: { color: '#64748b', textAlign: 'center', marginTop: 24 },
  errorBox: { backgroundColor: '#fee2e2', padding: 10, borderRadius: 8, marginBottom: 10 },
  errorText: { color: '#991b1b', marginBottom: 6 },
});