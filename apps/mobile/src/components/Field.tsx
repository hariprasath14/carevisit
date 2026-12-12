import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { colors } from '@carevisit/shared';
import { fonts } from '../i18n/fonts';
import { useStrings } from '../i18n/use-strings';
import { Text } from './Text';

interface FieldProps extends Omit<TextInputProps, 'style' | 'secureTextEntry'> {
  label: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
  /** Hides what is typed and adds a Show button. */
  password?: boolean;
  /** What is wrong. Shown right below the box. */
  problem?: string | null;
}

export function Field({ label, password = false, problem, onFocus, onBlur, ...props }: FieldProps) {
  const words = useStrings();
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const edge = focused ? colors.ink : problem ? '#c9452b' : colors.line;
  return (
    <View style={{ marginTop: 14 }}>
      <Text weight="medium" style={{ marginBottom: 6 }}>
        {label}
      </Text>
      <View style={[styles.box, { borderColor: edge }]}>
        <TextInput
          accessibilityLabel={label}
          secureTextEntry={password && !shown}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={styles.input}
          {...props}
        />
        {password ? (
          <Pressable
            role="button"
            accessibilityLabel={shown ? words.hidePassword : words.showPassword}
            onPress={() => {
              setShown(!shown);
            }}
            style={styles.show}
          >
            <Text weight="semibold" style={{ fontSize: 15 }}>
              {shown ? words.hide : words.show}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {problem ? (
        <Text
          weight="medium"
          accessibilityRole="alert"
          style={{ fontSize: 15, color: colors.alert, marginTop: 6 }}
        >
          {problem}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: 1.5,
    borderRadius: 16,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 16,
    // Emails and passwords use English letters in every language.
    fontFamily: fonts.en.regular,
    fontSize: 17,
    color: colors.ink,
    // The box around it shows the focus.
    outlineWidth: 0,
  },
  show: { justifyContent: 'center', paddingHorizontal: 16 },
});
