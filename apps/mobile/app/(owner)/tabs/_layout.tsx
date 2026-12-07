import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function OwnerTabs() {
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
        name="home"
        options={{
          title: 'Khata',
          tabBarIcon: ({ color, size }: { focused: boolean; color: any; size: number }) => <Ionicons name="people" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          title: 'Stock',
          tabBarIcon: ({ color, size }: { focused: boolean; color: any; size: number }) => <Ionicons name="cube" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="remind"
        options={{
          title: 'Remind',
          tabBarIcon: ({ color, size }: { focused: boolean; color: any; size: number }) => <Ionicons name="chatbubbles" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ color, size }: { focused: boolean; color: any; size: number }) => <Ionicons name="bar-chart" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
