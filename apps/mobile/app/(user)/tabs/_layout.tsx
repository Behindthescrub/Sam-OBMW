import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function UserTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#0b5c3d',
        tabBarInactiveTintColor: '#8b95a5',
        tabBarStyle: { borderTopColor: '#e5e9f0', height: 58, paddingBottom: 6, paddingTop: 4 },
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="khata"
        options={{
          title: 'My Khata',
          tabBarIcon: ({ color, size }: { focused: boolean; color: any; size: number }) => <Ionicons name="receipt" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }: { focused: boolean; color: any; size: number }) => <Ionicons name="person" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
