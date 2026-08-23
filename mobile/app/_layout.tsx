import "../global.css";

import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { initializeDatabase } from "@/db/schema";

import { AppSettingsProvider } from "@/db/helpers/app-settings-context";

export default function RootLayout() {
	return (
		<SQLiteProvider
			databaseName="flashcard"
			onInit={initializeDatabase}
		>
			<AppSettingsProvider>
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
					<Stack.Screen name="shared-decks/index" options={{ title: 'Shared Decks' }} />
					<Stack.Screen name="shared-decks/[id]" options={{ title: 'Shared Decks' }} />
					<Stack.Screen name="shared-decks/upload" options={{ title: 'Upload Shared Deck' }} />
				</Stack>
			</AppSettingsProvider>
		</SQLiteProvider>
	);
}
