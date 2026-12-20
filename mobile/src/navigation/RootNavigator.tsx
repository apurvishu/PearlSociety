import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DefaultTheme, DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  Bell,
  BookOpenCheck,
  Building2,
  FileCheck2,
  Home,
  Landmark,
  Menu,
  Receipt,
  ShieldCheck,
  UploadCloud,
  User,
  Users,
} from 'lucide-react-native';
import { useAuth } from '../auth/AuthContext';
import { PearlSplash3D } from '../components/brand/PearlSplash3D';
import { Card, ScreenContainer } from '../components/ui';
import { AdminOverviewScreen } from '../screens/admin/AdminOverviewScreen';
import { AuditLedgerScreen } from '../screens/admin/AuditLedgerScreen';
import { BankFeedScreen } from '../screens/admin/BankFeedScreen';
import { FlatsBillingScreen } from '../screens/admin/FlatsBillingScreen';
import { ReviewQueueScreen } from '../screens/admin/ReviewQueueScreen';
import { SocietyManageScreen } from '../screens/admin/SocietyManageScreen';
import { ForcePasswordChangeScreen } from '../screens/auth/ForcePasswordChangeScreen';
import { OnboardingScreen } from '../screens/auth/OnboardingScreen';
import { OtpVerifyScreen } from '../screens/auth/OtpVerifyScreen';
import { SignInScreen } from '../screens/auth/SignInScreen';
import { ResidentLedgerScreen } from '../screens/resident/ResidentLedgerScreen';
import { ResidentOverviewScreen } from '../screens/resident/ResidentOverviewScreen';
import { SubmissionsScreen } from '../screens/resident/SubmissionsScreen';
import { UploadProofScreen } from '../screens/resident/UploadProofScreen';
import { AccountScreen } from '../screens/shared/AccountScreen';
import { NotificationsScreen } from '../screens/shared/NotificationsScreen';
import { useTheme } from '../theme/ThemeContext';
import { RADII, TYPOGRAPHY } from '../theme/tokens';
import {
  AdminTabParamList,
  AppRootStackParamList,
  AuthStackParamList,
  ResidentTabParamList,
  TreasurerTabParamList,
} from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const ResidentTab = createBottomTabNavigator<ResidentTabParamList>();
const TreasurerTab = createBottomTabNavigator<TreasurerTabParamList>();
const AdminTab = createBottomTabNavigator<AdminTabParamList>();
const RootStack = createNativeStackNavigator<AppRootStackParamList>();

