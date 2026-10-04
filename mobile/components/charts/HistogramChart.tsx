import React from "react";
import { View, Text, ScrollView } from "react-native";
import { useColorScheme } from "nativewind";
import Svg, { Rect, Text as SvgText } from "react-native-svg";
import { HistogramBin } from "../../db/helpers/user-stats";

interface HistogramChartProps {
    title: string;
    bins: HistogramBin[];
    barColor?: string;
}

export const HistogramChart: React.FC<HistogramChartProps> = ({
    title,
    bins,
    barColor = "#6366f1"
}) => {
    const { colorScheme } = useColorScheme();
    const labelColor = colorScheme === "dark" ? "#a1a1aa" : "#71717a";

    const maxCount = Math.max(1, ...bins.map((b) => b.count));
    const chartHeight = 110;
    const barWidth = 26;
    const gap = 8;
    const totalWidth = bins.length * (barWidth + gap) + 20;

    return (
        <View className="bg-white dark:bg-gray-900 p-5 rounded-2xl border border-gray-200 dark:border-gray-700 mb-6">
            <Text className="text-gray-700 dark:text-gray-300 font-bold text-sm mb-4">
                {title}
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Svg width={totalWidth} height={chartHeight + 25}>
                    {bins.map((bin, idx) => {
                        const x = 10 + idx * (barWidth + gap);
                        const h = (bin.count / maxCount) * chartHeight;
                        const y = chartHeight - h;

                        return (
                            <React.Fragment key={idx}>
                                {bin.count > 0 && (
                                    <SvgText
                                        x={x + barWidth / 2}
                                        y={y - 4}
                                        fontSize="9"
                                        fontWeight="bold"
                                        fill={labelColor}
                                        textAnchor="middle"
                                    >
                                        {bin.count}
                                    </SvgText>
                                )}

                                <Rect
                                    x={x}
                                    y={y}
                                    width={barWidth}
                                    height={Math.max(4, h)}
                                    rx={4}
                                    ry={4}
                                    fill={barColor}
                                />

                                <SvgText
                                    x={x + barWidth / 2}
                                    y={chartHeight + 16}
                                    fontSize="8"
                                    fontWeight="bold"
                                    fill={labelColor}
                                    textAnchor="middle"
                                >
                                    {bin.label}
                                </SvgText>
                            </React.Fragment>
                        );
                    })}
                </Svg>
            </ScrollView>
        </View>
    );
};
