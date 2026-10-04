import React from "react";
import { View, Text, ScrollView } from "react-native";
import { useColorScheme } from "nativewind";
import Svg, { Rect, Text as SvgText } from "react-native-svg";

export interface BarChartItem {
    label: string;
    value: number;
    subText?: string;
    isHighlight?: boolean;
}

interface BarChartProps {
    title: string;
    items: BarChartItem[];
    barColor?: string;
    highlightColor?: string;
}

export const BarChart: React.FC<BarChartProps> = ({
    title,
    items,
    barColor = "#3b82f6",
    highlightColor = "#f43f5e"
}) => {
    const { colorScheme } = useColorScheme();
    const labelColor = colorScheme === "dark" ? "#a1a1aa" : "#71717a";

    const maxValue = Math.max(1, ...items.map((i) => i.value));
    const chartHeight = 120;
    const barWidth = 24;
    const gap = 20;
    const totalWidth = items.length * (barWidth + gap) + 20;

    return (
        <View className="bg-white dark:bg-gray-900 p-5 rounded-2xl border border-gray-200 dark:border-gray-700 mb-6">
            <Text className="text-gray-700 dark:text-gray-300 font-bold text-sm mb-4">
                {title}
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Svg width={totalWidth} height={chartHeight + 35}>
                    {items.map((item, idx) => {
                        const x = 10 + idx * (barWidth + gap);
                        const h = (item.value / maxValue) * chartHeight;
                        const y = chartHeight - h;
                        const fill = item.isHighlight ? highlightColor : barColor;

                        return (
                            <React.Fragment key={idx}>
                                {item.value > 0 && (
                                    <SvgText
                                        x={x + barWidth / 2}
                                        y={y - 4}
                                        fontSize="9"
                                        fontWeight="bold"
                                        fill={labelColor}
                                        textAnchor="middle"
                                    >
                                        {item.value}
                                    </SvgText>
                                )}

                                <Rect
                                    x={x}
                                    y={y}
                                    width={barWidth}
                                    height={Math.max(4, h)}
                                    rx={4}
                                    ry={4}
                                    fill={fill}
                                />

                                <SvgText
                                    x={x + barWidth / 2}
                                    y={chartHeight + 16}
                                    fontSize="9"
                                    fontWeight="bold"
                                    fill={labelColor}
                                    textAnchor="middle"
                                >
                                    {item.label}
                                </SvgText>

                                {item.subText && (
                                    <SvgText
                                        x={x + barWidth / 2}
                                        y={chartHeight + 28}
                                        fontSize="8"
                                        fill={labelColor}
                                        textAnchor="middle"
                                    >
                                        {item.subText}
                                    </SvgText>
                                )}
                            </React.Fragment>
                        );
                    })}
                </Svg>
            </ScrollView>
        </View>
    );
};
