import { Text } from "react-native";
import chunk from "lodash/chunk";

export default function App() {
  return <Text>{chunk(["a", "b"], 1).length}</Text>;
}
