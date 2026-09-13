import { saveCardLocal, getCardsLocal, updateNotePayloadLocal, checkDuplicateCardLocal, DuplicateCheckResult } from "@/db/helpers/cards";
import { useAppSettings } from "@/db/helpers/app-settings-context";
import { getDecksLocal, createDeckLocal } from "@/db/helpers/decks";
import { getTagsLocal, createTagLocal } from "@/db/helpers/tags";
import { Stack, useLocalSearchParams, router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as Crypto from "expo-crypto";
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState, useMemo } from "react";
import {
    View, Text, TextInput, TouchableOpacity, ScrollView,
    Modal, StyleSheet, Platform, Alert, ActivityIndicator
} from "react-native";
import { useColorScheme } from "nativewind";
import { EnrichedMarkdownText, EnrichedMarkdownTextInput } from 'react-native-enriched-markdown';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { SafeAreaView } from "react-native-safe-area-context";
import Fontisto from '@expo/vector-icons/Fontisto';
import Ionicons from '@expo/vector-icons/Ionicons';
import FormInput from "@/components/form-input";
import Entypo from "@expo/vector-icons/Entypo";
import SkiaImageOcclusion from "@/components/SkiaImageOcclusion";
import { QnaCardView, ClozeCardView, ImageOcclusionCardView } from "@/components/CardViewers";
import { OcclusionBox } from "../types";

const api_url = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000";

type CardMode = "Question and Answer" | "Cloze Deletion" | "Image Occlusion";

const CARD_TYPES: CardMode[] = ["Question and Answer", "Cloze Deletion", "Image Occlusion"];

const ATTACHMENT_OPTIONS = [
    { label: "Photo / Image", icon: "image-outline" as const },
    { label: "PDF Document", icon: "document-text-outline" as const },
    { label: "PowerPoint", icon: "easel-outline" as const },
    { label: "File / Other", icon: "attach-outline" as const },
];

function isPowerPointFile(name?: string, type?: string): boolean {
    const n = (name || "").toLowerCase();
    const t = (type || "").toLowerCase();
    return (
        t === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
        t === "application/vnd.ms-powerpoint" ||
        n.endsWith(".pptx") ||
        n.endsWith(".ppt")
    );
}

