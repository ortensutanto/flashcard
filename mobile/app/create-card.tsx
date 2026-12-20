import { saveCardLocal, getCardByIdLocal, updateNotePayloadLocal, checkDuplicateCardLocal, DuplicateCheckResult } from "@/db/helpers/cards";
import { useAppSettings } from "@/db/helpers/app-settings-context";
import { getDecksLocal, createDeckLocal } from "@/db/helpers/decks";
import { getTagsLocal, createTagLocal } from "@/db/helpers/tags";
import { Stack, useLocalSearchParams, router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as Crypto from "expo-crypto";
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState, useMemo, useRef } from "react";
import {
    View, Text, TextInput, TouchableOpacity, ScrollView,
    Modal, StyleSheet, Platform, Alert, ActivityIndicator, FlatList,
    Keyboard, Dimensions
} from "react-native";
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from "react-native-reanimated";
import { useColorScheme } from "nativewind";
import { EnrichedMarkdownText } from 'react-native-enriched-markdown';
import MarkdownTextInput from '@/components/MarkdownTextInput';
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SafeAreaView } from "react-native-safe-area-context";
import FormInput from "@/components/form-input";
import SkiaImageOcclusion from "@/components/SkiaImageOcclusion";
import { SpotlightOverlay, SpotlightStepItem } from "@/components/SpotlightOverlay";
import { DeckCreatedModal } from "@/components/DeckCreatedModal";
import ConfirmModal from "@/components/ConfirmModal";
import { QnaCardView, ClozeCardView, ImageOcclusionCardView } from "@/components/CardViewers";
import { OcclusionBox } from "../types";
import { API_URL } from "../constants/api";
import {
    clearCreateCardDraft,
    convertPickedAssetToPersistentImage,
    loadCreateCardDraft,
    normalizeImageUri,
    saveCreateCardDraft,
    scaleOcclusionBoxes
} from "../utils/imageOcclusion";

const api_url = API_URL;

type CardMode = "Question and Answer" | "Cloze Deletion" | "Image Occlusion";

const CARD_TYPES: CardMode[] = ["Question and Answer", "Cloze Deletion", "Image Occlusion"];

// Gemini and OCR can be slow; give up rather than spin forever.
const AI_TIMEOUT_MS = 120000;

class AiServerError extends Error {
    status: number;
    constructor(status: number) {
        super(`Server error ${status}`);
        this.status = status;
    }
}

