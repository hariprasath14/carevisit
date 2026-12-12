import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { appLanguageSchema, colors } from '@carevisit/shared';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { House } from '../components/House';
import { Text } from '../components/Text';
import { TextLink } from '../components/TextLink';
import { languageNames } from '../i18n/strings';
import { useLanguage, useStrings } from '../i18n/use-strings';
import { changeLanguage, signIn, type PhoneSignInProblem } from '../lib/account';

const WIDEST = 480;
/** How far the white sheet covers the bottom of the picture. */
const OVERLAP = 30;
/** Time to see the door open before the app moves on. */
const WELCOME_MS = 1000;

export default function SignInScreen() {
  const words = useStrings();
  const current = useLanguage();
  const insets = useSafeAreaInsets();
  const width = Math.min(useWindowDimensions().width, WIDEST);
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<'ready' | 'busy' | 'open'>('ready');
  const [problem, setProblem] = useState<PhoneSignInProblem | null>(null);
  const [needsHelp, setNeedsHelp] = useState(false);
  const filled = email.trim() !== '' && password !== '';

  async function submit() {
    if (!filled || step !== 'ready') return;
    setStep('busy');
    setProblem(null);
    const result = await signIn({ email, password }, () => {
      setStep('open');
      return new Promise((resolve) => setTimeout(resolve, WELCOME_MS));
    });
    // When it worked, the app leaves this page by itself.
    if (result) {
      setProblem(result);
      setStep('ready');
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.white }}>
      {/* The dark porch roof is behind the clock and battery. */}
      <StatusBar style="light" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
        <House open={step === 'open'} width={width} topInset={insets.top} />

        <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
          <Text
            weight="semibold"
            accessibilityRole="header"
            style={current === 'en' ? styles.title : styles.longTitle}
          >
            {words.welcome}
          </Text>
          <Text style={{ color: colors.soft, marginTop: 6 }}>{words.welcomeMore}</Text>

          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={words.appLanguage}
            style={styles.languages}
          >
            {appLanguageSchema.options.map((language) => {
              const selected = language === current;
              return (
                <Pressable
                  key={language}
                  role="radio"
                  aria-checked={selected}
                  onPress={() => void changeLanguage(language)}
                  style={[styles.language, selected && styles.selected]}
                >
                  <Text
                    language={language}
                    weight="medium"
                    style={{ lineHeight: 24, color: selected ? colors.ink : colors.soft }}
                  >
                    {languageNames[language]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Field
            label={words.email}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordField.current?.focus()}
          />
          <Field
            ref={passwordField}
            label={words.password}
            password
            problem={problem && words.signInProblems[problem]}
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
          />

          {needsHelp ? (
            <Text accessibilityRole="alert" style={{ color: colors.soft, marginTop: 12 }}>
              {words.forgotHelp}
            </Text>
          ) : (
            <TextLink
              label={words.forgot}
              onPress={() => {
                setNeedsHelp(true);
              }}
            />
          )}

          <View style={styles.bottom}>
            <Button
              label={step === 'ready' ? words.signIn : words.signingIn}
              onPress={() => void submit()}
              disabled={!filled}
              busy={step !== 'ready'}
            />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, width: '100%', maxWidth: WIDEST, alignSelf: 'center' },
  sheet: {
    flexGrow: 1,
    marginTop: -OVERLAP,
    borderTopLeftRadius: OVERLAP,
    borderTopRightRadius: OVERLAP,
    paddingHorizontal: 22,
    paddingTop: 26,
    backgroundColor: colors.white,
  },
  title: { fontSize: 29, lineHeight: 35, letterSpacing: -0.4 },
  // Tamil and Hindi need more room for the same words.
  longTitle: { fontSize: 24, lineHeight: 33 },
  languages: {
    flexDirection: 'row',
    marginTop: 16,
    padding: 4,
    borderRadius: 14,
    backgroundColor: colors.fill,
  },
  language: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  selected: { backgroundColor: colors.white, boxShadow: '0 1px 3px rgba(25, 25, 34, 0.12)' },
  bottom: { marginTop: 'auto', paddingTop: 14 },
});
