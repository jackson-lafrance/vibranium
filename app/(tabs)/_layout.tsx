import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';
import { Svg, Path, Circle, Rect, Line } from 'react-native-svg';

function TabBarIcon({ name, focused }: { name: string; focused: boolean }) {
  const iconColor = focused ? '#FFFFFF' : '#666666';
  const size = 24;
  
  const renderIcon = () => {
    switch (name) {
      case 'dashboard':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M3 9L12 2L21 9V20C21 20.5304 20.7893 21.0391 20.4142 21.4142C20.0391 21.7893 19.5304 22 19 22H5C4.46957 22 3.96086 21.7893 3.58579 21.4142C3.21071 21.0391 3 20.5304 3 20V9Z"
              stroke={iconColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M9 22V12H15V22"
              stroke={iconColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'workouts':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M6.5 6.5H17.5C18.3284 6.5 19 7.17157 19 8V16C19 16.8284 18.3284 17.5 17.5 17.5H6.5C5.67157 17.5 5 16.8284 5 16V8C5 7.17157 5.67157 6.5 6.5 6.5Z"
              stroke={iconColor}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <Circle cx="8" cy="12" r="1.5" fill={iconColor} />
            <Circle cx="16" cy="12" r="1.5" fill={iconColor} />
            <Line x1="2" y1="12" x2="5" y2="12" stroke={iconColor} strokeWidth="2" strokeLinecap="round" />
            <Line x1="19" y1="12" x2="22" y2="12" stroke={iconColor} strokeWidth="2" strokeLinecap="round" />
          </Svg>
        );
      case 'schedule':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect x="3" y="4" width="18" height="18" rx="2" ry="2" stroke={iconColor} strokeWidth="2" />
            <Line x1="16" y1="2" x2="16" y2="6" stroke={iconColor} strokeWidth="2" strokeLinecap="round" />
            <Line x1="8" y1="2" x2="8" y2="6" stroke={iconColor} strokeWidth="2" strokeLinecap="round" />
            <Line x1="3" y1="10" x2="21" y2="10" stroke={iconColor} strokeWidth="2" />
            <Circle cx="8" cy="14" r="1" fill={iconColor} />
            <Circle cx="12" cy="14" r="1" fill={iconColor} />
            <Circle cx="16" cy="14" r="1" fill={iconColor} />
            <Circle cx="8" cy="18" r="1" fill={iconColor} />
            <Circle cx="12" cy="18" r="1" fill={iconColor} />
          </Svg>
        );
      case 'chat':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M21 15C21 15.5304 20.7893 16.0391 20.4142 16.4142C20.0391 16.7893 19.5304 17 19 17H7L3 21V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H19C19.5304 3 20.0391 3.21071 20.4142 3.58579C20.7893 3.96086 21 4.46957 21 5V15Z"
              stroke={iconColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'friends':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M17 21V19C17 17.9391 16.5786 16.9217 15.8284 16.1716C15.0783 15.4214 14.0609 15 13 15H5C3.93913 15 2.92172 15.4214 2.17157 16.1716C1.42143 16.9217 1 17.9391 1 19V21"
              stroke={iconColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle cx="9" cy="7" r="4" stroke={iconColor} strokeWidth="2" />
            <Path
              d="M23 21V19C23 18.1332 22.7361 17.3126 22.2676 16.6438C21.7991 15.975 21.1567 15.4946 20.4271 15.273"
              stroke={iconColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M16 3.273C16.7297 3.49524 17.3723 3.97591 17.8409 4.64474C18.3095 5.31356 18.5734 6.13423 18.5734 7.001C18.5734 7.86776 18.3095 8.68843 17.8409 9.35726C17.3723 10.0261 16.7297 10.5068 16 10.729"
              stroke={iconColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );
      default:
        return null;
    }
  };

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ 
        transform: focused ? [{ scale: 1.1 }] : [{ scale: 1 }],
      }}>
        {renderIcon()}
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#0A0A0B',
            borderTopColor: '#1A1A1B',
            borderTopWidth: 1,
            height: 70,
            paddingBottom: 15,
            paddingTop: 15,
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: -1 },
            shadowOpacity: 0.3,
            shadowRadius: 4,
            elevation: 8,
          },
          tabBarShowLabel: false,
        }}>
        <Tabs.Screen
          name="dashboard"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabBarIcon name="dashboard" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="workouts"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabBarIcon name="workouts" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="schedule"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabBarIcon name="schedule" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="chat"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabBarIcon name="chat" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="friends"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabBarIcon name="friends" focused={focused} />
            ),
          }}
        />
      </Tabs>
      <StatusBar style="light" />
    </>
  );
}
