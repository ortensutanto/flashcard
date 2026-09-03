import React from "react";
import { View, Text } from "react-native";
import Svg, { Path, G } from "react-native-svg";
import { CardStateDistributionData } from "../../db/helpers/user-stats";

interface DonutChartProps {
    data: CardStateDistributionData;
}

export const DonutChart: React.FC<DonutChartProps> = ({ data }) => {
    const total = data.totalCards;
    const slices = [
        { label: "New", count: data.newCount, color: "#94a3b8" },
        { label: "Learning", count: data.learningCount, color: "#f59e0b" },
        { label: "Young", count: data.youngCount, color: "#3b82f6" },
        { label: "Mature", count: data.matureCount, color: "#10b981" }
    ];

    const size = 160;
    const strokeWidth = 24;
    const center = size / 2;
    const radius = center - strokeWidth / 2;

    let startAngle = 0;

    const createArcPath = (start: number, end: number) => {
        const startRad = (start - 90) * (Math.PI / 180);
        const endRad = (end - 90) * (Math.PI / 180);

        const x1 = center + radius * Math.cos(startRad);
        const y1 = center + radius * Math.sin(startRad);
        const x2 = center + radius * Math.cos(endRad);
        const y2 = center + radius * Math.sin(endRad);

        const largeArc = end - start > 180 ? 1 : 0;

        return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`;
    };

    return (
        <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
            <Text className="text-gray-900 dark:text-white text-xs font-black uppercase tracking-wider mb-4">
                Card State Distribution
            </Text>

            <View className="flex-row items-center justify-around">
                <View style={{ width: size, height: size }} className="justify-center items-center relative">
                    <Svg width={size} height={size}>
                        <G>
                            {total === 0 ? (
                                <Path
                                    d={createArcPath(0, 359.9)}
                                    fill="none"
                                    stroke="#e2e8f0"
                                    strokeWidth={strokeWidth}
                                />
                            ) : (
                                slices.map((slice, idx) => {
                                    if (slice.count === 0) return null;
                                    const sweep = (slice.count / total) * 360;
                                    const endAngle = startAngle + (sweep >= 360 ? 359.99 : sweep);
                                    const pathD = createArcPath(startAngle, endAngle);
                                    startAngle = endAngle;

                                    return (
                                        <Path
                                            key={idx}
                                            d={pathD}
                                            fill="none"
                                            stroke={slice.color}
                                            strokeWidth={strokeWidth}
                                            strokeLinecap="round"
                                        />
                                    );
                                })
                            )}
                        </G>
                    </Svg>

                    <View className="absolute items-center justify-center">
                        <Text className="text-gray-900 dark:text-white text-2xl font-black">{total}</Text>
                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Total Cards</Text>
                    </View>
                </View>

                <View className="space-y-2">
                    {slices.map((slice, idx) => {
                        const pct = total > 0 ? ((slice.count / total) * 100).toFixed(1) : "0.0";
                        return (
                            <View key={idx} className="flex-row items-center gap-2 mb-1.5">
                                <View style={{ backgroundColor: slice.color }} className="w-3 h-3 rounded-full" />
                                <View>
                                    <Text className="text-gray-900 dark:text-gray-200 font-extrabold text-xs">
                                        {slice.label}: {slice.count}
                                    </Text>
                                    <Text className="text-gray-400 dark:text-gray-500 text-[10px]">
                                        ({pct}%)
                                    </Text>
                                </View>
                            </View>
                        );
                    })}
                </View>
            </View>
        </View>
    );
};
