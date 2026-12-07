import React from "react";
import type { ColorValue, TextStyle, ViewStyle } from "react-native";
import { EnrichedMarkdownTextInput } from "react-native-enriched-markdown";

export interface MarkdownTextInputProps {
    defaultValue?: string;
    placeholder?: string;
    placeholderTextColor?: ColorValue;
    multiline?: boolean;
    selectionColor?: ColorValue;
    style?: ViewStyle | TextStyle;
    onChangeMarkdown?: (markdown: string) => void;
    onChangeSelection?: (selection: { start: number; end: number }) => void;
    onFocus?: () => void;
}

const MarkdownTextInput: React.FC<MarkdownTextInputProps> = (props) => {
    return <EnrichedMarkdownTextInput {...props} />;
};

export default MarkdownTextInput;