function ResidentTabs({ onOpenNotifications }: { onOpenNotifications: () => void }) {
  const { colors } = useTheme();
  return (
    <ResidentTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <ResidentTab.Screen
        name="Overview"
        options={{
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      >
        {({ navigation }) => (
          <ResidentOverviewScreen
            onGoToUpload={() => navigation.navigate('Upload')}
            onOpenNotifications={onOpenNotifications}
          />
        )}
      </ResidentTab.Screen>
      <ResidentTab.Screen
        name="Upload"
        options={{
          title: 'Pay Proof',
          tabBarIcon: ({ color, size }) => <UploadCloud size={size} color={color} />,
        }}
      >
        {({ navigation }) => (
          <UploadProofScreen onViewSubmissions={() => navigation.navigate('Submissions')} />
        )}
      </ResidentTab.Screen>
      <ResidentTab.Screen
        name="Submissions"
        component={SubmissionsScreen}
        options={{
          title: 'Claims',
          tabBarIcon: ({ color, size }) => <FileCheck2 size={size} color={color} />,
        }}
      />
      <ResidentTab.Screen
        name="Ledger"
        component={ResidentLedgerScreen}
        options={{
          tabBarIcon: ({ color, size }) => <BookOpenCheck size={size} color={color} />,
        }}
      />
      <ResidentTab.Screen
        name="Account"
        options={{
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      >
        {() => <AccountScreen onOpenNotifications={onOpenNotifications} />}
      </ResidentTab.Screen>
    </ResidentTab.Navigator>
  );
}

function TreasurerTabs({ onOpenNotifications }: { onOpenNotifications: () => void }) {
  const { colors } = useTheme();
  return (
    <TreasurerTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <TreasurerTab.Screen
        name="Queue"
        component={ReviewQueueScreen}
        options={{
          title: 'Review',
          tabBarIcon: ({ color, size }) => <FileCheck2 size={size} color={color} />,
        }}
      />
      <TreasurerTab.Screen
        name="BankFeed"
        component={BankFeedScreen}
        options={{
          title: 'Bank Feed',
          tabBarIcon: ({ color, size }) => <Landmark size={size} color={color} />,
        }}
      />
      <TreasurerTab.Screen
        name="Audit"
        component={AuditLedgerScreen}
        options={{
          title: 'Ledger & Audit',
          tabBarIcon: ({ color, size }) => <ShieldCheck size={size} color={color} />,
        }}
      />
      <TreasurerTab.Screen
        name="Account"
        options={{
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      >
        {() => <AccountScreen onOpenNotifications={onOpenNotifications} />}
      </TreasurerTab.Screen>
    </TreasurerTab.Navigator>
  );
}

function AdminMoreMenu({
  onOpenManage,
  onOpenAudit,
  onOpenNotifications,
  onOpenAccount,
}: {
  onOpenManage: () => void;
  onOpenAudit: () => void;
  onOpenNotifications: () => void;
  onOpenAccount: () => void;
}) {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();

  const items = [
    {
      title: 'Members, Join Requests & Flats',
      subtitle: 'Approve residents, promote treasurers, manage buildings and flats',
      icon: Users,
      onPress: onOpenManage,
    },
    {
      title: 'Society Ledger, Decisions & Audit Logs',
      subtitle: 'Inspect immutable financial records and admin actions',
      icon: ShieldCheck,
      onPress: onOpenAudit,
    },
    {
      title: 'Notifications Inbox',
      subtitle: 'View recent payment and join request alerts',
      icon: Bell,
      onPress: onOpenNotifications,
    },
    {
      title: 'Account, Society Switch & Security',
      subtitle: 'Change password, switch society, toggle theme, sign out',
      icon: User,
      onPress: onOpenAccount,
    },
  ];

  return (
    <ScreenContainer>
      <Text style={[styles.moreTitle, { color: colors.text }]}>Admin Tools</Text>
      <Text style={[styles.moreSub, { color: colors.textMuted }]}>
        {activeMembership?.society_name} • Signed in as Admin
      </Text>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Pressable key={item.title} onPress={item.onPress} accessibilityRole="button">
            <Card>
              <View style={styles.moreRow}>
                <View style={[styles.moreIconBox, { backgroundColor: colors.primarySoft }]}>
                  <Icon size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.moreItemTitle, { color: colors.text }]}>{item.title}</Text>
                  <Text style={[styles.moreItemSub, { color: colors.textMuted }]}>
                    {item.subtitle}
                  </Text>
                </View>
              </View>
            </Card>
          </Pressable>
        );
      })}
    </ScreenContainer>
  );
}

