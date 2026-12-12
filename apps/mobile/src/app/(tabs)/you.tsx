import { Pressable, StyleSheet, View } from 'react-native';
import { appLanguageSchema, colors } from '@carevisit/shared';
import { Screen } from '../../components/Screen';
import { Text } from '../../components/Text';
import { TextLink } from '../../components/TextLink';
import { languageNames } from '../../i18n/strings';
import { useLanguage, useStrings } from '../../i18n/use-strings';
import { changeLanguage } from '../../lib/account';
import { signOut, useSessionState } from '../../lib/session';

export default function YouScreen() {
  const words = useStrings();
  const current = useLanguage();
  const user = useSessionState().session?.user;
  if (!user) return null;

  return (
    <Screen title={user.name} titleLanguage="en">
      <Text language="en" style={{ color: colors.soft }}>
        {user.agency.name}
      </Text>

      <Text weight="semibold" accessibilityRole="header" style={styles.heading}>
        {words.appLanguage}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={words.appLanguage}>
        {appLanguageSchema.options.map((language) => {
          const selected = language === current;
          return (
            <Pressable
              key={language}
              role="radio"
              aria-checked={selected}
              onPress={() => void changeLanguage(language)}
              style={styles.row}
            >
              <Text language={language} weight={selected ? 'semibold' : 'regular'}>
                {languageNames[language]}
              </Text>
              <View style={[styles.dot, selected && styles.dotSelected]} />
            </Pressable>
          );
        })}
      </View>

      {user.caregiver ? (
        <View style={[styles.row, { marginTop: 18 }]}>
          <Text style={{ flexShrink: 1 }}>{words.speakNotesIn}</Text>
          <Text weight="semibold">{words.spoken[user.caregiver.spokenLanguage]}</Text>
        </View>
      ) : null}

      <TextLink label={words.signOut} onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 20, marginTop: 28 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    minHeight: 56,
    borderBottomWidth: 1,
    borderColor: colors.hair,
  },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#8b8b99' },
  dotSelected: { borderWidth: 7, borderColor: colors.brand },
});
