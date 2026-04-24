import { Text } from "react-native";

type GreetingProps = {
  name: string;
};

export function Greeting({ name }: GreetingProps) {
  return <Text>Hello, {name}</Text>;
}
