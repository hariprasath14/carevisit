import { Text } from './Text';

export function SectionTitle({ children }: { children: string }) {
  return (
    <Text
      weight="semibold"
      accessibilityRole="header"
      style={{ fontSize: 19, marginTop: 28, marginBottom: 6 }}
    >
      {children}
    </Text>
  );
}
