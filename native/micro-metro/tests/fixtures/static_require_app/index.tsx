import { View } from "react-native";

const { Greeting } = require("./Greeting");

export default function App() {
  return (
    <View>
      <Greeting name="Require" />
    </View>
  );
}
