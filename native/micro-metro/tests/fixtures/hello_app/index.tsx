import React from "react";
import { Text, View } from "react-native";

type Props = {
  name: string;
};

export default function App({ name }: Props) {
  return (
    <View>
      <Text>Hello, {name}</Text>
    </View>
  );
}
