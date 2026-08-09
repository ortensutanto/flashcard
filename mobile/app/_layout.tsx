import "../global.css";

import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { initializeDatabase } from "@/db/schema";

export default function RootLayout() {
	return (
		<SQLiteProvider
			databaseName="flashcard"
			onInit={initializeDatabase}
		>
			<Stack
				screenOptions={{
					headerShadowVisible: false,
				}}
			>
				<Stack.Screen name="index" options={{ headerShown: false }} />
				<Stack.Screen name="create-card" options={{ title: 'Create Card' }} />
				<Stack.Screen name="create-card2" options={{ title: 'Create Card' }} />
				<Stack.Screen name="review" options={{ title: 'Study' }} />
				<Stack.Screen name="stats" options={{ title: 'User Statistics' }} />
				<Stack.Screen name="browse" options={{ headerShown: false }} />
			</Stack>
		</SQLiteProvider>
	);
}
