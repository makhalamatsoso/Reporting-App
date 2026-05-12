import React, { useEffect, useRef } from 'react';
import {View, Text, TouchableOpacity, StyleSheet, StatusBar, ScrollView,Animated, Dimensions, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

const { width, height } = Dimensions.get('window');

//Role definitions 
const ROLES = [
  {
    key:      'student',
    screen:   'StudentDashboard',
    title:    'Student',
    subtitle: 'Attendance & monitoring',
    code:     '01',
    initials: 'ST',
    accent:   '#1D9E75',
    light:    '#E1F5EE',
    dark:     '#085041',
  },
  {
    key:      'lecturer',
    screen:   'LecturerDashboard',
    title:    'Lecturer',
    subtitle: 'Classes, reports & ratings',
    code:     '02',
    initials: 'LC',
    accent:   '#185FA5',
    light:    '#E6F1FB',
    dark:     '#042C53',
  },
  {
    key:      'prl',
    screen:   'PrincipalLecturerDashboard',
    title:    'Principal Lecturer',
    subtitle: 'Review reports & feedback',
    code:     '03',
    initials: 'PRL',
    accent:   '#7F77DD',
    light:    '#EEEDFE',
    dark:     '#26215C',
  },
  {
    key:      'pl',
    screen:   'ProgramLeaderDashboard',
    title:    'Program Leader',
    subtitle: 'Faculty oversight & modules',
    code:     '04',
    initials: 'PL',
    accent:   '#BA7517',
    light:    '#FAEEDA',
    dark:     '#412402',
  },
];

//Role Card 
function RoleCard({ role, onPress, index, isOwn, isLocked }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: 1,
      delay: 320 + index * 90,
      useNativeDriver: true,
      tension: 65,
      friction: 9,
    }).start();
  }, []);

  const opacity    = anim;
  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] });

  return (
    <Animated.View style={{ opacity, transform: [{ translateX }] }}>
      <TouchableOpacity
        style={[
          styles.roleCard,
          isOwn    && { borderColor: role.accent, borderWidth: 1.5, backgroundColor: role.light + 'CC' },
          isLocked && styles.roleCardLocked,
        ]}
        onPress={onPress}
        activeOpacity={isLocked ? 1 : 0.82}
      >
        {/* Code label */}
        <Text style={[styles.roleCode, { color: isLocked ? '#ccc' : role.accent + '80' }]}>
          {role.code}
        </Text>

        {/* Avatar */}
        <View style={[
          styles.roleAvatar,
          { backgroundColor: isLocked ? '#ddd' : role.accent },
        ]}>
          {isLocked
            ? <Text style={styles.lockIcon}>🔒</Text>
            : <Text style={styles.roleAvatarText}>{role.initials}</Text>
          }
        </View>

        {/* Text */}
        <View style={styles.roleTextBlock}>
          <Text style={[styles.roleTitle, isLocked && { color: '#bbb' }]}>
            {role.title}
          </Text>
          <Text style={[styles.roleSubtitle, isLocked && { color: '#ccc' }]}>
            {isLocked ? 'Not assigned to you' : role.subtitle}
          </Text>
        </View>

        {/* Arrow / lock badge */}
        <View style={[
          styles.roleArrow,
          { backgroundColor: isLocked ? '#f0f0f0' : role.light },
        ]}>
          <Text style={[styles.roleArrowText, { color: isLocked ? '#ccc' : role.accent }]}>
            {isLocked ? '—' : isOwn ? '→' : '→'}
          </Text>
        </View>

        {/* "YOUR ROLE" badge */}
        {isOwn && (
          <View style={[styles.yourRoleBadge, { backgroundColor: role.accent }]}>
            <Text style={styles.yourRoleText}>YOUR ROLE</Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

// Home Screen 
export default function HomeScreen({ navigation, userRole }) {
  const headerAnim  = useRef(new Animated.Value(0)).current;
  const badgeAnim   = useRef(new Animated.Value(0)).current;
  const dividerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(badgeAnim,  { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(headerAnim,  { toValue: 1, duration: 480, useNativeDriver: true }),
        Animated.timing(dividerAnim, { toValue: 1, duration: 380, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  const headerOpacity = headerAnim;
  const headerTransY  = headerAnim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });
  const badgeOpacity  = badgeAnim;
  const badgeScale    = badgeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] });
  const dividerScaleX = dividerAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      // onAuthStateChanged in App.js will redirect to Login automatically
    } catch {
      Alert.alert('Error', 'Failed to sign out. Please try again.');
    }
  };

  const handleRolePress = (role) => {
    const isOwn    = role.key === userRole;
    const isLocked = !userRole || !isOwn;

    if (isLocked) {
      const myRole = ROLES.find(r => r.key === userRole);
      Alert.alert(
        'Access restricted',
        userRole
          ? `You are registered as ${myRole?.title || 'Unknown'}. You can only access your assigned dashboard.`
          : 'Your account does not have a valid dashboard role yet.'
      );
      return;
    }

    navigation.navigate(role.screen);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#0A0A0F" />

      {/* Dark top panel */}
      <View style={styles.topPanel}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {[0, 1, 2, 3, 4].map(i => (
            <View key={`v${i}`} style={[styles.gridV, { left: (width / 4) * i }]} />
          ))}
          {[0, 1, 2, 3].map(i => (
            <View key={`h${i}`} style={[styles.gridH, { top: 36 + i * 48 }]} />
          ))}
          <View style={styles.cornerBlock} />
          <View style={[styles.accentDot, { top: 20, right: 24, backgroundColor: '#185FA5' }]} />
          <View style={[styles.accentDot, { top: 32, right: 38, backgroundColor: '#1D9E75', width: 5, height: 5 }]} />
        </View>

        {/* Brand row */}
        <Animated.View style={[styles.brandRow, { opacity: badgeOpacity, transform: [{ scale: badgeScale }] }]}>
          <View style={styles.luctBadge}>
            <Text style={styles.luctBadgeText}>LUCT</Text>
          </View>
          <View style={styles.brandRight}>
            <View style={styles.liveDot} />
            <Text style={styles.brandYear}>2026</Text>
          </View>
        </Animated.View>

        {/* Hero text */}
        <Animated.View style={{ opacity: headerOpacity, transform: [{ translateY: headerTransY }] }}>
          <Text style={styles.eyebrow}>ACADEMIC</Text>
          <Text style={styles.heroTitle}>{'Reporting\nSystem'}</Text>
          <View style={styles.dividerTrack}>
            <Animated.View style={[styles.dividerFill, { transform: [{ scaleX: dividerScaleX }] }]} />
          </View>
          <Text style={styles.heroSub}>
            Limkokwing University of Creative Technology{'  ·  '}Lesotho
          </Text>
        </Animated.View>

        {/* Stat strip */}
        <Animated.View style={[styles.statStrip, { opacity: headerOpacity }]}>
          {[
            { val: '6',   lab: 'Faculties'  },
            { val: '4',   lab: 'User roles' },
            { val: '24+', lab: 'Programmes' },
          ].map((s, i) => (
            <View key={i} style={[styles.statItem, i > 0 && styles.statItemBorder]}>
              <Text style={styles.statVal}>{s.val}</Text>
              <Text style={styles.statLab}>{s.lab}</Text>
            </View>
          ))}
        </Animated.View>
      </View>

      {/* Bottom sheet */}
      <View style={styles.sheet}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent}>

          <View style={styles.sectionEyebrowRow}>
            <View style={styles.eyebrowDash} />
            <Text style={styles.sectionEyebrow}>SELECT ROLE</Text>
          </View>
          <Text style={styles.sectionHeading}>Who are you?</Text>

          {/* Role notice strip */}
          {userRole && (
            <View style={styles.roleNotice}>
              <View style={styles.roleNoticeDot} />
              <Text style={styles.roleNoticeText}>
                You are signed in as{' '}
                <Text style={styles.roleNoticeAccent}>
                  {ROLES.find(r => r.key === userRole)?.title || userRole}
                </Text>
                . Only your role is accessible.
              </Text>
            </View>
          )}

          {/* Role cards */}
          <View style={styles.cardStack}>
            {ROLES.map((role, i) => {
              const isOwn    = role.key === userRole;
              const isLocked = !userRole || !isOwn;
              return (
                <RoleCard
                  key={role.key}
                  role={role}
                  index={i}
                  isOwn={isOwn}
                  isLocked={isLocked}
                  onPress={() => handleRolePress(role)}
                />
              );
            })}
          </View>

          {/* Divider */}
          <View style={styles.orRow}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>or</Text>
            <View style={styles.orLine} />
          </View>

          {/* Sign out */}
          <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut} activeOpacity={0.8}>
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>

          <Text style={styles.footer}>© 2026 LUCT · All rights reserved</Text>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// Styles 
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0A0A0F' },

  topPanel: {
    height: height * 0.43,
    backgroundColor: '#0A0A0F',
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 26,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },

  brandRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  luctBadge:   { borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', borderRadius: 5, paddingHorizontal: 11, paddingVertical: 5 },
  luctBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 2.5 },
  brandRight:  { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot:     { width: 6, height: 6, borderRadius: 3, backgroundColor: '#1D9E75' },
  brandYear:   { color: 'rgba(255,255,255,0.3)', fontSize: 11, letterSpacing: 1.5 },

  eyebrow:  { color: 'rgba(255,255,255,0.25)', fontSize: 10, fontWeight: '700', letterSpacing: 4, marginBottom: 7 },
  heroTitle: { color: '#fff', fontSize: 40, fontWeight: '800', lineHeight: 46, letterSpacing: -1.2 },
  dividerTrack: { marginVertical: 13 },
  dividerFill: { width: 56, height: 2.5, backgroundColor: '#185FA5', borderRadius: 2, alignSelf: 'flex-start' },
  heroSub: { color: 'rgba(255,255,255,0.3)', fontSize: 10.5, lineHeight: 16, letterSpacing: 0.2 },

  statStrip:      { flexDirection: 'row', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.04)' },
  statItem:       { flex: 1, alignItems: 'center', paddingVertical: 13 },
  statItemBorder: { borderLeftWidth: 0.5, borderLeftColor: 'rgba(255,255,255,0.08)' },
  statVal:        { color: '#fff', fontSize: 20, fontWeight: '800', lineHeight: 24, letterSpacing: -0.5 },
  statLab:        { color: 'rgba(255,255,255,0.35)', fontSize: 10, marginTop: 2, letterSpacing: 0.3 },

  sheet: {
    flex: 1, backgroundColor: '#F6F5F2',
    borderTopLeftRadius: 26, borderTopRightRadius: 26,
    marginTop: -18, overflow: 'hidden',
  },
  sheetContent: { paddingHorizontal: 20, paddingTop: 30, paddingBottom: 44 },

  sectionEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  eyebrowDash:   { width: 18, height: 2, backgroundColor: '#185FA5', borderRadius: 1 },
  sectionEyebrow: { fontSize: 10, fontWeight: '700', color: '#185FA5', letterSpacing: 2.5 },
  sectionHeading: { fontSize: 26, fontWeight: '800', color: '#0A0A0F', letterSpacing: -0.6, marginBottom: 16 },

  // Role notice
  roleNotice: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 12, padding: 12,
    borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.08)',
    marginBottom: 18, gap: 10,
  },
  roleNoticeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#1D9E75', marginTop: 3, flexShrink: 0 },
  roleNoticeText: { flex: 1, fontSize: 12, color: '#666', lineHeight: 18 },
  roleNoticeAccent: { fontWeight: '700', color: '#0A0A0F' },

  // Role cards
  cardStack: { gap: 10, marginBottom: 32 },

  roleCard: {
    backgroundColor: '#fff', borderRadius: 16,
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, paddingLeft: 14, paddingRight: 12,
    borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.07)',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
    overflow: 'hidden',
  },
  roleCardLocked: {
    backgroundColor: '#fafafa',
    borderColor: 'rgba(0,0,0,0.05)',
    shadowOpacity: 0,
    elevation: 0,
    opacity: 0.55,
  },

  roleCode: { position: 'absolute', top: 9, right: 56, fontSize: 9, fontWeight: '700', letterSpacing: 1 },

  roleAvatar: { width: 46, height: 46, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  roleAvatarText: { color: '#fff', fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },
  lockIcon: { fontSize: 16 },

  roleTextBlock: { flex: 1 },
  roleTitle:    { fontSize: 15, fontWeight: '700', color: '#0A0A0F', marginBottom: 3, letterSpacing: -0.2 },
  roleSubtitle: { fontSize: 12, color: '#999', lineHeight: 16 },

  roleArrow: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  roleArrowText: { fontSize: 17, fontWeight: '500' },

  // "YOUR ROLE" tag
  yourRoleBadge: {
    position: 'absolute', bottom: 0, left: 0,
    paddingHorizontal: 8, paddingVertical: 3,
    borderTopRightRadius: 8,
  },
  yourRoleText: { color: '#fff', fontSize: 8, fontWeight: '800', letterSpacing: 1 },

  // Or divider + sign out
  orRow:  { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  orLine: { flex: 1, height: 0.5, backgroundColor: 'rgba(0,0,0,0.1)' },
  orText: { fontSize: 12, color: '#bbb' },

  signOutBtn: {
    backgroundColor: '#fff', borderRadius: 14, paddingVertical: 15,
    alignItems: 'center', borderWidth: 1,
    borderColor: 'rgba(198,40,40,0.2)', marginBottom: 28,
  },
  signOutText: { fontSize: 14, fontWeight: '600', color: '#C62828', letterSpacing: 0.2 },

  footer: { fontSize: 11, color: '#ccc', textAlign: 'center' },
});
