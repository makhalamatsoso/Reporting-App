import React, { useState, useRef, useEffect } from 'react';
import {ScrollView,View,Text,TextInput,TouchableOpacity,StyleSheet,StatusBar,Animated,KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";

//Role options
const ROLES = [
  { key: 'student',   label: 'Student',            code: '01', accent: '#1D9E75', light: '#E1F5EE', dark: '#085041' },
  { key: 'lecturer',  label: 'Lecturer',            code: '02', accent: '#185FA5', light: '#E6F1FB', dark: '#042C53' },
  { key: 'prl',       label: 'Principal Lecturer',  code: '03', accent: '#7F77DD', light: '#EEEDFE', dark: '#26215C' },
  { key: 'pl',        label: 'Program Leader',      code: '04', accent: '#BA7517', light: '#FAEEDA', dark: '#412402' },
];

//Reusable input field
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

//Main Screen
export default function RegisterScreen({ navigation }) {
  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [role,     setRole]     = useState('student');
  const [loading,  setLoading]  = useState(false);

  const headerAnim = useRef(new Animated.Value(0)).current;
  const formAnim   = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(headerAnim, { toValue: 1, duration: 420, useNativeDriver: true }),
      Animated.timing(formAnim,   { toValue: 1, duration: 380, useNativeDriver: true }),
    ]).start();
  }, []);

  const headerOpacity = headerAnim;
  const headerTransY  = headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] });
  const formOpacity   = formAnim;
  const formTransY    = formAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });

  const selectedRole = ROLES.find(r => r.key === role);

 const handleRegister = async () => {
  if (!name.trim() || !email.trim() || !password.trim()) {
    Alert.alert('Missing fields', 'Please fill in your name, email and password.');
    return;
  }

  if (password.length < 6) {
    Alert.alert('Weak password', 'Password must be at least 6 characters.');
    return;
  }

  setLoading(true);

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // SAVE USER DATA 
    await setDoc(doc(db, "users", user.uid), {
      name: name.trim(),
      email: email.trim(),
      role: role,
    });

    Alert.alert(
      'Account created',
      `Welcome, ${name.trim()}! You are registered as ${selectedRole.label}.`,
      [{ text: 'Sign in', onPress: () => navigation.navigate('Login') }]
    );

  } catch (error) {
    Alert.alert('Registration failed', error.message);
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

          {/* Dark header */}
          <View style={styles.header}>
            {/* Grid lines */}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {[0, 1, 2, 3].map(i => (
                <View key={`v${i}`} style={[styles.gridV, { left: `${25 * i}%` }]} />
              ))}
              {[0, 1, 2].map(i => (
                <View key={`h${i}`} style={[styles.gridH, { top: 30 + i * 50 }]} />
              ))}
              <View style={styles.cornerBlock} />
            </View>

            {/* Brand row */}
            <Animated.View style={[styles.brandRow, { opacity: headerOpacity, transform: [{ translateY: headerTransY }] }]}>
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => navigation.navigate('Login')}
                activeOpacity={0.75}
              >
                <Text style={styles.backBtnText}>{'←'}</Text>
              </TouchableOpacity>
              <View style={styles.luctBadge}>
                <Text style={styles.luctBadgeText}>LUCT</Text>
              </View>
              <View style={{ flex: 1 }} />
              <View style={styles.stepPill}>
                <Text style={styles.stepPillText}>New account</Text>
              </View>
            </Animated.View>

            {/* Title */}
            <Animated.View style={{ opacity: headerOpacity, transform: [{ translateY: headerTransY }] }}>
              <Text style={styles.eyebrow}>REGISTRATION</Text>
              <Text style={styles.heroTitle}>{'Create\nAccount'}</Text>
              <View style={styles.heroLine} />
              <Text style={styles.heroSub}>Join the LUCT Reporting System</Text>
            </Animated.View>
          </View>

          {/*Form sheet */}
          <Animated.View style={[styles.sheet, { opacity: formOpacity, transform: [{ translateY: formTransY }] }]}>

            <View style={styles.sectionBlock}>
              <View style={styles.sectionLabelRow}>
                <View style={styles.sectionDash} />
                <Text style={styles.sectionLabel}>PERSONAL INFO</Text>
              </View>

              <Field
                label="Full name"
                placeholder="e.g. Makhala Matsoso"
                value={name}
                onChangeText={setName}
              />
              <Field
                label="Email address"
                placeholder="e.g. makhala@gmail.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
              />
              <Field
                label="Password"
                placeholder="Minimum 6 characters"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            <View style={styles.sectionBlock}>
              <View style={styles.sectionLabelRow}>
                <View style={styles.sectionDash} />
                <Text style={styles.sectionLabel}>SELECT YOUR ROLE</Text>
              </View>
              <Text style={styles.roleHint}>Choose the role that matches your position at LUCT.</Text>

              <View style={styles.roleGrid}>
                {ROLES.map((r) => {
                  const active = role === r.key;
                  return (
                    <TouchableOpacity
                      key={r.key}
                      style={[
                        styles.roleCard,
                        active && {
                          borderColor: r.accent,
                          borderWidth: 1.5,
                          backgroundColor: r.light,
                        },
                      ]}
                      onPress={() => setRole(r.key)}
                      activeOpacity={0.8}
                    >
                      {/* Code */}
                      <Text style={[styles.roleCardCode, { color: active ? r.accent : '#ccc' }]}>{r.code}</Text>

                      {/* Dot indicator */}
                      <View style={[
                        styles.roleDot,
                        { backgroundColor: active ? r.accent : '#e0e0e0' },
                      ]} />

                      {/* Label */}
                      <Text style={[
                        styles.roleCardLabel,
                        active && { color: r.dark, fontWeight: '700' },
                      ]}>
                        {r.label}
                      </Text>

                      {/* Active tick */}
                      {active && (
                        <View style={[styles.roleTick, { backgroundColor: r.accent }]}>
                          <Text style={styles.roleTickText}>✓</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Selected role summary */}
              <View style={[styles.roleSummary, { borderLeftColor: selectedRole.accent }]}>
                <Text style={[styles.roleSummaryLabel, { color: selectedRole.accent }]}>
                  Selected
                </Text>
                <Text style={styles.roleSummaryValue}>
                  {selectedRole.label}
                </Text>
              </View>
            </View>

            {/* Register button */}
            <TouchableOpacity
              style={[styles.registerBtn, loading && { opacity: 0.7 }]}
              onPress={handleRegister}
              activeOpacity={0.85}
              disabled={loading}
            >
              <Text style={styles.registerBtnText}>
                {loading ? 'Creating account...' : 'Create account'}
              </Text>
            </TouchableOpacity>

            {/* Back to login */}
            <TouchableOpacity
              style={styles.loginLink}
              onPress={() => navigation.navigate('Login')}
              activeOpacity={0.7}
            >
              <Text style={styles.loginLinkText}>
                Already have an account?{'  '}
                <Text style={styles.loginLinkAccent}>Sign in</Text>
              </Text>
            </TouchableOpacity>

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
 //Header
  header: {
    backgroundColor: '#0A0A0F',
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 32,
    overflow: 'hidden',
  },  
  // Brand row
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  backBtnText: { color: '#fff', fontSize: 16, lineHeight: 20 },
  luctBadge: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 5, paddingHorizontal: 10, paddingVertical: 5,
  },
  luctBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 2.5 },
  stepPill: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4,
  },
  stepPillText: { color: 'rgba(255,255,255,0.45)', fontSize: 11, letterSpacing: 0.5 },

  // Hero text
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
    color: 'rgba(255,255,255,0.32)',
    fontSize: 11, lineHeight: 16,
  },
  //Sheet
  sheet: {
    flex: 1,
    backgroundColor: '#F6F5F2',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 44,
  },
  // Section block
  sectionBlock: { marginBottom: 28 },
  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  sectionDash:  { width: 16, height: 2, backgroundColor: '#185FA5', borderRadius: 1 },
  sectionLabel: { fontSize: 10, fontWeight: '700', color: '#185FA5', letterSpacing: 2.5 },
  // Field
  fieldWrap:  { marginBottom: 14 },
  fieldLabel: { fontSize: 11, fontWeight: '600', color: '#555', letterSpacing: 0.4, marginBottom: 6 },
  fieldInput: {
    backgroundColor: '#fff',
    borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 14, color: '#0A0A0F',
  },
  fieldInputFocused: {
    borderColor: '#185FA5', borderWidth: 1.5,
  },
  // Role selection
  roleHint: { fontSize: 12, color: '#999', marginBottom: 14, lineHeight: 17 },
  roleGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16,
  },
  roleCard: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.09)',
    paddingHorizontal: 14, paddingVertical: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  roleCardCode: {
    fontSize: 9, fontWeight: '700', letterSpacing: 1, marginBottom: 10,
  },
  roleDot: {
    width: 8, height: 8, borderRadius: 4, marginBottom: 8,
  },
  roleCardLabel: {
    fontSize: 13, fontWeight: '500', color: '#555', lineHeight: 17,
  },
  roleTick: {
    position: 'absolute', top: 10, right: 10,
    width: 20, height: 20, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  roleTickText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  // Role summary
  roleSummary: {
    borderLeftWidth: 3, paddingLeft: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderRadius: 8,
    marginTop: 4,
  },
  roleSummaryLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 2 },
  roleSummaryValue: { fontSize: 14, fontWeight: '600', color: '#0A0A0F' },
  // Register button
  registerBtn: {
    backgroundColor: '#0A0A0F',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  registerBtnText: {
    color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.3,
  },
  // Login link
  loginLink: { alignItems: 'center', marginBottom: 28 },
  loginLinkText: { fontSize: 13, color: '#999' },
  loginLinkAccent: { color: '#185FA5', fontWeight: '700' },

  footer: { fontSize: 11, color: '#ccc', textAlign: 'center' },
});
