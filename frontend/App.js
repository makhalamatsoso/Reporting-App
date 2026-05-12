import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, Text, StyleSheet, StatusBar, ActivityIndicator } from 'react-native';

import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

import { ReportsProvider } from './ReportsContext';
import { AssignmentsProvider } from './AssignmentsContext';
import { RatingsProvider } from './RatingsContext';
import { AuthProvider } from './context/AuthContext';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import HomeScreen from './screens/HomeScreen';
import StudentDashboard from './screens/StudentDashboard';
import LecturerDashboard from './screens/LecturerDashboard';
import PrincipalLecturerDashboard from './screens/PrincipalLecturerDashboard';
import ProgramLeaderDashboard from './screens/ProgramLeaderDashboard';

const Stack = createNativeStackNavigator();
const DASHBOARD_BY_ROLE = {
  student: { name: 'StudentDashboard', component: StudentDashboard },
  lecturer: { name: 'LecturerDashboard', component: LecturerDashboard },
  prl: { name: 'PrincipalLecturerDashboard', component: PrincipalLecturerDashboard },
  pl: { name: 'ProgramLeaderDashboard', component: ProgramLeaderDashboard },
};

//Loading / splash screen shown while Firebase resolves 
function LoadingScreen() {
  return (
    <View style={lStyles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#0A0A0F" />

      {/* Subtle grid decoration */}
      <View style={lStyles.gridWrap} pointerEvents="none">
        {[0, 1, 2, 3].map(i => (
          <View key={`v${i}`} style={[lStyles.gridV, { left: `${25 * i}%` }]} />
        ))}
        {[0, 1, 2].map(i => (
          <View key={`h${i}`} style={[lStyles.gridH, { top: `${30 * i}%` }]} />
        ))}
        <View style={lStyles.corner} />
      </View>

      {/* Brand badge */}
      <View style={lStyles.badge}>
        <Text style={lStyles.badgeText}>LUCT</Text>
      </View>

      {/* Title */}
      <Text style={lStyles.eyebrow}>ACADEMIC</Text>
      <Text style={lStyles.title}>Reporting{'\n'}System</Text>
      <View style={lStyles.line} />
      <Text style={lStyles.sub}>Limkokwing University of Creative Technology</Text>

      {/* Spinner */}
      <ActivityIndicator size="small" color="#185FA5" style={{ marginTop: 48 }} />
      <Text style={lStyles.loadingText}>Loading...</Text>
    </View>
  );
}

const lStyles = StyleSheet.create({
  safe: {
    flex: 1, backgroundColor: '#0A0A0F',
    alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },
  gridWrap: { ...StyleSheet.absoluteFillObject },
  gridV: { position: 'absolute', top: 0, bottom: 0, width: 0.5, backgroundColor: 'rgba(255,255,255,0.04)' },
  gridH: { position: 'absolute', left: 0, right: 0, height: 0.5, backgroundColor: 'rgba(255,255,255,0.04)' },
  corner: { position: 'absolute', top: 0, right: 0, width: 72, height: 72, backgroundColor: '#185FA5', opacity: 0.12 },
  badge: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', borderRadius: 5, paddingHorizontal: 11, paddingVertical: 5, marginBottom: 32 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 2.5 },
  eyebrow: { color: 'rgba(255,255,255,0.25)', fontSize: 10, fontWeight: '700', letterSpacing: 4, marginBottom: 6 },
  title: { color: '#fff', fontSize: 38, fontWeight: '800', lineHeight: 44, letterSpacing: -1.2, textAlign: 'center' },
  line: { width: 48, height: 2.5, backgroundColor: '#185FA5', borderRadius: 2, marginVertical: 14 },
  sub: { color: 'rgba(255,255,255,0.3)', fontSize: 11, textAlign: 'center', letterSpacing: 0.2 },
  loadingText: { color: 'rgba(255,255,255,0.25)', fontSize: 11, marginTop: 10, letterSpacing: 1 },
});

// App Navigator
function AppNavigator() {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          const snap = await getDoc(doc(db, 'users', currentUser.uid));
          const role = snap.exists() ? snap.data().role : null;
          setUser(currentUser);
          setUserRole(role);
        } catch {
          setUser(currentUser);
          setUserRole(null);
        }
      } else {
        setUser(null);
        setUserRole(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  if (loading) return <LoadingScreen />;

  const allowedDashboard = DASHBOARD_BY_ROLE[userRole] || null;

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!user ? (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Home">
            {(props) => <HomeScreen {...props} userRole={userRole} />}
          </Stack.Screen>
          {allowedDashboard ? (
            <Stack.Screen
              name={allowedDashboard.name}
              component={allowedDashboard.component}
            />
          ) : null}
        </>
      )}
    </Stack.Navigator>
  );
}

// Root App 
export default function App() {
  return (
    <AuthProvider>
      <AssignmentsProvider>
        <RatingsProvider>
          <ReportsProvider>
            <SafeAreaProvider>
              <NavigationContainer>
                <AppNavigator />
              </NavigationContainer>
            </SafeAreaProvider>
          </ReportsProvider>
        </RatingsProvider>
      </AssignmentsProvider>
    </AuthProvider>
  );
}
