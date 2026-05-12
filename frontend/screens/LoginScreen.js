import React, { useState, useRef, useEffect } from 'react';
import {View, Text, TextInput, TouchableOpacity, StyleSheet, StatusBar, Animated, KeyboardAvoidingView,
Platform, ScrollView, Alert, Image, Dimensions,} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import * as Notifications from 'expo-notifications';

const { width, height } = Dimensions.get('window');

//Reusable Field
function Field({ label, placeholder, value, onChangeText, secureTextEntry, keyboardType }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.fieldInput, focused && styles.fieldInputFocused]}
        placeholder={placeholder}
        placeholderTextColor="#bbb"
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType || 'default'}
        autoCapitalize="none"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
    </View>
  );
}

// YOUR BACKEND IP 
const BACKEND_URL = 'http://10.139.201.192:5000';


//Register device for push notifications & save token to backend
async function registerForNotifications(userId) {
  try {
    // Ask the user for permission to send notifications
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      console.log('Notification permission not granted.');
      return;
    }

    // Get this device's unique push token
    const tokenData = await Notifications.getExpoPushTokenAsync();
    const fcmToken  = tokenData.data;

    // Save the token to the backend so the server can send this user notifications
    await fetch(`${BACKEND_URL}/users/${userId}/fcm-token`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ token: fcmToken }),
    });

    console.log('FCM token registered successfully.');
  } catch (err) {
    // Notification registration failing should never block the user from logging in
    console.warn('Notification registration failed:', err.message);
  }
}