function AdminTabs({
  onOpenNotifications,
  onOpenManage,
  onOpenAudit,
  onOpenAccount,
}: {
  onOpenNotifications: () => void;
  onOpenManage: () => void;
  onOpenAudit: () => void;
  onOpenAccount: () => void;
}) {
  const { colors } = useTheme();
  return (
    <AdminTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <AdminTab.Screen
        name="Overview"
        options={{
          tabBarIcon: ({ color, size }) => <Building2 size={size} color={color} />,
        }}
      >
        {() => <AdminOverviewScreen onOpenNotifications={onOpenNotifications} />}
      </AdminTab.Screen>
      <AdminTab.Screen
        name="Queue"
        component={ReviewQueueScreen}
        options={{
          title: 'Review',
          tabBarIcon: ({ color, size }) => <FileCheck2 size={size} color={color} />,
        }}
      />
      <AdminTab.Screen
        name="BankFeed"
        component={BankFeedScreen}
        options={{
          title: 'Bank',
          tabBarIcon: ({ color, size }) => <Landmark size={size} color={color} />,
        }}
      />
      <AdminTab.Screen
        name="Billing"
        component={FlatsBillingScreen}
        options={{
          title: 'Billing',
          tabBarIcon: ({ color, size }) => <Receipt size={size} color={color} />,
        }}
      />
      <AdminTab.Screen
        name="More"
        options={{
          tabBarIcon: ({ color, size }) => <Menu size={size} color={color} />,
        }}
      >
        {() => (
          <AdminMoreMenu
            onOpenManage={onOpenManage}
            onOpenAudit={onOpenAudit}
            onOpenNotifications={onOpenNotifications}
            onOpenAccount={onOpenAccount}
          />
        )}
      </AdminTab.Screen>
    </AdminTab.Navigator>
  );
}

function AuthenticatedWorkspace() {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const role = activeMembership?.role || 'resident';

  return (
    <RootStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <RootStack.Screen name="MainTabs" options={{ headerShown: false }}>
        {({ navigation }) => {
          const openNotifications = () => navigation.navigate('Notifications');
          if (role === 'admin') {
            return (
              <AdminTabs
                onOpenNotifications={openNotifications}
                onOpenManage={() => navigation.navigate('SocietyManage')}
                onOpenAudit={() => navigation.navigate('AuditLedger')}
                onOpenAccount={() => navigation.navigate('AccountDetails')}
              />
            );
          }
          if (role === 'treasurer') {
            return <TreasurerTabs onOpenNotifications={openNotifications} />;
          }
          return <ResidentTabs onOpenNotifications={openNotifications} />;
        }}
      </RootStack.Screen>
      <RootStack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Notifications' }}
      />
      <RootStack.Screen
        name="SocietyManage"
        component={SocietyManageScreen}
        options={{ title: 'Members & Structure' }}
      />
      <RootStack.Screen
        name="AuditLedger"
        component={AuditLedgerScreen}
        options={{ title: 'Ledger & Audit' }}
      />
      <RootStack.Screen name="AccountDetails" options={{ title: 'Account & Security' }}>
        {({ navigation }) => (
          <AccountScreen onOpenNotifications={() => navigation.navigate('Notifications')} />
        )}
      </RootStack.Screen>
    </RootStack.Navigator>
  );
}

export function RootNavigator() {
  const { mode, colors } = useTheme();
  const { booting, user, activeMembership, mustChangePassword } = useAuth();
  const [skippedSplash, setSkippedSplash] = useState(false);

  const navTheme = {
    ...(mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  if (booting && !skippedSplash) {
    return <PearlSplash3D onSkip={() => setSkippedSplash(true)} />;
  }

  return (
    <NavigationContainer
      theme={navTheme}
      key={
        user
          ? `auth-${user.id}-${activeMembership?.membership_id ?? 'none'}-${activeMembership?.role ?? 'none'}`
          : 'guest'
      }
    >
      {!user ? (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="SignIn" component={SignInScreen} />
          <AuthStack.Screen name="OtpVerify" component={OtpVerifyScreen} />
        </AuthStack.Navigator>
      ) : !activeMembership ? (
        <OnboardingScreen />
      ) : mustChangePassword ? (
        <ForcePasswordChangeScreen />
      ) : (
        <AuthenticatedWorkspace />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  moreTitle: { ...TYPOGRAPHY.h1 },
  moreSub: { ...TYPOGRAPHY.caption },
  moreRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  moreIconBox: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreItemTitle: { ...TYPOGRAPHY.h3 },
  moreItemSub: { ...TYPOGRAPHY.micro, marginTop: 2 },
});
