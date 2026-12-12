import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@carevisit/shared';
import { TabIcon } from '../../components/TabIcon';
import { fonts } from '../../i18n/fonts';
import { useLanguage, useStrings } from '../../i18n/use-strings';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const language = useLanguage();
  const words = useStrings();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.soft,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.hair,
          height: 70 + insets.bottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontFamily: fonts[language].medium, fontSize: 13, lineHeight: 20 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: words.today,
          tabBarIcon: ({ color }) => <TabIcon name="today" color={color} />,
        }}
      />
      <Tabs.Screen
        name="schedule"
        options={{
          title: words.schedule,
          tabBarIcon: ({ color }) => <TabIcon name="schedule" color={color} />,
        }}
      />
      <Tabs.Screen
        name="you"
        options={{
          title: words.you,
          tabBarIcon: ({ color }) => <TabIcon name="you" color={color} />,
        }}
      />
    </Tabs>
  );
}