//Main Screen
export default function LoginScreen({ navigation }) {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);

  const topAnim  = useRef(new Animated.Value(0)).current;
  const formAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(topAnim,  { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.timing(formAnim, { toValue: 1, duration: 380, useNativeDriver: true }),
    ]).start();
  }, []);

  const topOpacity  = topAnim;
  const topTransY   = topAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] });
  const formOpacity = formAnim;
  const formTransY  = formAnim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);

      // Register this device for push notifications after a successful login
      await registerForNotifications(userCredential.user.uid);

    } catch (error) {
      Alert.alert('Sign in failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#0A0A0F" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >

          {/* Dark top panel */}
          <View style={styles.topPanel}>

            {/* Brand row */}
            <Animated.View style={[styles.brandRow, { opacity: topOpacity, transform: [{ translateY: topTransY }] }]}>
              <View style={styles.luctBadge}>
                <Text style={styles.luctBadgeText}>LUCT</Text>
              </View>
              <View style={styles.brandCenter}>
                <View style={styles.liveDot} />
                <Text style={styles.brandTagline}>Reporting System</Text>
              </View>
              <View style={styles.yearPill}>
                <Text style={styles.yearText}>2026</Text>
              </View>
            </Animated.View>

            {/* Logo + hero text */}
            <Animated.View style={[styles.heroBlock, { opacity: topOpacity, transform: [{ translateY: topTransY }] }]}>

              {/* Logo circle */}
              <View style={styles.logoWrap}>
                <Image
                  source={require('../assets/logo.jpg')}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </View>

              <Text style={styles.eyebrow}>WELCOME BACK</Text>
              <Text style={styles.heroTitle}>Sign in to{'\n'}your account</Text>
              <View style={styles.heroLine} />
              <Text style={styles.heroSub}>
                Limkokwing University of Creative Technology{'  ·  '}Lesotho
              </Text>
            </Animated.View>
          </View>

          {/* Form sheet */}
          <Animated.View style={[styles.sheet, { opacity: formOpacity, transform: [{ translateY: formTransY }] }]}>

            {/* Section label */}
            <View style={styles.sectionLabelRow}>
              <View style={styles.sectionDash} />
              <Text style={styles.sectionLabel}>CREDENTIALS</Text>
            </View>

            {/* Fields */}
            <Field
              label="Email address"
              placeholder="e.g. makhala@gmail.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
            />
            <Field
              label="Password"
              placeholder="Your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            {/* Forgot password */}
            <TouchableOpacity style={styles.forgotRow} activeOpacity={0.7}>
              <Text style={styles.forgotText}>Forgot password?</Text>
            </TouchableOpacity>

            {/* Login button */}
            <TouchableOpacity
              style={[styles.loginBtn, loading && { opacity: 0.7 }]}
              onPress={handleLogin}
              activeOpacity={0.85}
              disabled={loading}
            >
              <Text style={styles.loginBtnText}>
                {loading ? 'Signing in...' : 'Sign in'}
              </Text>
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>or</Text>
              <View style={styles.orLine} />
            </View>

            {/* Register CTA */}
            <TouchableOpacity
              style={styles.registerBtn}
              onPress={() => navigation.navigate('Register')}
              activeOpacity={0.82}
            >
              <Text style={styles.registerBtnText}>Create a new account</Text>
            </TouchableOpacity>

            {/* Info strip */}
            <View style={styles.infoStrip}>
              {[
                { val: '6',   lab: 'Faculties'  },
                { val: '4',   lab: 'User roles' },
                { val: '24+', lab: 'Programmes' },
              ].map((s, i) => (
                <View key={i} style={[styles.infoItem, i > 0 && styles.infoItemBorder]}>
                  <Text style={styles.infoVal}>{s.val}</Text>
                  <Text style={styles.infoLab}>{s.lab}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.footer}>© 2026 LUCT · All rights reserved</Text>
          </Animated.View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

//Styles
const styles = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: '#0A0A0F' },
  scrollContent: { flexGrow: 1 },
  // Top panel
  topPanel: {
    backgroundColor: '#0A0A0F',
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 36,
    overflow: 'hidden',
  },
  // Brand row
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  luctBadge: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 5, paddingHorizontal: 11, paddingVertical: 5,
  },
  luctBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 2.5 },
  brandCenter:   { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot:       { width: 6, height: 6, borderRadius: 3, backgroundColor: '#1D9E75' },
  brandTagline:  { color: 'rgba(255,255,255,0.35)', fontSize: 11, letterSpacing: 0.5 },
  yearPill: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4,
  },
  yearText: { color: 'rgba(255,255,255,0.35)', fontSize: 11, letterSpacing: 1 },

  // Hero block
  heroBlock: { alignItems: 'flex-start' },

  // Logo
  logoWrap: {
    width: 80, height: 80, borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 20,
    overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  logo: { width: 72, height: 72 },

  // Text
  eyebrow: {
    color: 'rgba(255,255,255,0.25)',
    fontSize: 10, fontWeight: '700', letterSpacing: 4, marginBottom: 6,
  },
  heroTitle: {
    color: '#fff', fontSize: 38, fontWeight: '800',
    lineHeight: 44, letterSpacing: -1.2,
  },
  heroLine: {
    width: 48, height: 2.5,
    backgroundColor: '#185FA5',
    borderRadius: 2, marginVertical: 12,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10.5, lineHeight: 16, letterSpacing: 0.2,
  },

  // Sheet
  sheet: {
    flex: 1,
    backgroundColor: '#F6F5F2',
    borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 44,
  },

  // Section label
  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 20 },
  sectionDash:     { width: 16, height: 2, backgroundColor: '#185FA5', borderRadius: 1 },
  sectionLabel:    { fontSize: 10, fontWeight: '700', color: '#185FA5', letterSpacing: 2.5 },

  // Fields
  fieldWrap:  { marginBottom: 14 },
  fieldLabel: { fontSize: 11, fontWeight: '600', color: '#555', letterSpacing: 0.4, marginBottom: 6 },
  fieldInput: {
    backgroundColor: '#fff',
    borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 14, color: '#0A0A0F',
  },
  fieldInputFocused: { borderColor: '#185FA5', borderWidth: 1.5 },

  // Forgot
  forgotRow: { alignItems: 'flex-end', marginBottom: 24, marginTop: 2 },
  forgotText: { fontSize: 12, color: '#185FA5', fontWeight: '600' },

  // Login button
  loginBtn: {
    backgroundColor: '#0A0A0F',
    borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginBottom: 20,
  },
  loginBtnText: {
    color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.3,
  },

  // Or divider
  orRow:  { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  orLine: { flex: 1, height: 0.5, backgroundColor: 'rgba(0,0,0,0.1)' },
  orText: { fontSize: 12, color: '#bbb' },

  // Register button
  registerBtn: {
    backgroundColor: '#fff',
    borderRadius: 14, paddingVertical: 15,
    alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.09)',
    marginBottom: 32,
  },
  registerBtnText: { fontSize: 14, fontWeight: '600', color: '#0A0A0F', letterSpacing: 0.2 },

  // Info strip
  infoStrip: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.07)',
    overflow: 'hidden',
    marginBottom: 28,
  },
  infoItem:       { flex: 1, alignItems: 'center', paddingVertical: 14 },
  infoItemBorder: { borderLeftWidth: 0.5, borderLeftColor: 'rgba(0,0,0,0.07)' },
  infoVal:        { fontSize: 20, fontWeight: '800', color: '#0A0A0F', lineHeight: 24, letterSpacing: -0.5 },
  infoLab:        { fontSize: 10, color: '#aaa', marginTop: 2, letterSpacing: 0.3 },

  footer: { fontSize: 11, color: '#ccc', textAlign: 'center' },
});