import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import {
  clockIn,
  colors,
  type ReasonCode,
  type ReasonNeeded,
  type VisitDetail,
} from '@carevisit/shared';
import { useLanguage, useStrings } from '../i18n/use-strings';
import type { CheckStep, CheckType, Reason } from '../lib/use-check';
import { firstName } from '../lib/visits';
import { AreaMap } from './AreaMap';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { Field } from './Field';
import { SavedTick } from './SavedTick';
import { Text } from './Text';

interface CheckSheetProps {
  visit: VisitDetail;
  timeZone: string;
  type: CheckType;
  step: CheckStep;
  onClose: () => void;
  onRetry: () => void;
  onSendReason: (reason: Reason) => void;
}

/** The panel for checking in and out: finding the caregiver, asking why, and how it went. */
export function CheckSheet({
  visit: { client },
  timeZone,
  type,
  step,
  onClose,
  onRetry,
  onSendReason,
}: CheckSheetProps) {
  const words = useStrings();
  const [reasonCode, setReasonCode] = useState<ReasonCode | null>(null);
  const [reasonComment, setReasonComment] = useState('');

  let footer: ReactNode = null;
  if (step.name === 'unticked') {
    footer = (
      <>
        <Button label={words.checkOut} onPress={onRetry} />
        <Button quiet label={words.backToTasks} onPress={onClose} />
      </>
    );
  } else if (step.name === 'reason') {
    footer = (
      <Button
        label={type === 'check_in' ? words.sendAndCheckIn : words.sendAndCheckOut}
        disabled={!reasonCode}
        onPress={() => {
          if (reasonCode) onSendReason({ reasonCode, reasonComment });
        }}
      />
    );
  } else if (step.name === 'problem') {
    footer = (
      <>
        <Button label={words.tryAgain} onPress={onRetry} />
        {step.problem === 'denied' && Platform.OS !== 'web' ? (
          <Button
            quiet
            label={words.openSettings}
            onPress={() => {
              void Linking.openSettings();
            }}
          />
        ) : null}
      </>
    );
  }

  return (
    <BottomSheet
      onClose={onClose}
      footer={footer}
      showEnd={step.name === 'reason' && reasonCode !== null}
    >
      {step.name === 'unticked' ? (
        <>
          <Title>{words.unticked(step.count)}</Title>
          <More>{words.untickedMore}</More>
        </>
      ) : step.name === 'problem' ? (
        <View accessibilityRole="alert">
          <Title>{words.checkProblems[step.problem].title}</Title>
          <More>{words.checkProblems[step.problem].more}</More>
        </View>
      ) : (
        <>
          {/* One map for all these steps, so it does not load again in between. */}
          <AreaMap client={client} here={'here' in step ? step.here : null} height={200} />
          {step.name === 'reason' ? (
            <>
              <ReasonChoices
                client={client}
                type={type}
                needed={step.needed}
                picked={reasonCode}
                onPick={setReasonCode}
              />
              {reasonCode ? (
                <Field
                  label={words.reasonComment}
                  value={reasonComment}
                  onChangeText={setReasonComment}
                  maxLength={300}
                />
              ) : null}
            </>
          ) : (
            <View accessibilityLiveRegion="polite" style={styles.progress}>
              <View style={styles.sign}>
                {step.name === 'saved' ? <SavedTick /> : <ActivityIndicator color={colors.ink} />}
              </View>
              <View style={{ flex: 1 }}>
                <Title>
                  {step.name === 'saved'
                    ? (type === 'check_in' ? words.checkedInAt : words.checkedOutAt)(
                        clockIn(timeZone, new Date(step.at)),
                      )
                    : step.name === 'finding'
                      ? words.finding
                      : type === 'check_in'
                        ? words.checkingIn
                        : words.checkingOut}
                </Title>
                {step.name !== 'saved' ? null : step.reasonSent ? (
                  <More>{words.reasonSent}</More>
                ) : type === 'check_in' && step.insideFence ? (
                  <More>{words.atDoor(firstName(client.name))}</More>
                ) : null}
              </View>
            </View>
          )}
        </>
      )}
    </BottomSheet>
  );
}

const farReasons: ReasonCode[] = ['client_elsewhere', 'gps_wrong', 'address_wrong'];
const lateReasons: ReasonCode[] = ['transport_delay', 'previous_visit_ran_over'];

interface ReasonChoicesProps {
  client: VisitDetail['client'];
  type: CheckType;
  needed: ReasonNeeded;
  picked: ReasonCode | null;
  onPick: (code: ReasonCode) => void;
}

/** What the server found, and the reasons that fit it. */
function ReasonChoices({ client, type, needed, picked, onPick }: ReasonChoicesProps) {
  const words = useStrings();
  const name = firstName(client.name);
  const far = needed.insideFence ? null : words.awayFrom(words.distance(needed.distanceM), name);
  const late = needed.minutesLate === null ? null : words.youAreLate(needed.minutesLate);
  const choices: ReasonCode[] = [...(far ? farReasons : []), ...(late ? lateReasons : []), 'other'];

  return (
    <>
      <View style={{ marginTop: 20, marginBottom: 8 }}>
        <Title>{far ?? late ?? ''}</Title>
        {far && late ? (
          <Text weight="medium" style={{ marginTop: 6 }}>
            {late}
          </Text>
        ) : null}
        <More>{type === 'check_in' ? words.tellWhyIn : words.tellWhyOut}</More>
      </View>
      <View accessibilityRole="radiogroup">
        {choices.map((code) => (
          <Pressable
            key={code}
            role="radio"
            aria-checked={code === picked}
            onPress={() => {
              onPick(code);
            }}
            style={styles.choice}
          >
            <Text style={{ flex: 1, fontSize: 17 }}>{words.reasons[code](name)}</Text>
            <View style={[styles.dot, code === picked && styles.dotOn]} />
          </Pressable>
        ))}
      </View>
    </>
  );
}

function Title({ children }: { children: string }) {
  // Tamil and Hindi need more room for the same words.
  const size = useLanguage() === 'en' ? 25 : 21;
  return (
    <Text
      weight="semibold"
      accessibilityRole="header"
      style={{ flexShrink: 1, fontSize: size, lineHeight: size * 1.35 }}
    >
      {children}
    </Text>
  );
}

function More({ children }: { children: string }) {
  return <Text style={{ color: colors.soft, marginTop: 6, lineHeight: 24 }}>{children}</Text>;
}

const styles = StyleSheet.create({
  // Room for the longest of these messages, so the panel does not jump.
  progress: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 20, minHeight: 96 },
  sign: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 56,
    borderBottomWidth: 1,
    borderColor: colors.hair,
  },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#8b8b99' },
  dotOn: { borderWidth: 8, borderColor: colors.brand },
});
