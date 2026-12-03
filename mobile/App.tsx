import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClient, QueryClientProvider, focusManager, useQuery } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, Text, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError, api } from './src/api/client';
import type { AlertCount } from './src/api/types';
import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { Loading } from './src/components/ui';
import { I18nProvider, useI18n } from './src/i18n';
import type { FarmStackParams, SeasonStackParams } from './src/navigation';
import { onAlertNotificationTapped, registerPushAsync } from './src/push';
import { useRealtime } from './src/realtime';
import AccountScreen from './src/screens/AccountScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import FarmMembersScreen from './src/screens/FarmMembersScreen';
import { FarmDetailScreen, FarmsScreen } from './src/screens/FarmsScreen';
import LoginScreen from './src/screens/LoginScreen';
import CropsScreen from './src/screens/CropsScreen';
import SeasonDetailScreen from './src/screens/SeasonDetailScreen';
import SeasonsScreen from './src/screens/SeasonsScreen';
import ZoneScreen from './src/screens/ZoneScreen';
import { useTheme } from './src/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (count, err) => !(err instanceof ApiError && err.status > 0 && err.status < 500) && count < 2,
    },
  },
});

function useAppFocus() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
    return () => sub.remove();
  }, []);
}

const Tab = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef();

/** Đăng ký nhận thông báo khi đăng nhập; bấm vào thông báo cảnh báo thì mở tab Cảnh báo */
function usePushNotifications(userId: number | undefined) {
  useEffect(() => {
    if (userId) void registerPushAsync();
  }, [userId]);
  useEffect(() => onAlertNotificationTapped(() => {
    const open = () => navigationRef.isReady() ? navigationRef.navigate('Alerts' as never) : setTimeout(open, 300);
    open();
  }), []);
}
const FarmStack = createNativeStackNavigator<FarmStackParams>();
const SeasonStack = createNativeStackNavigator<SeasonStackParams>();

const icon = (glyph: string) => ({ color }: { color: string }) => <Text style={{ color, fontSize: 19 }}>{glyph}</Text>;

function FarmsTab() {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <FarmStack.Navigator screenOptions={{ headerStyle: { backgroundColor: theme.card }, headerTintColor: theme.text, headerBackTitle: t('nav.back') }}>
      <FarmStack.Screen name="Farms" component={FarmsScreen} options={{ title: t('tab.farms') }} />
      <FarmStack.Screen name="FarmDetail" component={FarmDetailScreen} options={({ route }) => ({ title: route.params.name })} />
      <FarmStack.Screen name="FarmMembers" component={FarmMembersScreen} options={{ title: t('nav.members') }} />
      <FarmStack.Screen name="Zone" component={ZoneScreen} options={({ route }) => ({ title: route.params.name })} />
    </FarmStack.Navigator>
  );
}

function SeasonsTab() {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <SeasonStack.Navigator screenOptions={{ headerStyle: { backgroundColor: theme.card }, headerTintColor: theme.text, headerBackTitle: t('nav.back') }}>
      <SeasonStack.Screen name="Seasons" component={SeasonsScreen} options={{ title: t('tab.seasons') }} />
      <SeasonStack.Screen name="SeasonDetail" component={SeasonDetailScreen} options={({ route }) => ({ title: route.params.code ?? t('nav.seasonDetail') })} />
      <SeasonStack.Screen name="Crops" component={CropsScreen} options={{ title: t('nav.crops') }} />
    </SeasonStack.Navigator>
  );
}

function MainTabs() {
  const theme = useTheme();
  const { t } = useI18n();
  const { user } = useAuth();
  const realtime = useRealtime(user);
  usePushNotifications(user?.id);
  const alerts = useQuery({ queryKey: ['alerts', 'count'], queryFn: () => api.get<AlertCount>('/api/alerts/unresolved-count'), refetchInterval: 60_000 });
  return (
    <Tab.Navigator screenOptions={{
      tabBarActiveTintColor: theme.primary,
      tabBarInactiveTintColor: theme.muted,
      tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.line },
      headerStyle: { backgroundColor: theme.card },
      headerTintColor: theme.text,
    }}>
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: t('tab.overview'), tabBarIcon: icon('◎') }} />
      <Tab.Screen name="FarmsTab" component={FarmsTab} options={{ title: t('tab.farms'), headerShown: false, tabBarIcon: icon('⌂') }} />
      <Tab.Screen name="SeasonsTab" component={SeasonsTab} options={{ title: t('tab.seasons'), headerShown: false, tabBarIcon: icon('🌱') }} />
      <Tab.Screen name="Alerts" component={AlertsScreen} options={{
        title: t('tab.alerts'), tabBarIcon: icon('⚠'),
        tabBarBadge: alerts.data?.total ? alerts.data.total : undefined,
      }} />
      <Tab.Screen name="Account" options={{ title: t('tab.account'), tabBarIcon: icon('☺') }}>
        {() => <AccountScreen realtime={realtime} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

function Root() {
  const { ready, user } = useAuth();
  const scheme = useColorScheme();
  const theme = useTheme();
  useAppFocus();
  if (!ready) return <Loading />;
  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <NavigationContainer ref={navigationRef} theme={{ ...navTheme, colors: { ...navTheme.colors, primary: theme.primary, background: theme.bg, card: theme.card, border: theme.line, text: theme.text } }}>
      {user ? <MainTabs /> : <LoginScreen />}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <StatusBar style="auto" />
            <Root />
          </AuthProvider>
        </QueryClientProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
