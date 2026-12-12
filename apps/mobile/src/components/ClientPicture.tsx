import { useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, initialsOf, tintFor, type VisitSummary } from '@carevisit/shared';
import { api } from '../lib/api';
import { Text } from './Text';

interface ClientPictureProps {
  client: VisitSummary['client'];
  size: number;
}

/** The client's photo, or their initials. The name is next to it, so it needs no words. */
export function ClientPicture({ client, size }: ClientPictureProps) {
  const [missing, setMissing] = useState<string | null>(null);
  const shape = { width: size, height: size, borderRadius: size * 0.29 };
  if (client.photo && client.photo !== missing) {
    return (
      <Image
        aria-hidden
        source={{ uri: api.photoUrl(client.photo) }}
        onError={() => {
          setMissing(client.photo);
        }}
        style={shape}
      />
    );
  }
  const { back, ink } = tintFor(client.id);
  return (
    <View
      aria-hidden
      style={[shape, { alignItems: 'center', justifyContent: 'center', backgroundColor: back }]}
    >
      <Text
        language="en"
        weight="semibold"
        maxFontSizeMultiplier={1}
        style={{ color: ink, fontSize: size * 0.34, lineHeight: size * 0.44 }}
      >
        {initialsOf(client.name)}
      </Text>
    </View>
  );
}

const LARGE = 88;
/** How much of the large picture lies on the door above it. */
const ON_DOOR = 50;
const EDGE = 5;

interface LargeClientPictureProps {
  client: ClientPictureProps['client'];
  style?: StyleProp<ViewStyle>;
}

/** The client in front of their door. Put it right below the door picture. */
export const LargeClientPicture = ({ client, style }: LargeClientPictureProps) => (
  <View style={[styles.large, style]}>
    <ClientPicture client={client} size={LARGE} />
  </View>
);

const styles = StyleSheet.create({
  large: {
    alignSelf: 'flex-start',
    marginTop: -ON_DOOR,
    marginLeft: -EDGE,
    padding: EDGE,
    borderRadius: LARGE * 0.29 + EDGE,
    backgroundColor: colors.white,
  },
});
