import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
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
import type { FarmStackParams } from './src/navigation';
import { useRealtime } from './src/realtime';
import AccountScreen from './src/screens/AccountScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import { FarmDetailScreen, FarmsScreen } from './src/screens/FarmsScreen';
import LoginScreen from './src/screens/LoginScreen';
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

// Làm mới dữ liệu khi app quay lại từ nền
function useAppFocus() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
    return () => sub.remove();
  }, []);
}

const Tab = createBottomTabNavigator();
const FarmStack = createNativeStackNavigator<FarmStackParams>();

const icon = (glyph: string) => ({ color }: { color: string }) => <Text style={{ color, fontSize: 20 }}>{glyph}</Text>;

function FarmsTab() {
  const t = useTheme();
  return (
    <FarmStack.Navigator screenOptions={{ headerStyle: { backgroundColor: t.card }, headerTintColor: t.text, headerBackTitle: 'Quay lại' }}>
      <FarmStack.Screen name="Farms" component={FarmsScreen} options={{ title: 'Nông trại' }} />
      <FarmStack.Screen name="FarmDetail" component={FarmDetailScreen} options={({ route }) => ({ title: route.params.name })} />
      <FarmStack.Screen name="Zone" component={ZoneScreen} options={({ route }) => ({ title: route.params.name })} />
    </FarmStack.Navigator>
  );
}

function MainTabs() {
  const t = useTheme();
  const { user } = useAuth();
  const realtime = useRealtime(user);
  const alerts = useQuery({ queryKey: ['alerts', 'count'], queryFn: () => api.get<AlertCount>('/api/alerts/unresolved-count'), refetchInterval: 60_000 });
  return (
    <Tab.Navigator screenOptions={{
      tabBarActiveTintColor: t.primary,
      tabBarInactiveTintColor: t.muted,
      tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line },
      headerStyle: { backgroundColor: t.card },
      headerTintColor: t.text,
    }}>
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Tổng quan', tabBarIcon: icon('◎') }} />
      <Tab.Screen name="FarmsTab" component={FarmsTab} options={{ title: 'Nông trại', headerShown: false, tabBarIcon: icon('⌂') }} />
      <Tab.Screen name="Alerts" component={AlertsScreen} options={{
        title: 'Cảnh báo', tabBarIcon: icon('⚠'),
        tabBarBadge: alerts.data?.total ? alerts.data.total : undefined,
      }} />
      <Tab.Screen name="Account" options={{ title: 'Tài khoản', tabBarIcon: icon('☺') }}>
        {() => <AccountScreen realtime={realtime} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

function Root() {
  const { ready, user } = useAuth();
  const scheme = useColorScheme();
  const t = useTheme();
  useAppFocus();
  if (!ready) return <Loading />;
  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <NavigationContainer theme={{ ...navTheme, colors: { ...navTheme.colors, primary: t.primary, background: t.bg, card: t.card, border: t.line, text: t.text } }}>
      {user ? <MainTabs /> : <LoginScreen />}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="auto" />
          <Root />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
