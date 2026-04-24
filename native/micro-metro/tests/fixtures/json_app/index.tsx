import { Text } from "react-native";
import profile from "./profile.json";

export default function App() {
  return <Text>{profile.name}</Text>;
}