const ATTACHMENT_OPTIONS = [
    { label: "Photo / Image", icon: "image" as const },
    { label: "PDF Document", icon: "description" as const },
    { label: "PowerPoint", icon: "slideshow" as const },
    { label: "File / Other", icon: "attach-file" as const },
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

import { palette, getMarkdownThemeStyle } from "@/constants/theme";

const CreateCardPage = () => {
    const db = useSQLiteContext();
    const { settings, loading: settingsLoading, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const canvasBg = palette.canvas[mode];
    const controlFill = palette.control.fill[mode];
    const controlFillRaise = palette.control.fillRaise[mode];
    const controlFillSelected = palette.control.fillSelected[mode];
    const controlShadow = palette.control.shadow[mode];
    const controlRadius = palette.control.radius;
    const primaryText = palette.text.primary[mode];
    const secondaryText = palette.text.secondary[mode];
    const mutedText = palette.text.muted[mode];
    const hairline = palette.border[mode];
    const dangerColor = palette.danger[mode];
    const warningColor = palette.warning[mode];
    // Deck and screen titles share the client-pinned C9DDBB.
    const deckTitleColor = palette.primary.brightDark;
    const highlightColor = isDark ? palette.primary.dark : palette.primary.default;
    const highlightInk = isDark ? palette.primary.inkDark : palette.primary.ink;
    const { deckId, cardId, tutorial } = useLocalSearchParams<{ deckId: string; cardId: string; tutorial?: string }>();
    const [deckTitle, setDeckTitle] = useState('');
    const [selectedDeckId, setSelectedDeckId] = useState(deckId || '');

const markdownInputStyle = useMemo(() => ({
        minHeight: 120,
        width: "100%" as const,
        padding: 0,
        fontSize: 17,
        lineHeight: 25,
        color: primaryText,
    }), [primaryText]);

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

const [qnaFront, setQnaFront] = useState('');
    const [qnaBack, setQnaBack] = useState('');
    const [aiCardCount, setAiCardCount] = useState(1);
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
    const [imageUploadUri, setImageUploadUri] = useState<string | null>(null);
    const draftHydratedRef = useRef(false);
    const [imageFileName, setImageFileName] = useState('');
    const [imageFileType, setImageFileType] = useState('');
    const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
    const [polygons, setPolygons] = useState<string[]>([]);
    const [clozeCount, setClozeCount] = useState(1);

const [isFrontExpanded, setIsFrontExpanded] = useState(true);
    const [isBackExpanded, setIsBackExpanded] = useState(true);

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

const [newDeckInput, setNewDeckInput] = useState("");

const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [isTagsModalVisible, setIsTagsModalVisible] = useState(false);
    const [availableTags, setAvailableTags] = useState<string[]>([]);
    const [newTagInput, setNewTagInput] = useState("");

const aiAbortRef = useRef<AbortController | null>(null);
    const aiCancelledRef = useRef(false);

    const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
    const [isClearAllConfirmVisible, setIsClearAllConfirmVisible] = useState(false);
    const [manualBoxes, setManualBoxes] = useState<OcclusionBox[]>([]);
    const [isDrawingMode, setIsDrawingMode] = useState(false);
    const [imageZoom, setImageZoom] = useState(1);
    const [showOcclusionTip, setShowOcclusionTip] = useState(true);
    const [inputTrigger, setInputTrigger] = useState(0);

    // Keyboard avoidance: keep focused input visible above the keyboard.
    const scrollRef = useRef<ScrollView>(null);
    const scrollOffsetRef = useRef(0);
    const [isCreateTutorialVisible, setIsCreateTutorialVisible] = useState(false);
    const hasAutoOpenedCreateTutorialRef = useRef(false);
    const [createdDeckPopupTitle, setCreatedDeckPopupTitle] = useState<string | null>(null);
    const createTutorialTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const createdDeckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const deckSectionRef = useRef<View>(null);
    const typeSectionRef = useRef<View>(null);
    const aiButtonRef = useRef<View>(null);
    const frontCardRef = useRef<View>(null);
    const headerActionsRef = useRef<View>(null);
    const [keyboardHeight, setKeyboardHeight] = useState(0);

    React.useEffect(() => {
        return () => {
            if (createTutorialTimerRef.current) {
                clearTimeout(createTutorialTimerRef.current);
            }
            if (createdDeckTimerRef.current) {
                clearTimeout(createdDeckTimerRef.current);
            }
        };
    }, []);

    React.useEffect(() => {
        if (
            !settingsLoading &&
            !cardId &&
            !hasAutoOpenedCreateTutorialRef.current &&
            (tutorial === "1" || !settings.hasSeenCreateCardTutorial)
        ) {
            hasAutoOpenedCreateTutorialRef.current = true;
            Keyboard.dismiss();
            scrollRef.current?.scrollTo({ y: 0, animated: false });
            const timer = setTimeout(() => {
                setIsCreateTutorialVisible(true);
            }, 250);
            return () => clearTimeout(timer);
        }
    }, [settingsLoading, cardId, tutorial, settings.hasSeenCreateCardTutorial]);

    const openCreateTutorial = () => {
        Keyboard.dismiss();
        if (createTutorialTimerRef.current) {
            clearTimeout(createTutorialTimerRef.current);
        }
        scrollRef.current?.scrollTo({ y: 0, animated: false });
        createTutorialTimerRef.current = setTimeout(() => {
            setIsCreateTutorialVisible(true);
        }, 80);
    };

    const closeCreateTutorial = () => {
        setIsCreateTutorialVisible(false);
        if (!settings.hasSeenCreateCardTutorial) {
            updateSettings({ hasSeenCreateCardTutorial: true });
        }
    };

    const handleCreateTutorialStepChange = (stepIdx: number) => {
        if (stepIdx === 3) {
            scrollRef.current?.scrollTo({ y: 220, animated: true });
        } else if (stepIdx <= 2) {
            scrollRef.current?.scrollTo({ y: 0, animated: true });
        }
    };

    const createTutorialSteps = useMemo<SpotlightStepItem[]>(
        () => [
            {
                id: "deck",
                targetRef: deckSectionRef,
                padding: 0,
                radius: 5,
                settleDelay: 420,
                icon: "folder-open",
                title: t("create_card_tutorial.step1_title"),
                description: t("create_card_tutorial.step1_desc")
            },
            {
                id: "type",
                targetRef: typeSectionRef,
                padding: 0,
                radius: 5,
                settleDelay: 420,
                icon: "layers",
                title: t("create_card_tutorial.step2_title"),
                description: t("create_card_tutorial.step2_desc"),
                chips: [
                    { icon: "help-outline", label: t("create_card_tutorial.step2_chip_qa") },
                    { icon: "text-fields", label: t("create_card_tutorial.step2_chip_cloze") },
                    { icon: "image", label: t("create_card_tutorial.step2_chip_image") }
                ]
            },
            {
                id: "ai",
                targetRef: aiButtonRef,
                padding: 0,
                radius: 5,
                settleDelay: 420,
                icon: "auto-awesome",
                title: t("create_card_tutorial.step3_title"),
                description: t("create_card_tutorial.step3_desc")
            },
            {
                id: "front",
                targetRef: frontCardRef,
                padding: 0,
                radius: 5,
                settleDelay: 420,
                icon: "edit",
                title: t("create_card_tutorial.step4_title"),
                description: t("create_card_tutorial.step4_desc")
            },
            {
                id: "save",
                targetRef: headerActionsRef,
                padding: 0,
                radius: 5,
                icon: "done-all",
                title: t("create_card_tutorial.step5_title"),
                description: t("create_card_tutorial.step5_desc")
            }
        ],
        [t]
    );

    React.useEffect(() => {
        const showName = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
        const hideName = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
        const show = Keyboard.addListener(showName, (e) => setKeyboardHeight(e.endCoordinates.height));
        const hide = Keyboard.addListener(hideName, () => setKeyboardHeight(0));
        return () => {
            show.remove();
            hide.remove();
        };
    }, []);

    // Edge-to-edge is already on (app.json android.edgeToEdgeEnabled), so passing
    // isNavigationBarTranslucentAndroid only makes Reanimated warn that it is ignored.
    const animatedKeyboard = useAnimatedKeyboard();
    const keyboardAvoidStyle = useAnimatedStyle(() => ({
        paddingBottom: animatedKeyboard.height.value
    }));

    const keyboardHeightRef = useRef(0);
    React.useEffect(() => {
        keyboardHeightRef.current = keyboardHeight;
    }, [keyboardHeight]);

    const scrollRetryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const focusedInputRef = useRef<View | null>(null);

    const measureAndScrollInput = (ref: View) => {
        const scroll = scrollRef.current;
        if (!scroll) return;
        if (Platform.OS === "web" || typeof ref.measureInWindow !== "function") return;
        ref.measureInWindow((_x, y, _width, height) => {
            const winHeight = Dimensions.get("window").height;
            const visibleBottom = winHeight - keyboardHeightRef.current;
            const inputBottom = y + height;
            if (inputBottom > visibleBottom) {
                scroll.scrollTo({
                    y: scrollOffsetRef.current + (inputBottom - visibleBottom) + 24,
                    animated: true
                });
            }
        });
    };

    const scrollToInput = (ref: View | null) => {
        if (!ref) return;
        focusedInputRef.current = ref;

        measureAndScrollInput(ref);
        if (scrollRetryRef.current) clearTimeout(scrollRetryRef.current);
        scrollRetryRef.current = setTimeout(() => {
            if (focusedInputRef.current) measureAndScrollInput(focusedInputRef.current);
        }, 350);
    };

    React.useEffect(() => {
        if (keyboardHeight <= 0 || !focusedInputRef.current) return;
        const timer = setTimeout(() => {
            if (focusedInputRef.current) measureAndScrollInput(focusedInputRef.current);
        }, 50);
        return () => clearTimeout(timer);
    }, [keyboardHeight]);

    React.useEffect(() => {
        return () => {
            if (scrollRetryRef.current) clearTimeout(scrollRetryRef.current);
        };
    }, []);

    const frontInputWrapRef = useRef<View>(null);

    React.useEffect(() => {
        if (cardId || Platform.OS !== "web") {
            draftHydratedRef.current = true;
            return;
        }
        const draft = loadCreateCardDraft();
        if (draft) {
            if (draft.cardType) setCardType(draft.cardType);
            if (!deckId && draft.deckTitle) setDeckTitle(draft.deckTitle);
            if (draft.qnaFront) setQnaFront(draft.qnaFront);
            if (draft.qnaBack) setQnaBack(draft.qnaBack);
            if (draft.clozeText) setClozeText(draft.clozeText);
            if (Array.isArray(draft.selectedTags)) setSelectedTags(draft.selectedTags);
            if (draft.imageUri) {
                const normDraftUri = normalizeImageUri(draft.imageUri);
                setImageUri(normDraftUri || null);
                setImageUploadUri(normDraftUri || null);
            }
            if (draft.imageFileName) setImageFileName(draft.imageFileName);
            if (draft.imageFileType) setImageFileType(draft.imageFileType);
            if (draft.imageDimensions && draft.imageDimensions.width > 0 && draft.imageDimensions.height > 0) {
                setImageDimensions(draft.imageDimensions);
            }
            if (Array.isArray(draft.manualBoxes)) setManualBoxes(draft.manualBoxes);
            setInputTrigger((prev) => prev + 1);
        }
        draftHydratedRef.current = true;
    }, [cardId, deckId]);

    React.useEffect(() => {
        if (cardId || Platform.OS !== "web" || !draftHydratedRef.current) return;
        const timer = setTimeout(() => {
            saveCreateCardDraft({
                cardType,
                deckTitle,
                qnaFront,
                qnaBack,
                clozeText,
                selectedTags,
                imageUri,
                imageFileName,
                imageFileType,
                imageDimensions,
                manualBoxes
            });
        }, 150);
        return () => clearTimeout(timer);
    }, [
        cardId,
        cardType,
        deckTitle,
        qnaFront,
        qnaBack,
        clozeText,
        selectedTags,
        imageUri,
        imageFileName,
        imageFileType,
        imageDimensions,
        manualBoxes
    ]);
    const backInputWrapRef = useRef<View>(null);

React.useEffect(() => {
        if (!cardId) return;
        let cancelled = false;
        (async () => {
            try {
                const card = await getCardByIdLocal(db, cardId);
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
                    const normCardImageUri = normalizeImageUri(p.imageUri || p.ocrImage);
                    setImageUri(normCardImageUri || null);
                    setImageUploadUri(normCardImageUri || null);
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
            quality: 0.75,
            base64: Platform.OS !== "web",
        });
        if (!result.canceled) {
            const persistentImg = await convertPickedAssetToPersistentImage(result.assets[0]);
            setImageUri(persistentImg.uri);
            setImageUploadUri(Platform.OS === "web" ? persistentImg.uri : result.assets[0].uri);
            setManualBoxes([]);
            setSelectedBoxId(null);
            setImageZoom(1);
            setImageFileName(result.assets[0].fileName || "image.jpg");
            setImageFileType(persistentImg.mimeType || result.assets[0].mimeType || "image/jpeg");
            setImageDimensions({
                width: persistentImg.width || result.assets[0].width,
                height: persistentImg.height || result.assets[0].height
            });
        }
    };

const executeSave = async () => {
        if (!deckTitle.trim()) {
            Alert.alert(t("create_card.deck_required"), t("create_card.deck_required_msg"));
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
                Alert.alert(t("create_card.image_required"), t("create_card.image_required_msg"));
                return;
            }
            if (manualBoxes.length === 0) {
                Alert.alert(t("create_card.no_boxes"), t("create_card.no_boxes_msg"));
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
                    clearCreateCardDraft();
                    Alert.alert(t("create_card.success"), t("create_card.card_updated"), [
                        { text: t("create_card.ok"), onPress: () => router.back() }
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
                    clearCreateCardDraft();
                    Alert.alert(t("create_card.success"), t("create_card.cards_saved"), [
                        { text: t("create_card.ok"), onPress: () => router.back() }
                    ]);
                }
            } catch (error: any) {
                Alert.alert(t("create_card.error_save"), t("create_card.error_save_msg").replace("{message}", error.message));
            }
            return;
        }

if (cardType === "Cloze Deletion") {
            if (!clozeText.trim()) {
                Alert.alert(t("create_card.input_required"), t("create_card.input_required_cloze"));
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
                    clearCreateCardDraft();
                    Alert.alert(t("create_card.success"), t("create_card.card_updated"), [
                        { text: t("create_card.ok"), onPress: () => router.back() }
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
                    clearCreateCardDraft();
                    Alert.alert(t("create_card.success"), t("create_card.cards_saved"), [
                        { text: t("create_card.ok"), onPress: () => router.back() }
                    ]);
                }
            } catch (error: any) {
                Alert.alert(t("create_card.error_save"), t("create_card.error_save_msg").replace("{message}", error.message));
            }
            return;
        }

let payload: any = {};

if (cardType === "Question and Answer") {
            if (!qnaFront.trim() || !qnaBack.trim()) {
                Alert.alert(t("create_card.input_required"), t("create_card.input_required_qna"));
                return;
            }
            payload = { front: qnaFront.trim(), back: qnaBack.trim() };
        }

try {
            if (editingNoteId) {
                await updateNotePayloadLocal(db, editingNoteId, payload, selectedTags.join(","), resolvedDeckId);
                Alert.alert(t("create_card.success"), t("create_card.card_updated"), [
                    { text: t("create_card.ok"), onPress: () => router.back() }
                ]);
            } else {
                await saveCardLocal(db, {
                    deckId: resolvedDeckId,
                    cardType,
                    payload,
                    tags: selectedTags.join(",")
                });

                clearCreateCardDraft();
                Alert.alert(t("create_card.success"), t("create_card.card_saved"), [
                    { text: t("create_card.ok"), onPress: () => router.back() }
                ]);
            }
        } catch (error: any) {
            Alert.alert(t("create_card.error_save_card"), t("create_card.error_save_msg").replace("{message}", error.message));
        }
    };

const saveGeneratedCards = async (cards: { front: string; back: string }[]) => {
        // Resolve the deck exactly like executeSave does: by title match, else create.
        // The deck picker only sets deckTitle, so selectedDeckId can be stale.
        if (!deckTitle.trim()) {
            Alert.alert(t("create_card.deck_required"), t("create_card.deck_required_msg"));
            return;
        }
        const existingDecks = await getDecksLocal(db);
        const matchedDeck = existingDecks.find(
            (d) => d.title.trim().toLowerCase() === deckTitle.trim().toLowerCase()
        );
        const resolvedDeckId = matchedDeck ? matchedDeck.id : (await createDeckLocal(db, deckTitle.trim())).id;
        try {
            let saved = 0;
            let skipped = 0;
            for (const card of cards) {
                const dup = await checkDuplicateCardLocal(db, {
                    cardType: "Question and Answer",
                    front: card.front,
                    back: card.back
                });
                if (dup.isDuplicate) {
                    skipped++;
                    continue;
                }
                await saveCardLocal(db, {
                    deckId: resolvedDeckId,
                    cardType: "Question and Answer",
                    payload: { front: card.front, back: card.back },
                    tags: selectedTags.join(",")
                });
                saved++;
            }
            if (saved === 0) {
                Alert.alert(t("create_card.bulk_skipped_title"), t("create_card.bulk_all_duplicates"));
                return;
            }
            const msg = skipped > 0
                ? t("create_card.bulk_saved_skipped").replace("{count}", String(saved)).replace("{skipped}", String(skipped))
                : t("create_card.bulk_saved").replace("{count}", String(saved));
            clearCreateCardDraft();
            Alert.alert(t("create_card.success"), msg, [
                { text: t("create_card.ok"), onPress: () => router.back() }
            ]);
        } catch (error: any) {
            Alert.alert(t("create_card.error_save"), t("create_card.error_save_msg").replace("{message}", error.message));
        }
    };

const saveGeneratedClozeCards = async (cards: { front: string }[]) => {
        if (!deckTitle.trim()) {
            Alert.alert(t("create_card.deck_required"), t("create_card.deck_required_msg"));
            return;
        }
        const existingDecks = await getDecksLocal(db);
        const matchedDeck = existingDecks.find(
            (d) => d.title.trim().toLowerCase() === deckTitle.trim().toLowerCase()
        );
        const resolvedDeckId = matchedDeck ? matchedDeck.id : (await createDeckLocal(db, deckTitle.trim())).id;
        try {
            let saved = 0;
            let skipped = 0;
            for (const card of cards) {
                const text = (card.front || "").trim();
                if (!text) continue;
                const dup = await checkDuplicateCardLocal(db, {
                    cardType: "Cloze Deletion",
                    front: text
                });
                if (dup.isDuplicate) {
                    skipped++;
                    continue;
                }
                const clozeRegex = /\{\{c(\d+)::/g;
                const uniqueIndices = new Set<number>();
                let match;
                while ((match = clozeRegex.exec(text)) !== null) {
                    uniqueIndices.add(parseInt(match[1], 10));
                }
                const indicesArray = Array.from(uniqueIndices);
                if (indicesArray.length === 0) {
                    indicesArray.push(1);
                }
                const noteId = Crypto.randomUUID();
                for (const idx of indicesArray) {
                    await saveCardLocal(db, {
                        deckId: resolvedDeckId,
                        cardType: "Cloze Deletion",
                        activeClozeIndex: idx,
                        payload: { text },
                        noteId,
                        tags: selectedTags.join(",")
                    });
                }
                saved++;
            }
            if (saved === 0) {
                Alert.alert(t("create_card.bulk_skipped_title"), t("create_card.bulk_all_duplicates"));
                return;
            }
            const msg = skipped > 0
                ? t("create_card.bulk_saved_skipped").replace("{count}", String(saved)).replace("{skipped}", String(skipped))
                : t("create_card.bulk_saved").replace("{count}", String(saved));
            clearCreateCardDraft();
            Alert.alert(t("create_card.success"), msg, [
                { text: t("create_card.ok"), onPress: () => router.back() }
            ]);
        } catch (error: any) {
            Alert.alert(t("create_card.error_save"), t("create_card.error_save_msg").replace("{message}", error.message));
        }
    };

const handleSave = async () => {
        if (!deckTitle.trim()) {
            Alert.alert(t("create_card.deck_required"), t("create_card.deck_required_msg"));
            return;
        }

if (cardType === "Image Occlusion") {
            if (!imageUri) {
                Alert.alert(t("create_card.image_required"), t("create_card.image_required_msg"));
                return;
            }
            if (manualBoxes.length === 0) {
                Alert.alert(t("create_card.no_boxes"), t("create_card.no_boxes_msg"));
                return;
            }
            await executeSave();
            return;
        }

if (cardType === "Cloze Deletion") {
            if (!clozeText.trim()) {
                Alert.alert(t("create_card.input_required"), t("create_card.input_required_cloze"));
                return;
            }
        }

if (cardType === "Question and Answer") {
            if (!qnaFront.trim() || !qnaBack.trim()) {
                Alert.alert(t("create_card.input_required"), t("create_card.input_required_qna"));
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
                    { text: t("create_card.cancel"), style: "cancel" },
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

const aiFetch = async (endpoint: string, formData: FormData) => {
        const controller = new AbortController();
        aiAbortRef.current = controller;
        const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
        try {
            return await fetch(api_url + endpoint, {
                method: "POST",
                headers: {
                    "Accept": "application/json"
                },
                body: formData,
                signal: controller.signal
            });
        } finally {
            clearTimeout(timer);
            aiAbortRef.current = null;
        }
    };

const describeAiError = (error: any): string => {
        if (error?.name === "AbortError") {
            return aiCancelledRef.current ? "" : t("create_card.generation_timeout");
        }
        if (error instanceof AiServerError) {
            return t("create_card.generation_failed_server").replace("{code}", String(error.status));
        }
        return t("create_card.generation_offline");
    };

const appendFileToFormData = async (formData: FormData, fileUri: string, fileName: string, fileType: string) => {
        if (Platform.OS === "web") {
            const res = await fetch(fileUri);
            const blob = await res.blob();
            formData.append("file", blob, fileName);
        } else {
            formData.append("file", {
                uri: Platform.OS === "ios" ? fileUri.replace("file://", "") : fileUri,
                name: fileName,
                type: fileType
            } as any);
        }
    };

const generateQna = async (prompt: string, fileUri: string, fileName: string, fileType: string, count = 1) => {
        const formData = new FormData();
        formData.append("prompt", prompt);
        formData.append("count", String(count));

if (fileUri && fileUri.trim() !== "") {
            await appendFileToFormData(formData, fileUri, fileName, fileType);
        }

aiCancelledRef.current = false;
        setIsAiGenerating(true);
        try {
            const response = await aiFetch("/generate/qna", formData);

if (!response.ok) {
                const errText = await response.text();
                if (__DEV__) console.warn("AI generation error body:", errText);
                throw new AiServerError(response.status);
            }

const result = await response.json();
            setDuplicateInfo({ isDuplicate: false, duplicateFront: false, duplicateBack: false });
            if (Array.isArray(result.data.cards) && result.data.cards.length > 0) {
                setIsAiModalVisible(false);
                await saveGeneratedCards(result.data.cards);
            } else {
                setQnaFront(result.data.front);
                setQnaBack(result.data.back);
                setInputTrigger((prev) => prev + 1);
                setIsAiModalVisible(false);
            }
            setAiPrompt('');
            setAiAttachment(null);
        } catch (error: any) {
            if (__DEV__) console.log("Full Fetch Error:", error.message || error);
            const msg = describeAiError(error);
            if (msg) Alert.alert(t("create_card.generation_failed"), msg);
        } finally {
            setIsAiGenerating(false);
        }
    }

const generateCloze = async (prompt: string, fileUri: string, fileName: string, fileType: string, count = 1) => {
        const formData = new FormData();
        formData.append("prompt", prompt);
        formData.append("count", String(count));

if (fileUri && fileUri.trim() !== "") {
            await appendFileToFormData(formData, fileUri, fileName, fileType);
        }

aiCancelledRef.current = false;
        setIsAiGenerating(true);
        try {
            const response = await aiFetch("/generate/cloze", formData);

if (!response.ok) {
                const errText = await response.text();
                if (__DEV__) console.warn("AI generation error body:", errText);
                throw new AiServerError(response.status);
            }

const result = await response.json();
            setDuplicateInfo({ isDuplicate: false, duplicateFront: false, duplicateBack: false });
            if (Array.isArray(result.data.cards) && result.data.cards.length > 0) {
                setIsAiModalVisible(false);
                await saveGeneratedClozeCards(result.data.cards);
            } else {
                setClozeText(result.data.front);
                setIsAiModalVisible(false);
                setInputTrigger((prev) => prev + 1);
            }
            setAiPrompt('');
            setAiAttachment(null);
        } catch (error: any) {
            if (__DEV__) console.log("Full Fetch Error:", error.message || error);
            const msg = describeAiError(error);
            if (msg) Alert.alert(t("create_card.generation_failed"), msg);
        } finally {
            setIsAiGenerating(false);
        }
    }

const generateImageOcclusion = async (fileUri: string, fileName: string, fileType: string) => {
        const formData = new FormData();
        if (fileUri && fileUri.trim() !== "") {
            await appendFileToFormData(formData, fileUri, fileName, fileType);
        } else {
            return;
        }

aiCancelledRef.current = false;
        setIsAiGenerating(true);
        try {
            const response = await aiFetch("/ocr/paddle", formData);

if (!response.ok) {
                const errText = await response.text();
                if (__DEV__) console.warn("AI generation error body:", errText);
                throw new AiServerError(response.status);
            }

const result = await response.json();
            setImageUri((prev) => prev || normalizeImageUri(fileUri));
            const ocrDims = result.data?.dimensions;
            const currentW = imageDimensions.width;
            const currentH = imageDimensions.height;
            if (Array.isArray(result.data?.boxes)) {
                if (
                    currentW > 0 &&
                    currentH > 0 &&
                    ocrDims?.width > 0 &&
                    ocrDims?.height > 0 &&
                    (Math.abs(currentW - ocrDims.width) > 1 || Math.abs(currentH - ocrDims.height) > 1)
                ) {
                    setManualBoxes(
                        scaleOcclusionBoxes(result.data.boxes, ocrDims.width, ocrDims.height, currentW, currentH)
                    );
                } else {
                    setManualBoxes(result.data.boxes);
                    if (ocrDims?.width > 0 && ocrDims?.height > 0) {
                        setImageDimensions(ocrDims);
                    }
                }
            } else if (ocrDims?.width > 0 && ocrDims?.height > 0 && (currentW <= 0 || currentH <= 0)) {
                setImageDimensions(ocrDims);
            }
            setAiPrompt('');
            setAiAttachment(null);
        } catch (error: any) {
            if (__DEV__) console.log("Full Fetch Error:", error.message || error);
            const msg = describeAiError(error);
            if (msg) Alert.alert(t("create_card.generation_failed"), msg);
        } finally {
            setIsAiGenerating(false);
        }
    }

// Image Occlusion never opens the AI prompt modal; OCR runs directly from the
// main screen once an image is picked. Only QnA and Cloze route through here.
const generateWithAI = async (type: CardMode, prompt: string, attachment: any) => {
        if (type === 'Question and Answer') {
            await generateQna(
                prompt,
                attachment?.uri || '',
                attachment?.name || "file",
                attachment?.type || 'application/octet-stream',
                aiCardCount
            );
        } else if (type === 'Cloze Deletion') {
            await generateCloze(
                prompt,
                attachment?.uri || '',
                attachment?.name || "file",
                attachment?.type || 'application/octet-stream',
                aiCardCount
            );
        }
    }

const handleAttachmentSelect = async (label: string) => {
        setIsAttachmentMenuVisible(false);

if (label === 'Photo / Image') {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                quality: 0.75,
            base64: Platform.OS !== "web",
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
        if (isAiGenerating) return;
        if (!aiPrompt.trim() && !aiAttachment) {
            Alert.alert(t("create_card.input_required"), t("create_card.ai_input_required"));
            return;
        }
        if (!deckTitle.trim()) {
            Alert.alert(t("create_card.deck_required"), t("create_card.deck_required_msg"));
            return;
        }
        generateWithAI(cardType, aiPrompt, aiAttachment);
    };

const handleAiClose = () => {
        if (isAiGenerating) {
            aiCancelledRef.current = true;
            aiAbortRef.current?.abort();
            return;
        }
        setIsAiModalVisible(false);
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
        } catch (error) {
            Alert.alert(t("create_card.error"), t("create_card.error_tag_create"));
        }
    };

const handleOpenTagsModal = async () => {
        try {
            const tagsList = await getTagsLocal(db);
            setAvailableTags(tagsList.map((t) => t.name));
            setNewTagInput("");
            setIsTagsModalVisible(true);
        } catch (error) {
            Alert.alert(t("create_card.error"), t("create_card.error_tags_fetch"));
        }
    };

const handleOpenDeckModal = async () => {
        try {
            const decksList = await getDecksLocal(db);
            setAvailableDecks(decksList);
            setDeckSearchQuery("");
            setNewDeckInput("");
            setIsDeckModalVisible(true);
        } catch (error) {
            Alert.alert(t("create_card.error"), t("create_card.error_decks_fetch"));
        }
    };

const handleCreateNewDeckInModal = async () => {
        if (!newDeckInput.trim()) {
            Alert.alert(t("create_card.input_required"), t("create_card.deck_name_ph"));
            return;
        }
        try {
            const created = await createDeckLocal(db, newDeckInput.trim());
            const refreshedDecks = await getDecksLocal(db);
            setAvailableDecks(refreshedDecks);
            setDeckTitle(created.title);
            setNewDeckInput("");
            setIsDeckModalVisible(false);
            if (createdDeckTimerRef.current) {
                clearTimeout(createdDeckTimerRef.current);
            }
            createdDeckTimerRef.current = setTimeout(() => {
                setCreatedDeckPopupTitle(created.title);
            }, 120);
        } catch (error) {
            Alert.alert(t("create_card.error"), t("create_card.error_deck_create"));
        }
    };

const handleOpenPreview = () => {
        if (cardType === "Question and Answer") {
            if (!qnaFront.trim()) {
                Alert.alert(t("create_card.content_required"), t("create_card.content_required_qna"));
                return;
            }
        } else if (cardType === "Cloze Deletion") {
            if (!clozeText.trim()) {
                Alert.alert(t("create_card.content_required"), t("create_card.content_required_cloze"));
                return;
            }
        } else if (cardType === "Image Occlusion") {
            if (!imageUri) {
                Alert.alert(t("create_card.image_required"), t("create_card.content_required_image"));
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

let rawStart = Platform.OS === "web" ? start : getRawIndex(clozeText, start, false);
        let rawEnd = Platform.OS === "web" ? end : getRawIndex(clozeText, end, true);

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

const previewClozeIdx = useMemo(() => {
        const matches = [...clozeText.matchAll(/\{\{c(\d+)::/g)].map((m) => parseInt(m[1], 10));
        return matches.length ? Math.min(...matches) : 1;
    }, [clozeText]);

const renderPreview = (text: string) => {
        return (
            <EnrichedMarkdownText
                flavor="github"
                markdown={text}
                markdownStyle={getMarkdownThemeStyle(isDark)}
            />
        );
    };

const renderFrontContent = () => {
        if (cardType === "Cloze Deletion") {
            return (
                <View ref={frontInputWrapRef} collapsable={false}>
                    <MarkdownTextInput
                        key={"cloze-" + inputTrigger}
                        multiline
                        style={markdownInputStyle}
                        placeholder={t("create_card.cloze_placeholder")}
                        placeholderTextColor={mutedText}
                        defaultValue={clozeText}
                        onChangeMarkdown={handleClozeChange}
                        onChangeSelection={handleSelectionChange}
                        onFocus={() => scrollToInput(frontInputWrapRef.current)}
                        selectionColor={highlightColor}
                    />
                    <View className="mt-6">
                        <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">{t("create_card.live_preview")}</Text>
                        {renderPreview(clozeText)}
                    </View>
                </View>
            );
        } else if (cardType === "Question and Answer") {
            return (
                <View ref={frontInputWrapRef} collapsable={false}>
                    <MarkdownTextInput
                        key={"qna-front-" + inputTrigger}
                        multiline
                        style={markdownInputStyle}
                        placeholder={t("create_card.front_placeholder")}
                        placeholderTextColor={mutedText}
                        defaultValue={qnaFront}
                        onChangeMarkdown={handleFrontChange}
                        onFocus={() => scrollToInput(frontInputWrapRef.current)}
                        selectionColor={highlightColor}
                    />
                    <View className="mt-6">
                        <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">{t("create_card.front_preview")}</Text>
                        {renderPreview(qnaFront)}
                    </View>
                </View>
            );
        } else if (cardType === "Image Occlusion") {
            if (imageUri) {
                return (
                    <View style={{ position: "relative", width: "100%" }}>
                        {showOcclusionTip && (
                            <View
                                style={{ backgroundColor: controlFillRaise, borderRadius: controlRadius, ...controlShadow.chip }}
                                className="flex-row items-center px-3 py-2.5 mb-2.5 gap-2"
                            >
                                <MaterialIcons name="info-outline" size={16} color={highlightColor} />
                                <Text style={{ color: primaryText }} className="flex-1 text-xs">
                                    {t("image_occlusion.editor_tip")}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setShowOcclusionTip(false)}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("image_occlusion.a11y_dismiss_tip")}
                                >
                                    <MaterialIcons name="close" size={16} color={secondaryText} />
                                </TouchableOpacity>
                            </View>
                        )}
                        <SkiaImageOcclusion
                            imageUri={imageUri}
                            imageWidth={imageDimensions.width}
                            imageHeight={imageDimensions.height}
                            boxes={manualBoxes}
                            onBoxesChange={setManualBoxes}
                            selectedBoxId={selectedBoxId}
                            onSelectBox={setSelectedBoxId}
                            isDrawingEnabled={isDrawingMode}
                            onZoomChange={setImageZoom}
                        />
                        <View
                            style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                            className="flex-row items-center mt-3 p-1 gap-1"
                        >
                            <TouchableOpacity
                                onPress={() => setIsDrawingMode(!isDrawingMode)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: isDrawingMode }}
                                accessibilityLabel={t("create_card.add_box")}
                                activeOpacity={0.8}
                                style={{
                                    flex: 1,
                                    height: 44,
                                    borderRadius: controlRadius,
                                    backgroundColor: isDrawingMode ? controlFillSelected : controlFillRaise,
                                    alignItems: "center",
                                    justifyContent: "center"
                                }}
                            >
                                <MaterialIcons
                                    name="add"
                                    size={20}
                                    color={isDrawingMode ? deckTitleColor : primaryText}
                                />
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => {
                                    setManualBoxes(manualBoxes.filter((b) => b.id !== selectedBoxId));
                                    setSelectedBoxId(null);
                                }}
                                disabled={!selectedBoxId}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: !selectedBoxId }}
                                accessibilityLabel={t("create_card.delete_box")}
                                activeOpacity={0.8}
                                style={{
                                    flex: 1,
                                    height: 44,
                                    borderRadius: controlRadius,
                                    backgroundColor: controlFillRaise,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    opacity: selectedBoxId ? 1 : 0.45
                                }}
                            >
                                <MaterialIcons name="delete" size={20} color={dangerColor} />
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => setIsClearAllConfirmVisible(true)}
                                disabled={manualBoxes.length === 0}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: manualBoxes.length === 0 }}
                                accessibilityLabel={t("create_card.clear_all")}
                                activeOpacity={0.8}
                                style={{
                                    flex: 1,
                                    height: 44,
                                    borderRadius: controlRadius,
                                    backgroundColor: controlFillRaise,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    opacity: manualBoxes.length === 0 ? 0.45 : 1
                                }}
                            >
                                <MaterialIcons
                                    name="delete-sweep"
                                    size={20}
                                    color={manualBoxes.length === 0 ? mutedText : dangerColor}
                                />
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={pickImage}
                                accessibilityRole="button"
                                accessibilityLabel={t("create_card.a11y_change_image_small")}
                                activeOpacity={0.8}
                                style={{
                                    flex: 1,
                                    height: 44,
                                    borderRadius: controlRadius,
                                    backgroundColor: controlFillRaise,
                                    alignItems: "center",
                                    justifyContent: "center"
                                }}
                            >
                                <MaterialIcons name="image" size={20} color={primaryText} />
                            </TouchableOpacity>
                        </View>
                    </View>
                );
            }

return (
                <TouchableOpacity
                    onPress={pickImage}
                    className="items-center justify-center"
                    style={{ minHeight: 180, backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                    activeOpacity={0.7}
                >
                    <View className="items-center gap-2 py-10 px-6">
                        <MaterialIcons name="image" size={32} color={secondaryText} />
                        <Text style={{ color: secondaryText }} className="text-sm text-center">{t("create_card.tap_to_select_image")}</Text>
                    </View>
                </TouchableOpacity>
            );
        }
        return null;
    }

return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={['bottom', 'left', 'right']}>
            <Stack.Screen
                options={{
                    title: cardId ? t("create_card.edit_title") : t("create_card.create_title"),
                    headerShadowVisible: false,
                    headerBackTitle: '',
                    headerTintColor: primaryText,
                    headerStyle: {
                        backgroundColor: canvasBg
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: '700',
                        color: deckTitleColor
                    },
                    headerRight: () => (
                        <View className="flex-row items-center gap-1">
                            <TouchableOpacity
                                onPress={openCreateTutorial}
                                style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
                                activeOpacity={0.6}
                                accessibilityRole="button"
                                accessibilityLabel={t("create_card.a11y_tutorial")}
                            >
                                <MaterialIcons name="help-outline" size={22} color={primaryText} />
                            </TouchableOpacity>
                            <View ref={headerActionsRef} collapsable={false} className="flex-row items-center gap-1">
                                <TouchableOpacity
                                    onPress={handleOpenPreview}
                                    style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
                                    activeOpacity={0.6}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_card.a11y_preview")}
                                >
                                    <MaterialIcons name="visibility" size={22} color={primaryText} />
                                </TouchableOpacity>
                                <TouchableOpacity
                                    onPress={handleSave}
                                    disabled={isAiGenerating}
                                    style={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: controlRadius,
                                        backgroundColor: highlightColor,
                                        alignItems: "center",
                                        justifyContent: "center"
                                    }}
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_card.a11y_save")}
                                >
                                    <MaterialIcons name="check" size={22} color={highlightInk} />
                                </TouchableOpacity>
                            </View>
                        </View>
                    ),
                }}
            />
            <Animated.View style={[{ flex: 1 }, keyboardAvoidStyle]}>
            <ScrollView
                ref={scrollRef}
                className="flex-1 px-6 pt-4"
                contentContainerStyle={{ paddingBottom: keyboardHeight + 96 }}
                showsVerticalScrollIndicator={false}
                scrollEnabled={!isDrawingMode && !selectedBoxId && imageZoom <= 1}
                keyboardShouldPersistTaps="handled"
                scrollEventThrottle={16}
                onScroll={(e) => { scrollOffsetRef.current = e.nativeEvent.contentOffset.y; }}
            >
                <View ref={deckSectionRef} collapsable={false}>
                    <FormInput
                        label={t("create_card.deck")}
                        value={deckTitle}
                        isDropdown
                        onPress={handleOpenDeckModal}
                        placeholder={t("create_card.select_deck_ph")}
                        accessibilityLabel={t("create_card.a11y_select_deck")}
                    />
                </View>

<View ref={typeSectionRef} collapsable={false} className="mb-5 w-full">
                    <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">
                        {t("create_card.type")}
                    </Text>
                    <View
                        style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                        className="p-1 flex-row min-h-[54px]"
                    >
                        {CARD_TYPES.map((type) => {
                            const isSelected = cardType === type;
                            const shortLabel = type === "Question and Answer"
                                ? t("create_card.type_qa")
                                : type === "Cloze Deletion"
                                    ? t("create_card.type_cloze")
                                    : t("create_card.type_image");
                            return (
                                <TouchableOpacity
                                    key={type}
                                    onPress={() => {
                                        if (isAiGenerating) return;
                                        setCardType(type);
                                        setImageZoom(1);
                                        setDuplicateInfo({ isDuplicate: false, duplicateFront: false, duplicateBack: false });
                                    }}
                                    style={{
                                        flex: 1,
                                        minHeight: 46,
                                        borderRadius: controlRadius,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        backgroundColor: isSelected ? controlFillSelected : "transparent"
                                    }}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel={shortLabel}
                                    accessibilityState={{ selected: isSelected }}
                                >
                                    <Text
                                        style={{ color: isSelected ? deckTitleColor : secondaryText }}
                                        className="text-sm font-medium"
                                    >
                                        {shortLabel}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

<FormInput
                    label={t("create_card.tags")}
                    value={selectedTags.join(", ")}
                    isDropdown
                    onPress={handleOpenTagsModal}
                    placeholder={t("create_card.select_tags_ph")}
                    accessibilityLabel={t("create_card.a11y_select_tags")}
                />

{!editingNoteId && (
                <View ref={aiButtonRef} collapsable={false} className="mt-2 mb-4">
                <TouchableOpacity
                    style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                    className="flex-row items-center justify-center gap-2.5 py-4 px-4"
                    activeOpacity={0.85}
                    disabled={isAiGenerating}
                    onPress={() => {
                        if (cardType === "Image Occlusion") {
                            if (!imageUri) {
                                Alert.alert(t("create_card.image_required"), t("create_card.image_required_msg"));
                                return;
                            }
                            generateImageOcclusion(
                                imageUploadUri || imageUri,
                                imageFileName || "image.jpg",
                                imageFileType || "image/jpeg"
                            );
                        } else {
                            setIsAiModalVisible(true);
                        }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={isAiGenerating ? t("create_card.ai_generating") : t("create_card.generate_with_ai")}
                >
                    {isAiGenerating ? (
                        <ActivityIndicator size="small" color={highlightColor} />
                    ) : (
                        <>
                            <MaterialIcons name="auto-awesome" size={20} color={highlightColor} />
                            <Text style={{ color: primaryText }} className="text-sm font-medium">{t("create_card.generate_with_ai")}</Text>
                        </>
                    )}
                </TouchableOpacity>
                </View>
                )}

{cardType === "Cloze Deletion" && (
                    <View className="items-end mb-6">
                        <TouchableOpacity
                            onPress={handleClozeAction}
                            style={{ backgroundColor: controlFillRaise, borderRadius: controlRadius, ...controlShadow.chip }}
                            className="px-4 min-h-[44px] justify-center flex-row items-center gap-2"
                            activeOpacity={0.85}
                        >
                            <MaterialIcons name="highlight" size={16} color={highlightColor} />
                            <Text style={{ color: primaryText }} className="text-sm font-medium">{t("create_card.type_cloze")}</Text>
                        </TouchableOpacity>
                    </View>
                )}

{duplicateInfo.isDuplicate && (
                    <View
                        style={{ backgroundColor: controlFillRaise, borderRadius: controlRadius, ...controlShadow.chip }}
                        className="p-4 mb-4 flex-row items-start gap-3"
                    >
                        <MaterialIcons name="warning" size={20} color={warningColor} style={{ marginTop: 1 }} />
                        <View className="flex-1">
                            <Text style={{ color: primaryText }} className="text-sm font-medium">
                                {duplicateInfo.duplicateFront && duplicateInfo.duplicateBack
                                    ? t("duplicate.duplicate_card")
                                    : duplicateInfo.duplicateFront
                                    ? t("duplicate.duplicate_front")
                                    : t("duplicate.duplicate_back")}
                            </Text>
                            <Text style={{ color: secondaryText }} className="text-xs mt-1">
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
                    ref={frontCardRef}
                    collapsable={false}
                    style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                    className="mb-4"
                >
                    <TouchableOpacity
                        onPress={() => setIsFrontExpanded(!isFrontExpanded)}
                        className="flex-row justify-between items-center px-4 py-3.5"
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={t("create_card.a11y_toggle_front")}
                    >
                        <View className="flex-row items-center gap-2">
                            <Text style={{ color: deckTitleColor }} className="text-sm font-bold">
                                {cardType === "Image Occlusion" ? t("create_card.front_image") : t("create_card.front")}
                            </Text>
                            {duplicateInfo.duplicateFront && (
                                <View className="flex-row items-center gap-1">
                                    <MaterialIcons name="warning" size={13} color={warningColor} />
                                    <Text style={{ color: warningColor }} className="text-xs font-medium">
                                        {t("duplicate.duplicate_badge_front")}
                                    </Text>
                                </View>
                            )}
                        </View>
                        <View className="flex-row items-center gap-3">
                            {cardType === "Image Occlusion" && imageUri && (
                                <TouchableOpacity
                                    onPress={pickImage}
                                    style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
                                    activeOpacity={0.6}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_card.a11y_change_image_small")}
                                >
                                    <MaterialIcons name="image" size={20} color={secondaryText} />
                                </TouchableOpacity>
                            )}
                            <MaterialIcons
                                name={isFrontExpanded ? "expand-less" : "expand-more"}
                                size={20}
                                color={secondaryText}
                            />
                        </View>
                    </TouchableOpacity>
                    {isFrontExpanded && (
                        <View className="px-4 pb-4">
                            {renderFrontContent()}
                        </View>
                    )}
                </View>

{cardType === "Question and Answer" && (
                    <View
                        style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                        className="mb-10"
                    >
                        <TouchableOpacity
                            onPress={() => setIsBackExpanded(!isBackExpanded)}
                            className="flex-row justify-between items-center px-4 py-3.5"
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={t("create_card.a11y_toggle_back")}
                        >
                            <View className="flex-row items-center gap-2">
                                <Text style={{ color: deckTitleColor }} className="text-sm font-bold">{t("create_card.back")}</Text>
                                {duplicateInfo.duplicateBack && (
                                    <View className="flex-row items-center gap-1">
                                        <MaterialIcons name="warning" size={13} color={warningColor} />
                                        <Text style={{ color: warningColor }} className="text-xs font-medium">
                                            {t("duplicate.duplicate_badge_back")}
                                        </Text>
                                    </View>
                                )}
                            </View>
                            <MaterialIcons
                                name={isBackExpanded ? "expand-less" : "expand-more"}
                                size={20}
                                color={secondaryText}
                            />
                        </TouchableOpacity>
                        {isBackExpanded && (
                            <View className="px-4 pb-4">
                                <View ref={backInputWrapRef} collapsable={false}>
                                    <MarkdownTextInput
                                        key={"qna-back-" + inputTrigger}
                                        multiline
                                        style={markdownInputStyle}
                                        placeholder={t("create_card.back_placeholder")}
                                        placeholderTextColor={mutedText}
                                        defaultValue={qnaBack}
                                        onChangeMarkdown={handleBackChange}
                                        onFocus={() => scrollToInput(backInputWrapRef.current)}
                                        selectionColor={highlightColor}
                                    />
                                </View>
                                <View className="mt-6">
                                    <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">{t("create_card.back_preview")}</Text>
                                    {renderPreview(qnaBack)}
                                </View>
                            </View>
                        )}
                    </View>
                )}

<View className="h-16" />
            </ScrollView>
            </Animated.View>

<Modal
                visible={isAiModalVisible}
                animationType="slide"
                transparent={false}
                onRequestClose={handleAiClose}
            >
                <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }}>
                    <View className="px-6 pt-3 pb-2 flex-row items-center">
                        <TouchableOpacity
                            onPress={handleAiClose}
                            className="w-12 h-12 -ml-2 items-center justify-center"
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={isAiGenerating ? t("create_card.a11y_ai_cancel") : t("create_card.a11y_back")}
                        >
                            <MaterialIcons name="arrow-back" size={24} color={primaryText} />
                        </TouchableOpacity>
                        <Text style={{ color: deckTitleColor }} className="text-lg font-bold flex-1 ml-1">
                            {t("create_card.ai_title")}
                        </Text>
                        <TouchableOpacity
                            onPress={handleAiOk}
                            disabled={isAiGenerating}
                            style={{ backgroundColor: highlightColor, borderRadius: controlRadius, minHeight: 44, paddingHorizontal: 18, justifyContent: "center", opacity: isAiGenerating ? 0.6 : 1 }}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityLabel={isAiGenerating ? t("create_card.ai_generating") : t("create_card.ai_generate")}
                            accessibilityState={{ disabled: isAiGenerating }}
                        >
                            {isAiGenerating ? (
                                <ActivityIndicator size="small" color={highlightInk} />
                            ) : (
                                <Text style={{ color: highlightInk }} className="text-sm font-medium">{t("create_card.ai_generate")}</Text>
                            )}
                        </TouchableOpacity>
                    </View>

<View className="flex-1 px-6 pt-4">
                        <View
                            style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                            className="px-4 py-2 flex-row items-end gap-2"
                        >
                            <TextInput
                                style={{ color: primaryText, maxHeight: 128, paddingVertical: 8, fontSize: 17, lineHeight: 24, flex: 1 }}
                                className="flex-1"
                                placeholder={t("create_card.ai_prompt_ph")}
                                placeholderTextColor={mutedText}
                                value={aiPrompt}
                                onChangeText={setAiPrompt}
                                editable={!isAiGenerating}
                                multiline
                                textAlignVertical="top"
                            />
                            <TouchableOpacity
                                onPress={() => setIsAttachmentMenuVisible(true)}
                                className="w-12 h-12 items-center justify-center relative"
                                disabled={isAiGenerating}
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel={t("create_card.a11y_attachment")}
                            >
                                <MaterialIcons name="attach-file" size={22} color={aiAttachment ? highlightColor : secondaryText} />
                                {aiAttachment && (
                                    <View
                                        style={{
                                            position: "absolute",
                                            top: 10,
                                            right: 10,
                                            width: 10,
                                            height: 10,
                                            borderRadius: 9999,
                                            backgroundColor: highlightColor,
                                            borderWidth: 1.5,
                                            borderColor: canvasBg
                                        }}
                                    />
                                )}
                            </TouchableOpacity>
                        </View>

{isAiGenerating && (
                            <Text
                                style={{ color: secondaryText }}
                                className="text-xs mt-3"
                                accessibilityLiveRegion="polite"
                            >
                                {t("create_card.ai_generating")}
                            </Text>
                        )}

{(cardType === "Question and Answer" || cardType === "Cloze Deletion") && (
                            <View
                                style={{ backgroundColor: controlFillRaise, borderRadius: controlRadius, ...controlShadow.chip }}
                                className="mt-2 flex-row items-center px-3 py-2"
                            >
                                <Text style={{ color: primaryText }} className="text-xs font-medium flex-1">
                                    {t("create_card.ai_cards_to_generate")}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setAiCardCount((c) => Math.max(1, c - 1))}
                                    disabled={isAiGenerating || aiCardCount <= 1}
                                    style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: controlFill, borderRadius: controlRadius }}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_card.a11y_ai_count_decrease")}
                                >
                                    <MaterialIcons name="remove" size={20} color={aiCardCount <= 1 ? mutedText : primaryText} />
                                </TouchableOpacity>
                                <Text style={{ color: primaryText, minWidth: 32 }} className="text-base font-bold mx-2 text-center">
                                    {aiCardCount}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setAiCardCount((c) => Math.min(20, c + 1))}
                                    disabled={isAiGenerating || aiCardCount >= 20}
                                    style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: controlFill, borderRadius: controlRadius }}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_card.a11y_ai_count_increase")}
                                >
                                    <MaterialIcons name="add" size={20} color={aiCardCount >= 20 ? mutedText : primaryText} />
                                </TouchableOpacity>
                            </View>
                        )}

{aiAttachment && (
                            <View
                                style={{ backgroundColor: controlFillRaise, borderRadius: controlRadius, ...controlShadow.chip }}
                                className="mt-2 flex-row items-center px-3 py-2.5"
                            >
                                <MaterialIcons
                                    name={isPowerPointFile(aiAttachment.name, aiAttachment.type) ? "slideshow" : "description"}
                                    size={16}
                                    color={highlightColor}
                                />
                                <Text style={{ color: primaryText }} className="text-xs ml-2 flex-1" numberOfLines={1}>
                                    {aiAttachment.name}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setAiAttachment(null)}
                                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_card.a11y_attachment_remove")}
                                >
                                    <MaterialIcons name="cancel" size={18} color={secondaryText} />
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </SafeAreaView>
            </Modal>

<Modal
                visible={isAttachmentMenuVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setIsAttachmentMenuVisible(false)}
            >
                <TouchableOpacity
                    style={styles.backdrop}
                    activeOpacity={1}
                    onPress={() => setIsAttachmentMenuVisible(false)}
                />
                <View
                    style={{
                        position: "absolute",
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: controlFill,
                        borderTopLeftRadius: controlRadius,
                        borderTopRightRadius: controlRadius,
                        paddingHorizontal: 24,
                        paddingTop: 12,
                        paddingBottom: 40,
                        ...controlShadow.card
                    }}
                >
                    <View style={{ width: 40, height: 4, borderRadius: 9999, backgroundColor: hairline }} className="self-center mb-5" />
                    <Text style={{ color: deckTitleColor }} className="text-lg font-bold mb-4">{t("create_card.attachment_add")}</Text>
                    {ATTACHMENT_OPTIONS.map((opt, i) => (
                        <TouchableOpacity
                            key={opt.label}
                            onPress={() => handleAttachmentSelect(opt.label)}
                            style={{ backgroundColor: controlFillRaise, borderRadius: controlRadius, ...controlShadow.chip }}
                            className="flex-row items-center gap-3 px-4 py-4 mb-2.5"
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityLabel={[t("create_card.attachment_photo"), t("create_card.attachment_pdf"), t("create_card.attachment_ppt"), t("create_card.attachment_file")][i]}
                        >
                            <MaterialIcons name={opt.icon} size={20} color={secondaryText} />
                            <Text style={{ color: primaryText }} className="text-sm font-medium">{[t("create_card.attachment_photo"), t("create_card.attachment_pdf"), t("create_card.attachment_ppt"), t("create_card.attachment_file")][i]}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </Modal>
            <Modal
                visible={isPreviewModalVisible}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsPreviewModalVisible(false)}
            >
                <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }}>
                    <View className="px-6 pt-3 pb-2 flex-row justify-between items-center">
                        <Text style={{ color: deckTitleColor }} className="text-lg font-bold">
                            {t("create_card.card_preview")}
                        </Text>
                        <TouchableOpacity
                            onPress={() => setIsPreviewModalVisible(false)}
                            style={{ width: 44, height: 44, marginRight: -8, alignItems: "center", justifyContent: "center" }}
                            activeOpacity={0.6}
                            accessibilityRole="button"
                            accessibilityLabel={t("create_card.a11y_close")}
                        >
                            <MaterialIcons name="close" size={24} color={primaryText} />
                        </TouchableOpacity>
                    </View>

<View className="flex-1 min-h-0 px-6 pt-4 pb-8 justify-center">
                        <View
                            style={{ flex: 1, minHeight: 0, backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                            className="p-6 justify-center items-center"
                        >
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
                                        activeIdx={previewClozeIdx}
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
                                    onPress={() => setIsPreviewShowAnswer(true)}
                                    style={{ backgroundColor: highlightColor, borderRadius: controlRadius }}
                                    className="self-stretch mt-6 py-3.5 items-center justify-center"
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_card.show_answer")}
                                >
                                    <Text style={{ color: highlightInk }} className="text-sm font-medium">
                                        {t("create_card.show_answer")}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                </SafeAreaView>
            </Modal>
            <Modal
                visible={isDeckModalVisible}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsDeckModalVisible(false)}
            >
                <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }}>
                    <View className="px-6 pt-3 pb-2 flex-row items-center">
                        <TouchableOpacity
                            onPress={() => setIsDeckModalVisible(false)}
                            className="w-11 h-11 -ml-2 items-center justify-center"
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={t("create_card.a11y_back")}
                        >
                            <MaterialIcons name="arrow-back" size={24} color={primaryText} />
                        </TouchableOpacity>
                        <Text style={{ color: deckTitleColor }} className="text-lg font-bold flex-1 ml-1">
                            {t("create_card.select_deck")}
                        </Text>
                        <TouchableOpacity
                            onPress={() => setIsDeckModalVisible(false)}
                            className="w-11 h-11 -mr-2 items-center justify-center"
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={t("create_card.a11y_close")}
                        >
                            <MaterialIcons name="close" size={24} color={primaryText} />
                        </TouchableOpacity>
                    </View>

<View className="flex-1 px-6 pt-4">
                        <View
                            style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                            className="px-4 py-3 flex-row items-center mb-4"
                        >
                            <MaterialIcons name="search" size={20} color={secondaryText} />
                            <TextInput
                                className="flex-1 ml-2 text-base p-0"
                                style={{ color: primaryText }}
                                placeholder={t("create_card.search_decks_ph")}
                                placeholderTextColor={mutedText}
                                value={deckSearchQuery}
                                onChangeText={setDeckSearchQuery}
                            />
                            {deckSearchQuery.length > 0 && (
                                <TouchableOpacity
                                    onPress={() => setDeckSearchQuery("")}
                                    className="w-9 h-9 items-center justify-center"
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_card.a11y_search_clear")}
                                >
                                    <MaterialIcons name="cancel" size={18} color={secondaryText} />
                                </TouchableOpacity>
                            )}
                        </View>

<FlatList
                            className="flex-1"
                            data={availableDecks.filter((d) => d.title.toLowerCase().includes(deckSearchQuery.toLowerCase()))}
                            keyExtractor={(item) => item.id}
                            showsVerticalScrollIndicator={false}
                            renderItem={({ item }) => {
                                const isSelected = item.title === deckTitle;
                                return (
                                    <TouchableOpacity
                                        onPress={() => {
                                            setDeckTitle(item.title);
                                            setIsDeckModalVisible(false);
                                        }}
                                        style={{
                                            backgroundColor: isSelected ? controlFillSelected : controlFill,
                                            borderRadius: controlRadius,
                                            ...controlShadow.chip
                                        }}
                                        className="px-4 py-4 mb-2.5 flex-row justify-between items-center"
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: isSelected }}
                                        accessibilityLabel={`${t("create_card.a11y_deck_row")}. ${item.title}`}
                                    >
                                        <Text
                                            style={{ color: isSelected ? deckTitleColor : primaryText }}
                                            className="text-base flex-1 mr-3"
                                            numberOfLines={1}
                                        >
                                            {item.title}
                                        </Text>
                                        {isSelected && (
                                            <MaterialIcons name="check-circle" size={20} color={highlightColor} />
                                        )}
                                    </TouchableOpacity>
                                );
                            }}
                            ListFooterComponent={
                                <View className="mt-6">
                                    <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">{t("create_card.new_deck")}</Text>
                                    <View className="flex-row gap-2">
                                        <TextInput
                                            style={{ color: primaryText, backgroundColor: controlFill, borderRadius: controlRadius }}
                                            className="flex-1 px-4 py-3 text-base"
                                            placeholder={t("create_card.deck_name_ph")}
                                            placeholderTextColor={mutedText}
                                            value={newDeckInput}
                                            onChangeText={setNewDeckInput}
                                        />
                                        <TouchableOpacity
                                            onPress={handleCreateNewDeckInModal}
                                            style={{ backgroundColor: highlightColor, borderRadius: controlRadius, paddingHorizontal: 18, justifyContent: "center", minHeight: 48 }}
                                            activeOpacity={0.85}
                                            accessibilityRole="button"
                                            accessibilityLabel={t("create_card.create")}
                                        >
                                            <Text style={{ color: highlightInk }} className="text-sm font-medium">{t("create_card.create")}</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            }
                        />
                    </View>
                </SafeAreaView>
            </Modal>
            <Modal
                visible={isTagsModalVisible}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsTagsModalVisible(false)}
            >
                <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }}>
                    <View className="px-6 pt-3 pb-2 flex-row items-center">
                        <TouchableOpacity
                            onPress={() => setIsTagsModalVisible(false)}
                            className="w-11 h-11 -ml-2 items-center justify-center"
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={t("create_card.a11y_back")}
                        >
                            <MaterialIcons name="arrow-back" size={24} color={primaryText} />
                        </TouchableOpacity>
                        <Text style={{ color: deckTitleColor }} className="text-lg font-bold flex-1 ml-1">
                            {t("create_card.select_tags")}
                        </Text>
                        <TouchableOpacity
                            onPress={() => setIsTagsModalVisible(false)}
                            className="w-11 h-11 -mr-2 items-center justify-center"
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={t("create_card.a11y_close")}
                        >
                            <MaterialIcons name="close" size={24} color={primaryText} />
                        </TouchableOpacity>
                    </View>

<View className="flex-1 px-6 pt-4">
                        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
                            {availableTags.length === 0 ? (
                                <View
                                    style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                                    className="py-12 px-6 items-center justify-center"
                                >
                                    <Text style={{ color: secondaryText }} className="text-base text-center">{t("create_card.no_tags")}</Text>
                                </View>
                            ) : (
                                [...availableTags]
                                    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
                                    .map((tag) => {
                                        const isChecked = selectedTags.includes(tag);
                                        return (
                                            <TouchableOpacity
                                                key={tag}
                                                onPress={() => handleToggleTag(tag)}
                                                style={{
                                                    backgroundColor: isChecked ? controlFillSelected : controlFill,
                                                    borderRadius: controlRadius,
                                                    ...controlShadow.chip
                                                }}
                                                className="px-4 py-4 mb-2.5 flex-row justify-between items-center"
                                                activeOpacity={0.7}
                                                accessibilityRole="button"
                                                accessibilityLabel={`${t("create_card.a11y_tag_row")}. ${tag}`}
                                                accessibilityState={{ selected: isChecked }}
                                            >
                                                <Text
                                                    style={{ color: isChecked ? deckTitleColor : primaryText }}
                                                    className="text-base flex-1 mr-3"
                                                    numberOfLines={1}
                                                >
                                                    {tag}
                                                </Text>
                                                {isChecked && (
                                                    <MaterialIcons name="check-circle" size={20} color={highlightColor} />
                                                )}
                                            </TouchableOpacity>
                                        );
                                    })
                            )}

<View className="mt-6">
                                <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">{t("create_card.new_tag")}</Text>
                                <View className="flex-row gap-2">
                                    <TextInput
                                        style={{ color: primaryText, backgroundColor: controlFill, borderRadius: controlRadius }}
                                        className="flex-1 px-4 py-3 text-base"
                                        placeholder={t("create_card.tag_name_ph")}
                                        placeholderTextColor={mutedText}
                                        value={newTagInput}
                                        onChangeText={setNewTagInput}
                                    />
                                    <TouchableOpacity
                                        onPress={handleAddCustomTag}
                                        style={{ backgroundColor: highlightColor, borderRadius: controlRadius, paddingHorizontal: 18, justifyContent: "center", minHeight: 48 }}
                                        activeOpacity={0.85}
                                        accessibilityRole="button"
                                        accessibilityLabel={t("create_card.add")}
                                    >
                                        <Text style={{ color: highlightInk }} className="text-sm font-medium">{t("create_card.add")}</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </ScrollView>

</View>
                </SafeAreaView>
            </Modal>
            <ConfirmModal
                visible={isClearAllConfirmVisible}
                title={t("create_card.clear_all_title")}
                message={t("create_card.clear_all_msg")}
                confirmLabel={t("create_card.clear_all_confirm")}
                cancelLabel={t("create_card.cancel")}
                onCancel={() => setIsClearAllConfirmVisible(false)}
                onConfirm={() => {
                    setManualBoxes([]);
                    setSelectedBoxId(null);
                    setIsClearAllConfirmVisible(false);
                }}
            />
            <SpotlightOverlay
                visible={isCreateTutorialVisible}
                steps={createTutorialSteps}
                onClose={closeCreateTutorial}
                onStepChange={handleCreateTutorialStepChange}
            />
            <DeckCreatedModal
                visible={Boolean(createdDeckPopupTitle)}
                deckTitle={createdDeckPopupTitle ?? ""}
                mode="manual"
                onClose={() => setCreatedDeckPopupTitle(null)}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F9FAFB' },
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