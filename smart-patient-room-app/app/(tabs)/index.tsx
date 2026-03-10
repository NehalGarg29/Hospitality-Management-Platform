import React from 'react';
import { StyleSheet, View, Text, ScrollView, TouchableOpacity, Dimensions, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={['#0f172a', '#1e1b4b', '#3b0764']} // Deep, premium dark theme gradient
      style={[styles.container, { paddingTop: insets.top }]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Section */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Good Morning,</Text>
            <Text style={styles.userName}>Administrator ✨</Text>
          </View>
          <TouchableOpacity style={styles.profileBtn}>
            <Ionicons name="person-circle" size={48} color="#e2e8f0" />
          </TouchableOpacity>
        </View>

        {/* Quick Stats Grid */}
        <View style={styles.statsGrid}>
          <StatCard 
            icon="bed-outline" 
            title="Occupied" 
            value="142/150" 
            color="#34d399" 
          />
          <StatCard 
            icon="water-outline" 
            title="Cleaning" 
            value="8" 
            color="#fbbf24" 
          />
          <StatCard 
            icon="alert-circle-outline" 
            title="Requests" 
            value="12" 
            color="#f87171" 
          />
          <StatCard 
            icon="people-outline" 
            title="Check-ins" 
            value="45" 
            color="#60a5fa" 
          />
        </View>

        {/* Action Cards */}
        <Text style={styles.sectionTitle}>Smart Room Controls</Text>
        <View style={styles.actionContainer}>
          <ActionCard 
            title="Temperature Overview" 
            subtitle="All rooms avg 72°F. 3 rooms require manual adjustment."
            icon="thermometer" 
            iconFamily="MaterialCommunityIcons"
            gradient={['#f43f5e', '#fb923c']}
          />
          <ActionCard 
            title="Lighting & Media" 
            subtitle="Manage ambiance globally or precisely per room."
            icon="lightbulb-on-outline" 
            iconFamily="MaterialCommunityIcons"
            gradient={['#ca8a04', '#eab308']}
          />
          <ActionCard 
            title="Patient Monitoring" 
            subtitle="Vitals and compliance engine status active."
            icon="heart-pulse" 
            iconFamily="MaterialCommunityIcons"
            gradient={['#8b5cf6', '#d946ef']}
          />
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const StatCard = ({ icon, title, value, color }) => (
  <BlurView intensity={20} tint="light" style={styles.statCardContainer}>
    <View style={styles.statCard}>
      <View style={[styles.iconWrapper, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </View>
  </BlurView>
);

const ActionCard = ({ title, subtitle, icon, iconFamily, gradient }) => (
  <BlurView intensity={20} tint="light" style={styles.actionCardContainer}>
    <TouchableOpacity style={styles.actionCard} activeOpacity={0.8}>
      <LinearGradient colors={gradient} style={styles.actionIconWrapper} start={{x:0, y:0}} end={{x:1, y:1}}>
        {iconFamily === 'MaterialCommunityIcons' ? (
          <MaterialCommunityIcons name={icon} size={28} color="#fff" />
        ) : (
          <Ionicons name={icon} size={28} color="#fff" />
        )}
      </LinearGradient>
      <View style={styles.actionTextWrapper}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color="#ffffff80" />
    </TouchableOpacity>
  </BlurView>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 10,
  },
  greeting: {
    fontSize: 16,
    color: '#cbd5e1',
    fontWeight: '500',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  userName: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  profileBtn: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  statCardContainer: {
    width: (width - 48 - 16) / 2, // 2 columns, 24 padding each side, 16 margin between
    borderRadius: 24,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  statCard: {
    padding: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)', 
  },
  iconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  statValue: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 4,
  },
  statTitle: {
    fontSize: 14,
    color: '#94a3b8',
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 20,
    letterSpacing: 0.5,
  },
  actionContainer: {
    gap: 16,
  },
  actionCardContainer: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
  },
  actionIconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  actionTextWrapper: {
    flex: 1,
    paddingRight: 10,
  },
  actionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 6,
  },
  actionSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    lineHeight: 20,
  },
});
