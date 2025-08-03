import { Text, View } from "react-native";

export default function Index() {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Text>Welcome to Vibranium! 🚀</Text>
      <Text style={{ marginTop: 20, fontSize: 16, opacity: 0.7 }}>
        Edit app/index.tsx to customize this screen.
      </Text>
    </View>
  );
}