const CreateCardPage = () => {
    const db = useSQLiteContext();
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const { deckId, cardId } = useLocalSearchParams<{ deckId: string; cardId: string }>();
    const [deckTitle, setDeckTitle] = useState('');
    const [selectedDeckId, setSelectedDeckId] = useState(deckId || '');

    const markdownInputStyle = useMemo(() => ({
        ...styles.textInput,
        backgroundColor: isDark ? "#1e293b" : "#F3F4F6",
        color: isDark ? "#f8fafc" : "#1F2937",
    }), [isDark]);

    React.useEffect(() => {
        if (deckId) {
            getDecksLocal(db).then((decks) => {
                const matched = decks.find((d) => d.id === deckId);
                if (matched) {
                    setDeckTitle(matched.title);
                }
            });
        }
    }, [deckId, db]);

    const [cardType, setCardType] = useState<CardMode>("Question and Answer");

    const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

    // Card Data
    const [qnaFront, setQnaFront] = useState('');
    const [qnaBack, setQnaBack] = useState('');
    const [clozeText, setClozeText] = useState('');
    const [clozeSelection, setClozeSelection] = useState({ start: 0, end: 0 });
    const [duplicateInfo, setDuplicateInfo] = useState<DuplicateCheckResult>({
        isDuplicate: false,
        duplicateFront: false,
        duplicateBack: false
    });

    const handleFrontChange = (val: string) => {
        setQnaFront(val);
        if (duplicateInfo.duplicateFront) {
            setDuplicateInfo((prev) => ({
                ...prev,
                duplicateFront: false,
                isDuplicate: prev.duplicateBack
            }));
        }
    };

    const handleClozeChange = (val: string) => {
        setClozeText(val);
        if (duplicateInfo.duplicateFront) {
            setDuplicateInfo((prev) => ({
                ...prev,
                duplicateFront: false,
                isDuplicate: false
            }));
        }
    };

    const handleBackChange = (val: string) => {
        setQnaBack(val);
        if (duplicateInfo.duplicateBack) {
            setDuplicateInfo((prev) => ({
                ...prev,
                duplicateBack: false,
                isDuplicate: prev.duplicateFront
            }));
        }
    };

    const [imageUri, setImageUri] = useState<string | null>(null);
    const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
    const [polygons, setPolygons] = useState<string[]>([]);
    const [clozeCount, setClozeCount] = useState(1);

    const [isFrontExpanded, setIsFrontExpanded] = useState(true);
    const [isBackExpanded, setIsBackExpanded] = useState(true);

    const [isTypeModalVisible, setIsTypeModalVisible] = useState(false);
    const [isAiModalVisible, setIsAiModalVisible] = useState(false);
    const [isAiGenerating, setIsAiGenerating] = useState(false);
    const [isPreviewModalVisible, setIsPreviewModalVisible] = useState(false);
    const [isPreviewShowAnswer, setIsPreviewShowAnswer] = useState(false);
    const [aiPrompt, setAiPrompt] = useState('');
    const [aiAttachment, setAiAttachment] = useState<{ uri: string; name: string; type: string } | null>(null);
    const [isAttachmentMenuVisible, setIsAttachmentMenuVisible] = useState(false);

    const [isDeckModalVisible, setIsDeckModalVisible] = useState(false);
    const [availableDecks, setAvailableDecks] = useState<any[]>([]);
    const [deckSearchQuery, setDeckSearchQuery] = useState("");
    const [isDeckSearchActive, setIsDeckSearchActive] = useState(false);
    const [isCreatingNewDeck, setIsCreatingNewDeck] = useState(false);
    const [newDeckInput, setNewDeckInput] = useState("");

    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [isTagsModalVisible, setIsTagsModalVisible] = useState(false);
    const [availableTags, setAvailableTags] = useState<string[]>([]);
    const [newTagInput, setNewTagInput] = useState("");
    const [isAddingTag, setIsAddingTag] = useState(false);

    // Skia Occlusion Editor States
    const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
    const [manualBoxes, setManualBoxes] = useState<OcclusionBox[]>([]);
    const [isDrawingMode, setIsDrawingMode] = useState(false);
    const [inputTrigger, setInputTrigger] = useState(0);

    React.useEffect(() => {
        if (!cardId) return;
        let cancelled = false;
        (async () => {
            try {
                const cards = await getCardsLocal(db);
                const card = cards.find((c) => c.id === cardId);
                if (!card || cancelled) return;
                setEditingNoteId(card.noteId);
                setCardType(card.cardType);
                const p: any = card.payload || {};
                if (card.cardType === "Question and Answer") {
                    setQnaFront(p.front || "");
                    setQnaBack(p.back || "");
                } else if (card.cardType === "Cloze Deletion") {
                    setClozeText(p.text || "");
                } else if (card.cardType === "Image Occlusion") {
                    setImageUri(p.imageUri || null);
                    setImageDimensions({
                        width: p.imageWidth || 0,
                        height: p.imageHeight || 0
                    });
                    setManualBoxes(Array.isArray(p.boxes) ? p.boxes : []);
                }
                if (card.tags) {
                    setSelectedTags(card.tags.split(",").map((t) => t.trim()).filter(Boolean));
                }
                if (card.deckId) {
                    setSelectedDeckId(card.deckId);
                    const decks = await getDecksLocal(db);
                    const matched = decks.find((d) => d.id === card.deckId);
                    if (matched) {
                        setDeckTitle(matched.title);
                    }
                }
                setInputTrigger((prev) => prev + 1);
            } catch (e: any) {
                console.warn("Failed to load card for editing", e);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [cardId, db]);

    const handleSelectionChange = (evt: any) => {
        if (!evt) return;
        if (evt.nativeEvent && evt.nativeEvent.selection) {
            const { start, end } = evt.nativeEvent.selection;
            setClozeSelection({ start, end });
        } else if (typeof evt.start === "number" && typeof evt.end === "number") {
            setClozeSelection({ start: evt.start, end: evt.end });
        }
    };

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 1,
        });
        if (!result.canceled) {
            setImageUri(result.assets[0].uri);
            setImageDimensions({
                width: result.assets[0].width,
                height: result.assets[0].height
            });
        }
    };

    const executeSave = async () => {
        if (!deckTitle.trim()) {
            Alert.alert("Deck Required", "Please enter or select a deck.");
            return;
        }

        const existingDecks = await getDecksLocal(db);
        const matchedDeck = existingDecks.find(
            (d) => d.title.trim().toLowerCase() === deckTitle.trim().toLowerCase()
        );

        let resolvedDeckId = "";
        if (matchedDeck) {
            resolvedDeckId = matchedDeck.id;
        } else {
            const newDeck = await createDeckLocal(db, deckTitle.trim());
            resolvedDeckId = newDeck.id;
        }

        if (cardType === "Image Occlusion") {
            if (!imageUri) {
                Alert.alert("Image Required", "Please select an image for occlusion.");
                return;
            }
            if (manualBoxes.length === 0) {
                Alert.alert("No Boxes", "Please draw or add at least one occlusion box before saving.");
                return;
            }

            const sharedNoteId = Crypto.randomUUID();

            try {
                if (editingNoteId) {
                    await updateNotePayloadLocal(
                        db,
                        editingNoteId,
                        {
                            imageUri: imageUri,
                            imageWidth: imageDimensions.width,
                            imageHeight: imageDimensions.height,
                            boxes: manualBoxes
                        },
                        selectedTags.join(","),
                        resolvedDeckId
                    );
                    Alert.alert("Success", "Card updated successfully!", [
                        { text: "OK", onPress: () => router.back() }
                    ]);
                } else {
                    for (let i = 0; i < manualBoxes.length; i++) {
                        const cardPayload = {
                            imageUri: imageUri,
                            imageWidth: imageDimensions.width,
                            imageHeight: imageDimensions.height,
                            boxes: manualBoxes
                        };
                        await saveCardLocal(db, {
                            deckId: resolvedDeckId,
                            cardType,
                            activeClozeIndex: i,
                            payload: cardPayload,
                            noteId: sharedNoteId,
                            tags: selectedTags.join(",")
                        });
                    }
                    Alert.alert("Success", "Cards saved successfully!", [
                        { text: "OK", onPress: () => router.back() }
                    ]);
                }
            } catch (error: any) {
                Alert.alert("Error Saving Cards", `Failed to save to database: ${error.message}`);
            }
            return;
        }

        if (cardType === "Cloze Deletion") {
            if (!clozeText.trim()) {
                Alert.alert("Input Required", "Please enter cloze deletion text.");
                return;
            }

            const clozeRegex = /\{\{c(\d+)::/g;
            const uniqueIndices = new Set<number>();
            let match;
            while ((match = clozeRegex.exec(clozeText)) !== null) {
                uniqueIndices.add(parseInt(match[1], 10));
            }

            const indicesArray = Array.from(uniqueIndices);
            if (indicesArray.length === 0) {
                indicesArray.push(1);
            }

            const sharedNoteId = Crypto.randomUUID();

            try {
                if (editingNoteId) {
                    await updateNotePayloadLocal(
                        db,
                        editingNoteId,
                        { text: clozeText.trim() },
                        selectedTags.join(","),
                        resolvedDeckId
                    );
                    Alert.alert("Success", "Card updated successfully!", [
                        { text: "OK", onPress: () => router.back() }
                    ]);
                } else {
                    for (const idx of indicesArray) {
                        const cardPayload = { text: clozeText.trim() };
                        await saveCardLocal(db, {
                            deckId: resolvedDeckId,
                            cardType,
                            activeClozeIndex: idx,
                            payload: cardPayload,
                            noteId: sharedNoteId,
                            tags: selectedTags.join(",")
                        });
                    }
                    Alert.alert("Success", "Cards saved successfully!", [
                        { text: "OK", onPress: () => router.back() }
                    ]);
                }
            } catch (error: any) {
                Alert.alert("Error Saving Cards", `Failed to save to database: ${error.message}`);
            }
            return;
        }

        let payload: any = {};

        if (cardType === "Question and Answer") {
            if (!qnaFront.trim() || !qnaBack.trim()) {
                Alert.alert("Input Required", "Please fill both the Front and Back of the card.");
                return;
            }
            payload = { front: qnaFront.trim(), back: qnaBack.trim() };
        }

        try {
            if (editingNoteId) {
                await updateNotePayloadLocal(db, editingNoteId, payload, selectedTags.join(","), resolvedDeckId);
                Alert.alert("Success", "Card updated successfully!", [
                    { text: "OK", onPress: () => router.back() }
                ]);
            } else {
                await saveCardLocal(db, {
                    deckId: resolvedDeckId,
                    cardType,
                    payload,
                    tags: selectedTags.join(",")
                });

                Alert.alert("Success", "Card saved successfully!", [
                    { text: "OK", onPress: () => router.back() }
                ]);
            }
        } catch (error: any) {
            Alert.alert("Error Saving Card", `Failed to save to database: ${error.message}`);
        }
    };

    const handleSave = async () => {
        if (!deckTitle.trim()) {
            Alert.alert("Deck Required", "Please enter or select a deck.");
            return;
        }

        if (cardType === "Image Occlusion") {
            if (!imageUri) {
                Alert.alert("Image Required", "Please select an image for occlusion.");
                return;
            }
            if (manualBoxes.length === 0) {
                Alert.alert("No Boxes", "Please draw or add at least one occlusion box before saving.");
                return;
            }
            await executeSave();
            return;
        }

        if (cardType === "Cloze Deletion") {
            if (!clozeText.trim()) {
                Alert.alert("Input Required", "Please enter cloze deletion text.");
                return;
            }
        }

        if (cardType === "Question and Answer") {
            if (!qnaFront.trim() || !qnaBack.trim()) {
                Alert.alert("Input Required", "Please fill both the Front and Back of the card.");
                return;
            }
        }

        const front = cardType === "Question and Answer" ? qnaFront : clozeText;
        const back = cardType === "Question and Answer" ? qnaBack : undefined;

        const dupResult = await checkDuplicateCardLocal(db, {
            cardType,
            front,
            back,
            excludeNoteId: editingNoteId
        });

        if (dupResult.isDuplicate) {
            setDuplicateInfo(dupResult);
            let fieldName = t("duplicate.field_content");
            if (dupResult.duplicateFront && !dupResult.duplicateBack) {
                fieldName = t("duplicate.field_front");
            } else if (dupResult.duplicateBack && !dupResult.duplicateFront) {
                fieldName = t("duplicate.field_back");
            }
            const warningMsg = t("duplicate.save_warning_msg")
                .replace("{field}", fieldName)
                .replace("{deck}", dupResult.matchingDeckTitle || "");

            Alert.alert(
                t("duplicate.save_warning_title"),
                warningMsg,
                [
                    { text: t("duplicate.cancel"), style: "cancel" },
                    {
                        text: t("duplicate.save_anyway"),
                        onPress: () => {
                            setDuplicateInfo({ isDuplicate: false, duplicateFront: false, duplicateBack: false });
                            executeSave();
                        }
                    }
                ]
            );
            return;
        }

        setDuplicateInfo({ isDuplicate: false, duplicateFront: false, duplicateBack: false });
        await executeSave();
    };

    const generateQna = async (prompt: string, fileUri: string, fileName: string, fileType: string) => {
        const formData = new FormData();
        formData.append("prompt", prompt);

        if (fileUri && fileUri.trim() !== "") {
            formData.append("file", {
                uri: Platform.OS === "ios" ? fileUri.replace("file://", "") : fileUri,
                name: fileName,
                type: fileType
            } as any);
        }

        setIsAiGenerating(true);
        try {
            const response = await fetch(api_url + "/generate/qna", {
                method: "POST",
                headers: {
                    "Accept": "application/json"
                },
                body: formData
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Server error ${response.status}: ${errText}`);
            }

            const result = await response.json();
            setDuplicateInfo({ isDuplicate: false, duplicateFront: false, duplicateBack: false });
            setQnaFront(result.data.front);
            setQnaBack(result.data.back);
            setInputTrigger((prev) => prev + 1);
        } catch (error: any) {
            console.log("Full Fetch Error:", error.message || error);
            Alert.alert("Generation Failed", error?.message || "Could not generate the card. Please try again.");
        } finally {
            setIsAiGenerating(false);
        }
    }

    const generateCloze = async (prompt: string, fileUri: string, fileName: string, fileType: string) => {
        const formData = new FormData();
        formData.append("prompt", prompt);

        if (fileUri && fileUri.trim() !== "") {
            formData.append("file", {
                uri: Platform.OS === "ios" ? fileUri.replace("file://", "") : fileUri,
                name: fileName,
                type: fileType
            } as any);
        }

        setIsAiGenerating(true);
        try {
            const response = await fetch(api_url + "/generate/cloze", {
                method: "POST",
                headers: {
                    "Accept": "application/json"
                },
                body: formData
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Server error ${response.status}: ${errText}`);
            }

            const result = await response.json();
            setDuplicateInfo({ isDuplicate: false, duplicateFront: false, duplicateBack: false });
            setClozeText(result.data.front);
            setInputTrigger((prev) => prev + 1);
        } catch (error: any) {
            console.log("Full Fetch Error:", error.message || error);
            Alert.alert("Generation Failed", error?.message || "Could not generate the cloze card. Please try again.");
        } finally {
            setIsAiGenerating(false);
        }
    }

    const generateImageOcclusion = async (fileUri: string, fileName: string, fileType: string) => {
        const formData = new FormData();
        if (fileUri && fileUri.trim() !== "") {
            formData.append("file", {
                uri: Platform.OS === "ios" ? fileUri.replace("file://", "") : fileUri,
                name: fileName,
                type: fileType
            } as any);
        } else {
            return;
        }

        setIsAiGenerating(true);
        try {
            const response = await fetch(api_url + "/ocr/paddle", {
                method: "POST",
                headers: {
                    "Accept": "application/json"
                },
                body: formData
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Server error ${response.status}: ${errText}`);
            }

            const result = await response.json();
            console.log("OCR Result data:", JSON.stringify(result, null, 2));
            setImageUri(fileUri);
            if (result.data && result.data.dimensions) {
                setImageDimensions(result.data.dimensions);
            }
            if (result.data && result.data.boxes) {
                setManualBoxes(result.data.boxes);
            }
        } catch (error: any) {
            console.log("Full Fetch Error:", error.message || error);
            Alert.alert("Generation Failed", error?.message || "Could not generate the deck. Please try again.");
        } finally {
            setIsAiGenerating(false);
        }
    }

    const generateWithAI = async (type: CardMode, prompt: string, attachment: any) => {
        if (type === 'Question and Answer') {
            await generateQna(
                prompt,
                attachment?.uri || '',
                attachment?.name || 'file',
                attachment?.type || 'application/octet-stream'
            );
        } else if (type === 'Cloze Deletion') {
            await generateCloze(
                prompt,
                attachment?.uri || '',
                attachment?.name || 'file',
                attachment?.type || 'application/octet-stream'
            );
        } else if (type === 'Image Occlusion') {
            await generateImageOcclusion(
                attachment?.uri || imageUri || '',
                attachment?.name || 'image.jpg',
                attachment?.type || 'image/jpeg'
            );
        }
    }

    const handleAttachmentSelect = async (label: string) => {
        setIsAttachmentMenuVisible(false);

        if (label === 'Photo / Image') {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                quality: 1,
            });

            if (!result.canceled) {
                setAiAttachment({
                    uri: result.assets[0].uri,
                    name: result.assets[0].fileName || 'image.jpg',
                    type: 'image/jpeg'
                });
            }
        } else {
            const result = await DocumentPicker.getDocumentAsync({
                type: label === 'PDF Document' ? 'application/pdf' :
                    label === 'PowerPoint' ? ['application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'] :
                        '*/*',
                copyToCacheDirectory: true
            });

            if (!result.canceled && result.assets && result.assets.length > 0) {
                const file = result.assets[0];
                setAiAttachment({
                    uri: file.uri,
                    name: file.name,
                    type: file.mimeType || 'application/octet-stream'
                });
            }
        }
    };

    const handleAiOk = () => {
        generateWithAI(cardType, aiPrompt, aiAttachment);
        setIsAiModalVisible(false);
        setAiPrompt('');
        setAiAttachment(null);
    };

    const handleToggleTag = (tag: string) => {
        setSelectedTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
        );
    };

    const handleAddCustomTag = async () => {
        if (!newTagInput.trim()) return;
        const cleanTag = newTagInput.trim();
        try {
            await createTagLocal(db, cleanTag);
            const refreshed = await getTagsLocal(db);
            setAvailableTags(refreshed.map((t) => t.name));
            if (!selectedTags.includes(cleanTag)) {
                setSelectedTags((prev) => [...prev, cleanTag]);
            }
            setNewTagInput("");
            setIsAddingTag(false);
        } catch (error) {
            Alert.alert("Error", "Failed to create tag.");
        }
    };

    const handleOpenTagsModal = async () => {
        try {
            const tagsList = await getTagsLocal(db);
            setAvailableTags(tagsList.map((t) => t.name));
            setIsAddingTag(false);
            setNewTagInput("");
            setIsTagsModalVisible(true);
        } catch (error) {
            Alert.alert("Error", "Failed to fetch tags.");
        }
    };

    const handleOpenDeckModal = async () => {
        try {
            const decksList = await getDecksLocal(db);
            setAvailableDecks(decksList);
            setDeckSearchQuery("");
            setIsDeckSearchActive(false);
            setIsCreatingNewDeck(false);
            setNewDeckInput("");
            setIsDeckModalVisible(true);
        } catch (error) {
            Alert.alert("Error", "Failed to fetch decks.");
        }
    };

    const handleCreateNewDeckInModal = async () => {
        if (!newDeckInput.trim()) {
            Alert.alert("Input Required", "Please enter a deck name.");
            return;
        }
        try {
            const created = await createDeckLocal(db, newDeckInput.trim());
            const refreshedDecks = await getDecksLocal(db);
            setAvailableDecks(refreshedDecks);
            setDeckTitle(created.title);
            setNewDeckInput("");
            setIsCreatingNewDeck(false);
            setIsDeckModalVisible(false);
        } catch (error) {
            Alert.alert("Error", "Failed to create new deck.");
        }
    };

    const handleOpenPreview = () => {
        if (cardType === "Question and Answer") {
            if (!qnaFront.trim()) {
                Alert.alert("Content Required", "Please enter a question to preview.");
                return;
            }
        } else if (cardType === "Cloze Deletion") {
            if (!clozeText.trim()) {
                Alert.alert("Content Required", "Please enter cloze text to preview.");
                return;
            }
        } else if (cardType === "Image Occlusion") {
            if (!imageUri) {
                Alert.alert("Image Required", "Please select an image first to preview.");
                return;
            }
        }
        setIsPreviewShowAnswer(false);
        setIsPreviewModalVisible(true);
    };

    const getRawIndex = (raw: string, visibleTarget: number, isEnd: boolean): number => {
        let rawIdx = 0;
        let visibleIdx = 0;

        while (rawIdx < raw.length) {
            if (isEnd && visibleIdx === visibleTarget) {
                return rawIdx;
            }

            const next2 = raw.substring(rawIdx, rawIdx + 2);
            const isDoubleTag = next2 === "**" || next2 === "~~";
            const isSingleTag = !isDoubleTag && "*_`".includes(raw[rawIdx]);

            if (isDoubleTag || isSingleTag) {
                rawIdx += isDoubleTag ? 2 : 1;
                continue;
            }

            if (!isEnd && visibleIdx === visibleTarget) {
                return rawIdx;
            }

            rawIdx++;
            visibleIdx++;
        }

        return rawIdx;
    };

    const handleClozeAction = () => {
        const { start, end } = clozeSelection;
        if (start === end) return;

        let rawStart = getRawIndex(clozeText, start, false);
        let rawEnd = getRawIndex(clozeText, end, true);

        const beforeSelection = clozeText.substring(0, rawStart);
        const afterSelection = clozeText.substring(rawEnd);

        if (beforeSelection.endsWith("**") && afterSelection.startsWith("**")) {
            rawStart -= 2;
            rawEnd += 2;
        } else if ((beforeSelection.endsWith("*") && afterSelection.startsWith("*")) ||
                   (beforeSelection.endsWith("_") && afterSelection.startsWith("_"))) {
            rawStart -= 1;
            rawEnd += 1;
        }

        const clozeRegex = /{{c(\d+)::/g;
        let maxIndex = 0;
        let match;

        while ((match = clozeRegex.exec(clozeText)) !== null) {
            const index = parseInt(match[1], 10);
            if (index > maxIndex) {
                maxIndex = index;
            }
        }

        const nextIndex = maxIndex + 1;
        const before = clozeText.substring(0, rawStart);
        const selected = clozeText.substring(rawStart, rawEnd);
        const after = clozeText.substring(rawEnd);

        setClozeText(`${before}{{c${nextIndex}::${selected}}}${after}`);
        if (duplicateInfo.duplicateFront) {
            setDuplicateInfo((prev) => ({
                ...prev,
                duplicateFront: false,
                isDuplicate: false
            }));
        }
        setInputTrigger((prev) => prev + 1);
    };

    const renderPreview = (text: string) => {
        return (
            <EnrichedMarkdownText
                flavor="github"
                markdown={text}
                markdownStyle={{
                    paragraph: { color: isDark ? "#ffffff" : "#1F2937" },
                    h1: { color: isDark ? "#ffffff" : "#111827" },
                    h2: { color: isDark ? "#ffffff" : "#111827" },
                    h3: { color: isDark ? "#ffffff" : "#111827" },
                    h4: { color: isDark ? "#ffffff" : "#111827" },
                    h5: { color: isDark ? "#ffffff" : "#111827" },
                    h6: { color: isDark ? "#ffffff" : "#111827" },
                    list: { color: isDark ? "#ffffff" : "#1F2937" },
                    strong: { color: isDark ? "#ffffff" : "#111827" },
                    em: { color: isDark ? "#ffffff" : "#1F2937" },
                    code: { color: isDark ? "#ffffff" : "#1F2937" },
                    codeBlock: { color: isDark ? "#ffffff" : "#1F2937" },
                    math: { color: isDark ? "#ffffff" : "#1F2937" },
                    inlineMath: { color: isDark ? "#ffffff" : "#1F2937" }
                }}
            />
        );
    };

    const renderFrontContent = () => {
        if (cardType === "Cloze Deletion") {
            return (
                <View>
                    <EnrichedMarkdownTextInput
                        key={"cloze-" + inputTrigger}
                        multiline
                        style={markdownInputStyle}
                        placeholder="Enter text for cloze deletion..."
                        placeholderTextColor="#9CA3AF"
                        defaultValue={clozeText}
                        onChangeMarkdown={handleClozeChange}
                        onChangeSelection={handleSelectionChange}
                        selectionColor="#1e40af"
                    />
                    <View className="flex-row justify-end mt-2">
                        <TouchableOpacity
                            onPress={handleClozeAction}
                            className="bg-blue-100 dark:bg-blue-900/40 px-4 py-2 rounded-xl flex-row items-center"
                            activeOpacity={0.7}
                        >
                            <MaterialCommunityIcons name="format-color-highlight" size={20} color="#1e40af" />
                            <Text className="text-blue-800 dark:text-blue-300 font-bold ml-2">Cloze</Text>
                        </TouchableOpacity>
                    </View>
                    <View className="mt-4 border-t border-gray-100 dark:border-gray-800 pt-3">
                        <Text className="text-gray-400 dark:text-gray-300 text-xs font-bold uppercase tracking-wider mb-2">Live Preview (Markdown/LaTeX)</Text>
                        {renderPreview(clozeText)}
                    </View>
                </View>
            );
        } else if (cardType === "Question and Answer") {
            return (
                <View>
                    <EnrichedMarkdownTextInput
                        key={"qna-front-" + inputTrigger}
                        multiline
                        style={markdownInputStyle}
                        placeholder="Front of the card..."
                        placeholderTextColor="#9CA3AF"
                        defaultValue={qnaFront}
                        onChangeMarkdown={handleFrontChange}
                        selectionColor="#1e40af"
                    />
                    <View className="mt-4 border-t border-gray-100 dark:border-gray-800 pt-3">
                        <Text className="text-gray-400 dark:text-gray-300 text-xs font-bold uppercase tracking-wider mb-2">Front Preview</Text>
                        {renderPreview(qnaFront)}
                    </View>
                </View>
            );
        } else if (cardType === "Image Occlusion") {
            if (imageUri) {
                return (
                    <View style={{ position: "relative", width: "100%" }}>
                        <SkiaImageOcclusion
                            imageUri={imageUri}
                            imageWidth={imageDimensions.width}
                            imageHeight={imageDimensions.height}
                            boxes={manualBoxes}
                            onBoxesChange={setManualBoxes}
                            selectedBoxId={selectedBoxId}
                            onSelectBox={setSelectedBoxId}
                            isDrawingEnabled={isDrawingMode}
                        />
                        <View className="flex-row flex-wrap justify-between items-center mt-3 bg-gray-50 dark:bg-gray-800/80 p-2.5 rounded-2xl border border-gray-100 dark:border-gray-700 gap-2">
                            <View className="flex-row flex-wrap gap-2 items-center">
                                <TouchableOpacity
                                    onPress={() => setIsDrawingMode(!isDrawingMode)}
                                    className={`flex-row items-center px-3 py-2 rounded-xl ${isDrawingMode ? "bg-blue-600 dark:bg-blue-500" : "bg-gray-200 dark:bg-gray-700"}`}
                                >
                                    <Ionicons name="add" size={18} color={isDrawingMode ? "#fff" : "#4B5563"} />
                                    <Text className={`font-bold text-xs ml-1 ${isDrawingMode ? "text-white" : "text-gray-700 dark:text-gray-200"}`}>
                                        Add Box
                                    </Text>
                                </TouchableOpacity>

                                {selectedBoxId && (
                                    <TouchableOpacity
                                        onPress={() => {
                                            setManualBoxes(manualBoxes.filter((b) => b.id !== selectedBoxId));
                                            setSelectedBoxId(null);
                                        }}
                                        className="flex-row items-center px-3 py-2 bg-red-100 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-xl"
                                    >
                                        <Ionicons name="trash-outline" size={16} color="#ef4444" />
                                        <Text className="text-red-600 dark:text-red-400 font-bold text-xs ml-1">Delete</Text>
                                    </TouchableOpacity>
                                )}
                            </View>

                            <View className="flex-row flex-wrap gap-2 items-center">
                                <TouchableOpacity
                                    onPress={() => {
                                        setManualBoxes([]);
                                        setSelectedBoxId(null);
                                    }}
                                    className="flex-row items-center px-3 py-2 bg-gray-200 dark:bg-gray-700 rounded-xl"
                                >
                                    <Text className="text-gray-700 dark:text-gray-200 font-bold text-xs">Clear All</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={pickImage}
                                    className="flex-row items-center px-3 py-2 bg-gray-200 dark:bg-gray-700 rounded-xl"
                                >
                                    <Ionicons name="image-outline" size={16} color="#4B5563" />
                                    <Text className="text-gray-700 dark:text-gray-200 font-bold text-xs ml-1">Change</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                );
            }

            return (
                <TouchableOpacity
                    onPress={pickImage}
                    className="border-2 border-dashed border-gray-300 rounded-2xl items-center justify-center"
                    style={{ minHeight: 180 }}
                    activeOpacity={0.7}
                >
                    <View className="items-center gap-2 py-10">
                        <Ionicons name="image-outline" size={40} color="#9CA3AF" />
                        <Text className="text-gray-400 text-base">Tap to select an image</Text>
                    </View>
                </TouchableOpacity>
            );
        }
        return null;
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={['bottom', 'left', 'right']}>
            <Stack.Screen
                options={{
                    title: cardId ? 'Edit Card' : 'Create Card',
                    headerRight: () => (
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity onPress={handleOpenPreview}>
                                <Fontisto name="eye" size={22} color={isDark ? "#ffffff" : "black"} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={handleSave}>
                                <Ionicons name="checkmark-sharp" size={24} color={isDark ? "#ffffff" : "black"} />
                            </TouchableOpacity>
                        </View>
                    ),
                }}
            />
            <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false} scrollEnabled={!isDrawingMode && !selectedBoxId}>
                <FormInput
                    label="Deck"
                    value={deckTitle}
                    isDropdown
                    onPress={handleOpenDeckModal}
                    placeholder="Select deck"
                />

                <FormInput
                    label="Type"
                    value={cardType}
                    isDropdown
                    onPress={() => setIsTypeModalVisible(true)}
                />

                <FormInput
                    label="Tags"
                    value={selectedTags.join(", ")}
                    isDropdown
                    onPress={handleOpenTagsModal}
                    placeholder="Select tags"
                />

                <TouchableOpacity
                    className="bg-blue-800 flex-row items-center justify-center py-4 rounded-2xl mt-2 mb-6"
                    activeOpacity={0.85}
                    disabled={isAiGenerating}
                    onPress={() => {
                        if (cardType === "Image Occlusion") {
                            if (!imageUri) {
                                Alert.alert("Image Required", "Please select an image for occlusion first.");
                                return;
                            }
                            generateImageOcclusion(imageUri, "image.jpg", "image/jpeg");
                        } else {
                            setIsAiModalVisible(true);
                        }
                    }}
                >
                    {isAiGenerating ? (
                        <ActivityIndicator size="small" color="white" />
                    ) : (
                        <>
                            <Ionicons name="sparkles" size={22} color="white" />
                            <Text className="text-white font-bold ml-2 text-base">Generate With AI</Text>
                        </>
                    )}
                </TouchableOpacity>

                {duplicateInfo.isDuplicate && (
                    <View className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-2xl p-4 mb-4 flex-row items-start gap-3">
                        <Ionicons name="warning-outline" size={22} color="#d97706" style={{ marginTop: 2 }} />
                        <View className="flex-1">
                            <Text className="text-amber-900 dark:text-amber-200 font-bold text-base">
                                {duplicateInfo.duplicateFront && duplicateInfo.duplicateBack
                                    ? t("duplicate.duplicate_card")
                                    : duplicateInfo.duplicateFront
                                    ? t("duplicate.duplicate_front")
                                    : t("duplicate.duplicate_back")}
                            </Text>
                            <Text className="text-amber-800 dark:text-amber-300 text-sm mt-0.5">
                                {duplicateInfo.duplicateFront && duplicateInfo.duplicateBack
                                    ? t("duplicate.duplicate_both_desc").replace("{deck}", duplicateInfo.matchingDeckTitle || "")
                                    : duplicateInfo.duplicateFront
                                    ? t("duplicate.duplicate_front_desc").replace("{deck}", duplicateInfo.matchingDeckTitle || "")
                                    : t("duplicate.duplicate_back_desc").replace("{deck}", duplicateInfo.matchingDeckTitle || "")}
                            </Text>
                        </View>
                    </View>
                )}

                <View
                    className={`bg-white dark:bg-slate-900 rounded-2xl mb-4 overflow-hidden border-2 ${
                        duplicateInfo.duplicateFront ? "border-amber-500 dark:border-amber-500" : "border-transparent"
                    }`}
                    style={styles.card}
                >
                    <TouchableOpacity
                        onPress={() => setIsFrontExpanded(!isFrontExpanded)}
                        className="flex-row justify-between items-center px-5 py-4"
                        activeOpacity={0.7}
                    >
                        <View className="flex-row items-center gap-2">
                            <Text className="text-blue-900 dark:text-blue-200 text-lg font-bold">
                                {cardType === "Image Occlusion" ? "Front (Image)" : "Front"}
                            </Text>
                            {duplicateInfo.duplicateFront && (
                                <View className="bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded-full flex-row items-center gap-1 border border-amber-300 dark:border-amber-700">
                                    <Ionicons name="warning" size={13} color="#d97706" />
                                    <Text className="text-amber-800 dark:text-amber-200 text-xs font-semibold">
                                        {t("duplicate.duplicate_badge_front")}
                                    </Text>
                                </View>
                            )}
                        </View>
                        <View className="flex-row items-center gap-3">
                            {cardType === "Image Occlusion" && imageUri && (
                                <TouchableOpacity
                                    onPress={pickImage}
                                    className="bg-blue-100 p-2 rounded-lg"
                                >
                                    <Ionicons name="image-outline" size={18} color="#1e40af" />
                                </TouchableOpacity>
                            )}
                            <Entypo
                                name={isFrontExpanded ? "chevron-up" : "chevron-down"}
                                size={22}
                                color="#1e3a8a"
                            />
                        </View>
                    </TouchableOpacity>
                    {isFrontExpanded && (
                        <View className="px-5 pb-5">
                            {renderFrontContent()}
                        </View>
                    )}
                </View>

                {cardType === "Question and Answer" && (
                    <View
                        className={`bg-white dark:bg-slate-900 rounded-2xl mb-10 overflow-hidden border-2 ${
                            duplicateInfo.duplicateBack ? "border-amber-500 dark:border-amber-500" : "border-transparent"
                        }`}
                        style={styles.card}
                    >
                        <TouchableOpacity
                            onPress={() => setIsBackExpanded(!isBackExpanded)}
                            className="flex-row justify-between items-center px-5 py-4"
                            activeOpacity={0.7}
                        >
                            <View className="flex-row items-center gap-2">
                                <Text className="text-blue-900 dark:text-blue-200 text-lg font-bold">Back</Text>
                                {duplicateInfo.duplicateBack && (
                                    <View className="bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded-full flex-row items-center gap-1 border border-amber-300 dark:border-amber-700">
                                        <Ionicons name="warning" size={13} color="#d97706" />
                                        <Text className="text-amber-800 dark:text-amber-200 text-xs font-semibold">
                                            {t("duplicate.duplicate_badge_back")}
                                        </Text>
                                    </View>
                                )}
                            </View>
                            <Entypo
                                name={isBackExpanded ? "chevron-up" : "chevron-down"}
                                size={22}
                                color="#1e3a8a"
                            />
                        </TouchableOpacity>
                        {isBackExpanded && (
                            <View className="px-5 pb-5">
                                <EnrichedMarkdownTextInput
                                    key={"qna-back-" + inputTrigger}
                                    multiline
                                    style={markdownInputStyle}
                                    placeholder="Enter answer..."
                                    placeholderTextColor="#9CA3AF"
                                    defaultValue={qnaBack}
                                    onChangeMarkdown={handleBackChange}
                                    selectionColor="#1e40af"
                                />
                                <View className="mt-4 border-t border-gray-100 dark:border-gray-800 pt-3">
                                    <Text className="text-gray-400 dark:text-gray-300 text-xs font-bold uppercase tracking-wider mb-2">Back Preview</Text>
                                    {renderPreview(qnaBack)}
                                </View>
                            </View>
                        )}
                    </View>
                )}

                <View className="h-8" />
            </ScrollView>

            {/* Select Card Type Modal */}
            <Modal visible={isTypeModalVisible} transparent animationType="slide">
                <TouchableOpacity
                    style={styles.backdrop}
                    activeOpacity={1}
                    onPress={() => setIsTypeModalVisible(false)}
                />
                <View className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-900 rounded-t-3xl px-6 pt-4 pb-10">
                    <View className="w-10 h-1 bg-gray-300 dark:bg-gray-700 rounded-full self-center mb-5" />
                    <Text className="text-blue-900 dark:text-blue-200 text-lg font-bold mb-4">Select Type</Text>
                    {CARD_TYPES.map((type) => (
                        <TouchableOpacity
                            key={type}
                            onPress={() => {
                                setCardType(type);
                                setDuplicateInfo({ isDuplicate: false, duplicateFront: false, duplicateBack: false });
                                setIsTypeModalVisible(false);
                            }}
                            className={`flex-row items-center justify-between px-4 py-4 rounded-xl mb-2 ${
                                cardType === type
                                    ? "bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800"
                                    : "bg-gray-50 dark:bg-gray-800"
                            }`}
                            activeOpacity={0.7}
                        >
                            <Text className={`text-base font-semibold ${cardType === type ? "text-blue-800 dark:text-blue-300" : "text-gray-700 dark:text-gray-200"}`}>
                                {type}
                            </Text>
                            {cardType === type && (
                                <Ionicons name="checkmark-circle" size={22} color="#1d4ed8" />
                            )}
                        </TouchableOpacity>
                    ))}
                </View>
            </Modal>

            {/* AI Generator Modal */}
            <Modal visible={isAiModalVisible} transparent animationType="fade">
                <View style={styles.backdrop} className="justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 w-full rounded-3xl p-6 border border-transparent dark:border-gray-800">
                        <Text className="text-blue-900 dark:text-blue-200 text-xl font-bold mb-5">Generate With AI</Text>

                        <View className="bg-gray-100 dark:bg-gray-800 rounded-2xl px-4 py-3 flex-row items-end gap-3">
                            <TextInput
                                className="flex-1 text-base text-gray-800 dark:text-gray-100 max-h-32"
                                placeholder="Enter a prompt..."
                                placeholderTextColor="#9CA3AF"
                                value={aiPrompt}
                                onChangeText={setAiPrompt}
                                multiline
                                textAlignVertical="top"
                            />
                            <TouchableOpacity
                                onPress={() => setIsAttachmentMenuVisible(true)}
                                className="pb-0.5 relative"
                            >
                                <Ionicons name="attach" size={24} color={aiAttachment ? "#3b82f6" : "#6B7280"} />
                                {aiAttachment && (
                                    <View className="absolute -top-1 -right-1 bg-blue-600 w-3 h-3 rounded-full border-2 border-white dark:border-gray-900" />
                                )}
                            </TouchableOpacity>
                        </View>

                        {aiAttachment && (
                            <View className="mt-2 flex-row items-center bg-blue-50 dark:bg-blue-950/50 px-3 py-2 rounded-xl border border-blue-100 dark:border-blue-900">
                                <Ionicons
                                    name={isPowerPointFile(aiAttachment.name, aiAttachment.type) ? "easel" : "document-outline"}
                                    size={16}
                                    color="#3b82f6"
                                />
                                <Text className="text-blue-800 dark:text-blue-300 text-xs ml-2 flex-1" numberOfLines={1}>
                                    {aiAttachment.name}
                                </Text>
                                <TouchableOpacity onPress={() => setAiAttachment(null)}>
                                    <Ionicons name="close-circle" size={18} color="#3b82f6" />
                                </TouchableOpacity>
                            </View>
                        )}

                        <View className="flex-row justify-end gap-3 mt-6">
                            <TouchableOpacity
                                onPress={() => {
                                    setIsAiModalVisible(false);
                                    setAiPrompt("");
                                }}
                                className="px-5 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800"
                                activeOpacity={0.7}
                            >
                                <Text className="text-gray-700 dark:text-gray-300 font-semibold">Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handleAiOk}
                                className="px-6 py-2.5 rounded-xl bg-blue-800 dark:bg-blue-600"
                                activeOpacity={0.85}
                            >
                                <Text className="text-white font-semibold">OK</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* AI Attachment Modal */}
            <Modal visible={isAttachmentMenuVisible} transparent animationType="slide">
                <TouchableOpacity
                    style={styles.backdrop}
                    activeOpacity={1}
                    onPress={() => setIsAttachmentMenuVisible(false)}
                />
                <View className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-900 rounded-t-3xl px-6 pt-4 pb-10">
                    <View className="w-10 h-1 bg-gray-300 dark:bg-gray-700 rounded-full self-center mb-5" />
                    <Text className="text-blue-900 dark:text-blue-200 text-lg font-bold mb-4">Add Attachment</Text>
                    {ATTACHMENT_OPTIONS.map((opt) => (
                        <TouchableOpacity
                            key={opt.label}
                            onPress={() => handleAttachmentSelect(opt.label)}
                            className="flex-row items-center gap-4 px-4 py-4 rounded-xl mb-2 bg-gray-50 dark:bg-gray-800"
                            activeOpacity={0.7}
                        >
                            <View className="bg-blue-100 dark:bg-blue-950/60 p-2 rounded-lg">
                                <Ionicons name={opt.icon} size={20} color={isDark ? "#60a5fa" : "#1d4ed8"} />
                            </View>
                            <Text className="text-base text-gray-700 dark:text-gray-200 font-medium">{opt.label}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </Modal>
            {/* Card Preview Modal */}
            <Modal
                visible={isPreviewModalVisible}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsPreviewModalVisible(false)}
            >
                <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
                    <View className="px-6 py-4 flex-row justify-between items-center bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
                        <Text className="text-gray-900 dark:text-white text-lg font-black uppercase tracking-wider">
                            Card Preview
                        </Text>
                        <TouchableOpacity onPress={() => setIsPreviewModalVisible(false)} className="p-1">
                            <Ionicons name="close" size={26} color={isDark ? "#f8fafc" : "#1e293b"} />
                        </TouchableOpacity>
                    </View>

                    <View className="flex-1 px-6 pt-6 pb-24 justify-center">
                        <View className="bg-white dark:bg-gray-900 rounded-3xl p-6 border border-gray-100 dark:border-gray-800 flex-1 justify-center items-center">
                            {cardType === "Question and Answer" && (
                                <ScrollView className="flex-1 w-full" contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}>
                                    <QnaCardView
                                        payload={{ front: qnaFront, back: qnaBack }}
                                        showAnswer={isPreviewShowAnswer}
                                    />
                                </ScrollView>
                            )}

                            {cardType === "Cloze Deletion" && (
                                <ScrollView className="flex-1 w-full" contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}>
                                    <ClozeCardView
                                        payload={{ text: clozeText }}
                                        activeIdx={1}
                                        showAnswer={isPreviewShowAnswer}
                                    />
                                </ScrollView>
                            )}

                            {cardType === "Image Occlusion" && imageUri && (
                                <ImageOcclusionCardView
                                    payload={{
                                        imageUri: imageUri,
                                        imageWidth: imageDimensions.width,
                                        imageHeight: imageDimensions.height,
                                        boxes: manualBoxes
                                    }}
                                    activeIdx={0}
                                    showAnswer={isPreviewShowAnswer}
                                />
                            )}

                            {!isPreviewShowAnswer && (
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => setIsPreviewShowAnswer(true)}
                                    className="bg-[#98FDFF] dark:bg-cyan-500 border border-[#68e0e2] dark:border-cyan-400 px-10 py-4 rounded-full mt-6 items-center justify-center"
                                >
                                    <Text className="text-blue-950 font-black text-base uppercase tracking-wider">
                                        Show Answer
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                </SafeAreaView>
            </Modal>
            {/* Deck Selection Modal */}
            <Modal
                visible={isDeckModalVisible}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsDeckModalVisible(false)}
            >
                <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
                    <View className="px-6 py-4 flex-row justify-between items-center bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
                        <Text className="text-gray-900 dark:text-white text-lg font-black uppercase tracking-wider">
                            Select Deck
                        </Text>
                        <View className="flex-row items-center gap-3">
                            <TouchableOpacity onPress={() => setIsDeckSearchActive(!isDeckSearchActive)}>
                                <Ionicons name="search-outline" size={22} color={isDark ? "#94a3b8" : "#1e293b"} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setIsCreatingNewDeck(!isCreatingNewDeck)}>
                                <Ionicons name="add" size={26} color={isDark ? "#94a3b8" : "#1e293b"} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setIsDeckModalVisible(false)} className="p-1">
                                <Ionicons name="close" size={26} color={isDark ? "#f8fafc" : "#1e293b"} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-1 px-6 pt-4">
                        {isDeckSearchActive && (
                            <View className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 mb-4 flex-row items-center shadow-xs">
                                <Ionicons name="search" size={18} color="#64748b" />
                                <TextInput
                                    className="flex-1 ml-2 text-sm text-gray-900 dark:text-gray-100"
                                    placeholder="Search decks..."
                                    placeholderTextColor="#94a3b8"
                                    value={deckSearchQuery}
                                    onChangeText={setDeckSearchQuery}
                                    autoFocus
                                />
                                {deckSearchQuery.length > 0 && (
                                    <TouchableOpacity onPress={() => setDeckSearchQuery("")}>
                                        <Ionicons name="close-circle" size={18} color="#94a3b8" />
                                    </TouchableOpacity>
                                )}
                            </View>
                        )}

                        {isCreatingNewDeck && (
                            <View className="bg-white dark:bg-gray-900 border border-blue-200 dark:border-blue-900 p-4 rounded-2xl mb-4 shadow-xs">
                                <Text className="text-blue-900 dark:text-blue-200 text-xs font-bold uppercase mb-2">New Deck Name</Text>
                                <View className="flex-row gap-2">
                                    <TextInput
                                        className="flex-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
                                        placeholder="Enter deck name..."
                                        placeholderTextColor="#94a3b8"
                                        value={newDeckInput}
                                        onChangeText={setNewDeckInput}
                                        autoFocus
                                    />
                                    <TouchableOpacity onPress={handleCreateNewDeckInModal} className="bg-blue-800 dark:bg-blue-600 px-4 py-2 rounded-xl justify-center">
                                        <Text className="text-white font-bold text-xs">Create</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
                            {availableDecks
                                .filter((d) => d.title.toLowerCase().includes(deckSearchQuery.toLowerCase()))
                                .map((item) => {
                                    const isSelected = item.title === deckTitle;
                                    return (
                                        <TouchableOpacity
                                            key={item.id}
                                            onPress={() => {
                                                setDeckTitle(item.title);
                                                setIsDeckModalVisible(false);
                                            }}
                                            className={`p-4 rounded-2xl mb-3 flex-row justify-between items-center border ${
                                                isSelected
                                                    ? "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800"
                                                    : "bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800"
                                            }`}
                                        >
                                            <Text className={`text-base font-bold ${isSelected ? "text-blue-900 dark:text-blue-200" : "text-gray-900 dark:text-gray-100"}`}>
                                                {item.title}
                                            </Text>
                                            {isSelected && (
                                                <Ionicons name="checkmark-circle" size={22} color="#1e40af" />
                                            )}
                                        </TouchableOpacity>
                                    );
                                })}
                        </ScrollView>
                    </View>
                </SafeAreaView>
            </Modal>
            {/* Tags Selection Modal */}
            <Modal
                visible={isTagsModalVisible}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsTagsModalVisible(false)}
            >
                <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
                    <View className="px-6 py-4 flex-row justify-between items-center bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
                        <Text className="text-gray-900 dark:text-white text-lg font-black uppercase tracking-wider">
                            Select Tags
                        </Text>
                        <View className="flex-row items-center gap-3">
                            <TouchableOpacity onPress={() => setIsAddingTag(!isAddingTag)}>
                                <Ionicons name="add" size={26} color={isDark ? "#94a3b8" : "#1e293b"} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setIsTagsModalVisible(false)} className="p-1">
                                <Ionicons name="close" size={26} color={isDark ? "#f8fafc" : "#1e293b"} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-1 px-6 pt-4">
                        {isAddingTag && (
                            <View className="bg-white dark:bg-gray-900 border border-blue-200 dark:border-blue-900 p-4 rounded-2xl mb-4 shadow-xs">
                                <Text className="text-blue-900 dark:text-blue-200 text-xs font-bold uppercase mb-2">New Tag Name</Text>
                                <View className="flex-row gap-2">
                                    <TextInput
                                        className="flex-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
                                        placeholder="Enter tag name..."
                                        placeholderTextColor="#94a3b8"
                                        value={newTagInput}
                                        onChangeText={setNewTagInput}
                                        autoFocus
                                    />
                                    <TouchableOpacity onPress={handleAddCustomTag} className="bg-blue-800 dark:bg-blue-600 px-4 py-2 rounded-xl justify-center">
                                        <Text className="text-white font-bold text-xs">Add</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
                            {availableTags.length === 0 ? (
                                <View className="py-12 items-center justify-center bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800">
                                    <Text className="text-gray-400 text-sm font-medium">No tags created yet. Tap + to add a tag.</Text>
                                </View>
                            ) : (
                                availableTags.map((tag) => {
                                    const isChecked = selectedTags.includes(tag);
                                    return (
                                        <TouchableOpacity
                                            key={tag}
                                            onPress={() => handleToggleTag(tag)}
                                            className={`p-4 rounded-2xl mb-3 flex-row justify-between items-center border ${
                                                isChecked
                                                    ? "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800"
                                                    : "bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800"
                                            }`}
                                        >
                                            <Text className={`text-base font-bold ${isChecked ? "text-blue-900 dark:text-blue-200" : "text-gray-900 dark:text-gray-100"}`}>
                                                {tag}
                                            </Text>
                                            <Ionicons
                                                name={isChecked ? "checkbox" : "square-outline"}
                                                size={22}
                                                color={isChecked ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                                            />
                                        </TouchableOpacity>
                                    );
                                })
                            )}
                        </ScrollView>
                    </View>
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F9FAFB' },
    card: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
        elevation: 2,
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.45)',
    },
    textInput: {
        minHeight: 120,
        backgroundColor: "#F3F4F6",
        padding: 12,
        borderRadius: 12,
        width: "100%",
        fontSize: 16,
        color: "#1F2937",
    },
});

export default CreateCardPage;