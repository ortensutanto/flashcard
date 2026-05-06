import { Stack } from "expo-router";

export default function RootLayout() {
  return (
	  <Stack
		screenOptions={{
			headerShadowVisible: false,
		}}
	  >
		<Stack.Screen name="index" options={{title: 'Test Image'}} />
		<Stack.Screen name="create-card" options={{title: 'Create Card'}} />
		<Stack.Screen name="create-card2" options={{title: 'Create Card'}} />
	  </Stack>
  );
}
