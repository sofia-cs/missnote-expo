import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  SETTINGS: '@missnote_settings_v1',
  LOGS: '@missnote_logs_v1',
  ATTENDANCE: '@missnote_attendance_v1'
};

export const DEFAULT_SETTINGS = {
  fellow1Name: 'Fellow 1',
  fellow1Phone: '',
  fellow2Name: 'Fellow 2',
  fellow2Phone: '',
  deadlineTime: '18:00',
  timetable: {
    Monday: ['OS', 'DBMS'],
    Tuesday: ['Algorithms', 'Automata'],
    Wednesday: ['Mobile Dev', 'Web'],
    Thursday: ['OS', 'Algorithms'],
    Friday: ['DBMS', 'Automata'],
    Saturday: [],
    Sunday: [],
  },
};

export async function loadAttendance() {
  try {
    const raw = await AsyncStorage.getItem(KEYS.ATTENDANCE);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch (err) {
    throw new Error('Attendance load nahi ho saki.');
  }
}

export async function saveAttendance(attendanceMap) {
  try {
    await AsyncStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(attendanceMap));
  } catch (err) {
    throw new Error('Attendance save nahi ho saki.');
  }
}

export async function loadSettings() {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (err) {
    throw new Error('Settings could not be loaded .');
  }
}

export async function saveSettings(settings) {
  try {
    await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch (err) {
    throw new Error('Settings could not be saved .');
  }
}

export async function loadLogs() {
  try {
    const raw = await AsyncStorage.getItem(KEYS.LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    throw new Error('Notes log could not be loaded .');
  }
}

export async function saveLogs(logs) {
  try {
    await AsyncStorage.setItem(KEYS.LOGS, JSON.stringify(logs));
  } catch (err) {
    throw new Error('Notes log could not be saved .');
  }
}