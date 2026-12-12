import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@carevisit/shared';
import { Icon } from '../../components/Icon';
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
        tabBarActiveTintColor: colors.ink,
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
          tabBarIcon: ({ focused }) => (
            <Icon name="today" size={25} color={focused ? colors.brand : colors.soft} />
          ),
        }}
      />
      <Tabs.Screen
        name="schedule"
        options={{
          title: words.schedule,
          tabBarIcon: ({ focused }) => (
            <Icon name="schedule" size={25} color={focused ? colors.brand : colors.soft} />
          ),
        }}
      />
      <Tabs.Screen
        name="you"
        options={{
          title: words.you,
          tabBarIcon: ({ focused }) => (
            <Icon name="you" size={25} color={focused ? colors.brand : colors.soft} />
          ),
        }}
      />
    </Tabs>
  );
}
