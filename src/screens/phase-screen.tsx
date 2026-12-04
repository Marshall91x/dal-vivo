import { ScrollView, Text } from 'react-native';

type Props = {
  title: string;
};

// Placeholder for the phases whose screens arrive with DV-04, DV-05 and DV-06.
export function PhaseScreen({ title }: Props) {
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow items-center justify-center p-6"
    >
      <Text accessibilityRole="header" className="text-center text-4xl font-extrabold text-text">
        {title}
      </Text>
    </ScrollView>
  );
}
