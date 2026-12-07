import React, { useState } from "react";
import { TextInput } from "react-native";
import type { MarkdownTextInputProps } from "./MarkdownTextInput";

const MarkdownTextInput: React.FC<MarkdownTextInputProps> = ({
    defaultValue = "",
    placeholder,
    placeholderTextColor,
    multiline = true,
    selectionColor,
    style,
    onChangeMarkdown,
    onChangeSelection,
    onFocus,
}) => {
    const [value, setValue] = useState(defaultValue);

    return (
        <TextInput
            multiline={multiline}
            value={value}
            style={[style as any, { textAlignVertical: "top" }]}
            placeholder={placeholder}
            placeholderTextColor={placeholderTextColor}
            selectionColor={selectionColor}
            onFocus={onFocus}
            onChangeText={(text) => {
                setValue(text);
                onChangeMarkdown?.(text);
            }}
            onSelectionChange={(evt) => {
                const sel = evt?.nativeEvent?.selection;
                if (sel) {
                    onChangeSelection?.({ start: sel.start, end: sel.end });
                }
            }}
        />
    );
};

export default MarkdownTextInput;
