import { SQLiteDatabase } from "expo-sqlite";
import { getRolloverTimestamp, getDayCutoffHours } from "./rollover";
import { getGlobalDueCountsLocal } from "./queue";

export interface HeatmapDay {
    dateStr: string;
    count: number;
    intensityTier: number;
}

export interface CardStateDistributionData {
    newCount: number;
    learningCount: number;
    youngCount: number;
    matureCount: number;
    totalCards: number;
}

export interface RatingDistributionData {
    againCount: number;
    hardCount: number;
    goodCount: number;
    easyCount: number;
    totalCount: number;
}

export interface HourlyStatItem {
    hour: number;
    label: string;
    totalReviews: number;
    accuracyPct: number;
}

export interface ForecastItem {
    label: string;
    dateStr: string;
    count: number;
    isOverdue: boolean;
}

export interface HistogramBin {
    label: string;
    count: number;
}

export interface UserGlobalStats {
    totalRememberedFacts: number;
    currentStreak: number;
    longestStreak: number;
    todayReviewsCount: number;
    dailyGoalCards: number;
    dueTodayCards: number;
    heatmapDays: HeatmapDay[];
    cardStateDist: CardStateDistributionData;
    leechCount: number;
    trueRetentionRate: number | null;
    ratingDist: RatingDistributionData;
    totalStudyTimeSeconds: number;
    totalStudyTimeFormatted: string;
    avgSpeedSeconds: number;
    avgSpeedFormatted: string;
    todayStudyTimeSeconds: number;
    todayStudyTimeFormatted: string;
    todayTimedReviewsCount: number;
    hourlyStats: HourlyStatItem[];
    forecastDays: ForecastItem[];
    stabilityBins: HistogramBin[];
    difficultyBins: HistogramBin[];
}

export function formatDuration(seconds: number): string {
    const s = Math.round(seconds);
    if (s < 60) return `${s}s`;
    const mins = Math.floor(s / 60);
    const remSec = s % 60;
    if (mins < 60) return `${mins}m ${remSec}s`;
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hours}h ${remMins}m`;
}

function getLocalYMD(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export async function getUserGlobalStatsLocal(
    db: SQLiteDatabase,
    forecastRangeDays: number = 14
): Promise<UserGlobalStats> {
    const factsRow = await db.getFirstAsync<{ total_remembered_facts: number }>(
        "SELECT COALESCE(SUM(" +
        "  1.0 / (1.0 + (JULIANDAY('now') - JULIANDAY(last_review / 1000.0, 'unixepoch')) / (9.0 * stability))" +
        "), 0) AS total_remembered_facts " +
        "FROM cards " +
        "WHERE state IN (1, 2, 3) AND is_deleted = 0 AND stability > 0"
    );
    const totalRememberedFacts = Math.round(factsRow?.total_remembered_facts ?? 0);

    const dayCutoffHours = await getDayCutoffHours(db);
    const cutoffOffsetSec = dayCutoffHours * 3600;

    const heatmapRows = await db.getAllAsync<{ study_date: string; review_count: number }>(
        "SELECT " +
        `  DATE(review / 1000 - ${cutoffOffsetSec}, 'unixepoch', 'localtime') AS study_date, ` +
        "  COUNT(*) AS review_count " +
        "FROM review_logs " +
        "GROUP BY study_date " +
        "ORDER BY study_date ASC"
    );

    const dateMap = new Map<string, number>();
    for (const r of heatmapRows) {
        if (r.study_date) {
            dateMap.set(r.study_date, r.review_count);
        }
    }

    const rolloverTs = getRolloverTimestamp(new Date(), dayCutoffHours);
    const studyDayDate = new Date(rolloverTs);
    const todayStr = getLocalYMD(studyDayDate);
    const globalCounts = await getGlobalDueCountsLocal(db, dayCutoffHours);
    const todayReviewsCount = globalCounts.studiedToday;

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;

    const sortedDates = Array.from(dateMap.keys()).sort();
    if (sortedDates.length > 0) {
        let prevDate: Date | null = null;
        for (const dStr of sortedDates) {
            const [y, m, d] = dStr.split("-").map(Number);
            const curDate = new Date(y, m - 1, d);
            if (!prevDate) {
                tempStreak = 1;
            } else {
                const diffDays = Math.round((curDate.getTime() - prevDate.getTime()) / 86400000);
                if (diffDays === 1) {
                    tempStreak += 1;
                } else if (diffDays > 1) {
                    tempStreak = 1;
                }
            }
            if (tempStreak > longestStreak) {
                longestStreak = tempStreak;
            }
            prevDate = curDate;
        }

        const yesterday = new Date(studyDayDate);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = getLocalYMD(yesterday);

        let checkDate = new Date(studyDayDate);
        if (!dateMap.has(todayStr) && dateMap.has(yesterdayStr)) {
            checkDate = yesterday;
        }

        while (dateMap.has(getLocalYMD(checkDate))) {
            currentStreak += 1;
            checkDate.setDate(checkDate.getDate() - 1);
        }
    }

    const heatmapDays: HeatmapDay[] = [];
    const startDate = new Date(studyDayDate);
    startDate.setDate(startDate.getDate() - 364);

    for (let i = 0; i < 365; i++) {
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        const dStr = getLocalYMD(d);
        const cnt = dateMap.get(dStr) ?? 0;

        let tier = 0;
        if (cnt >= 50) tier = 4;
        else if (cnt >= 25) tier = 3;
        else if (cnt >= 10) tier = 2;
        else if (cnt >= 1) tier = 1;

        heatmapDays.push({
            dateStr: dStr,
            count: cnt,
            intensityTier: tier
        });
    }

    const stateRows = await db.getAllAsync<{ state: number; scheduled_days: number; cnt: number }>(
        "SELECT state, scheduled_days, COUNT(*) as cnt " +
        "FROM cards " +
        "WHERE is_deleted = 0 " +
        "GROUP BY state, (CASE WHEN state = 2 AND scheduled_days > 21 THEN 1 ELSE 0 END)"
    );

    let newCount = 0;
    let learningCount = 0;
    let youngCount = 0;
    let matureCount = 0;

    for (const r of stateRows) {
        if (r.state === 0) {
            newCount += r.cnt;
        } else if (r.state === 1 || r.state === 3) {
            learningCount += r.cnt;
        } else if (r.state === 2) {
            if (r.scheduled_days > 21) {
                matureCount += r.cnt;
            } else {
                youngCount += r.cnt;
            }
        }
    }

    const totalCards = newCount + learningCount + youngCount + matureCount;
    const cardStateDist: CardStateDistributionData = {
        newCount,
        learningCount,
        youngCount,
        matureCount,
        totalCards
    };

    const leechRow = await db.getFirstAsync<{ cnt: number }>(
        "SELECT COUNT(*) as cnt " +
        "FROM cards " +
        "WHERE is_deleted = 0 AND state = 2 AND lapses >= 8"
    );
    const leechCount = leechRow?.cnt ?? 0;

    const retRow = await db.getFirstAsync<{ true_retention_rate: number | null }>(
        "WITH first_reviews_today AS (" +
        "  SELECT " +
        "    card_id, " +
        "    rating, " +
        "    ROW_NUMBER() OVER (" +
        `      PARTITION BY card_id, DATE(review / 1000 - ${cutoffOffsetSec}, 'unixepoch', 'localtime') ` +
        "      ORDER BY review ASC" +
        "    ) AS attempt_num " +
        "  FROM review_logs " +
        "  WHERE state = 2" +
        ") " +
        "SELECT " +
        "  ROUND(" +
        "    (COUNT(CASE WHEN rating IN (3, 4) THEN 1 END) * 100.0) / NULLIF(COUNT(*), 0), 1" +
        "  ) AS true_retention_rate " +
        "FROM first_reviews_today " +
        "WHERE attempt_num = 1"
    );
    const trueRetentionRate = retRow?.true_retention_rate ?? null;

    const ratingRows = await db.getAllAsync<{ rating: number; cnt: number }>(
        "SELECT rating, COUNT(*) as cnt FROM review_logs GROUP BY rating"
    );

    let againCount = 0;
    let hardCount = 0;
    let goodCount = 0;
    let easyCount = 0;

    for (const r of ratingRows) {
        if (r.rating === 1) againCount = r.cnt;
        else if (r.rating === 2) hardCount = r.cnt;
        else if (r.rating === 3) goodCount = r.cnt;
        else if (r.rating === 4) easyCount = r.cnt;
    }

    const ratingDist: RatingDistributionData = {
        againCount,
        hardCount,
        goodCount,
        easyCount,
        totalCount: againCount + hardCount + goodCount + easyCount
    };

    const timeRow = await db.getFirstAsync<{ total_dur: number; cnt: number }>(
        "SELECT COALESCE(SUM(review_duration), 0) as total_dur, COUNT(*) as cnt " +
        "FROM review_logs WHERE review_duration > 0"
    );

    const totalStudyTimeMs = timeRow?.total_dur ?? 0;
    const timedReviewsCount = timeRow?.cnt ?? 0;
    const totalStudyTimeSeconds = totalStudyTimeMs / 1000.0;
    const avgSpeedSeconds = timedReviewsCount > 0 ? totalStudyTimeSeconds / timedReviewsCount : 0;

    const todayTimeRow = await db.getFirstAsync<{ total_dur: number; cnt: number }>(
        "SELECT COALESCE(SUM(review_duration), 0) as total_dur, COUNT(*) as cnt " +
        "FROM review_logs WHERE review_duration > 0 AND review >= ?",
        rolloverTs
    );

    const todayStudyTimeSeconds = (todayTimeRow?.total_dur ?? 0) / 1000.0;
    const todayTimedReviewsCount = todayTimeRow?.cnt ?? 0;

    const hourlyRows = await db.getAllAsync<{ hour_of_day: number; total_reviews: number; accuracy_pct: number }>(
        "SELECT " +
        "  CAST(STRFTIME('%H', review / 1000, 'unixepoch', 'localtime') AS INTEGER) AS hour_of_day, " +
        "  COUNT(*) AS total_reviews, " +
        "  ROUND((COUNT(CASE WHEN rating IN (3, 4) THEN 1 END) * 100.0) / COUNT(*), 1) AS accuracy_pct " +
        "FROM review_logs " +
        "GROUP BY hour_of_day " +
        "ORDER BY hour_of_day ASC"
    );

    const hourlyMap = new Map<number, { total: number; acc: number }>();
    for (const r of hourlyRows) {
        hourlyMap.set(r.hour_of_day, { total: r.total_reviews, acc: r.accuracy_pct });
    }

    const hourlyStats: HourlyStatItem[] = [];
    for (let h = 0; h < 24; h++) {
        const item = hourlyMap.get(h) ?? { total: 0, acc: 0 };
        const ampm = h >= 12 ? "PM" : "AM";
        const h12 = h % 12 === 0 ? 12 : h % 12;
        hourlyStats.push({
            hour: h,
            label: `${h12}${ampm}`,
            totalReviews: item.total,
            accuracyPct: item.acc
        });
    }

    const endTodayRolloverMs = rolloverTs + 86400000 - 1;

    const overdueRow = await db.getFirstAsync<{ cnt: number }>(
        "SELECT COUNT(*) as cnt FROM cards WHERE is_deleted = 0 AND state IN (1, 2, 3) AND due <= ?",
        [endTodayRolloverMs]
    );

    const forecastDays: ForecastItem[] = [];
    forecastDays.push({
        label: "Today",
        dateStr: todayStr,
        count: overdueRow?.cnt ?? 0,
        isOverdue: true
    });

    for (let dayOffset = 1; dayOffset < forecastRangeDays; dayOffset++) {
        const dayStartMs = rolloverTs + dayOffset * 86400000;
        const dayEndMs = dayStartMs + 86400000 - 1;
        const fDate = new Date(dayStartMs);

        const fRow = await db.getFirstAsync<{ cnt: number }>(
            "SELECT COUNT(*) as cnt FROM cards WHERE is_deleted = 0 AND state IN (1, 2, 3) AND due >= ? AND due <= ?",
            [dayStartMs, dayEndMs]
        );

        const dLabel = fDate.toLocaleDateString([], { weekday: "short" });
        forecastDays.push({
            label: dLabel,
            dateStr: getLocalYMD(fDate),
            count: fRow?.cnt ?? 0,
            isOverdue: false
        });
    }

    const cardRows = await db.getAllAsync<{ stability: number; difficulty: number }>(
        "SELECT stability, difficulty FROM cards WHERE is_deleted = 0 AND state IN (1, 2, 3)"
    );

    const sCounts = [0, 0, 0, 0, 0, 0, 0, 0];
    const dCounts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

    for (const c of cardRows) {
        const s = c.stability;
        if (s < 1) sCounts[0]++;
        else if (s < 3) sCounts[1]++;
        else if (s < 7) sCounts[2]++;
        else if (s < 30) sCounts[3]++;
        else if (s < 90) sCounts[4]++;
        else if (s < 365) sCounts[5]++;
        else if (s < 1095) sCounts[6]++;
        else sCounts[7]++;

        const d = c.difficulty;
        const dIdx = Math.min(9, Math.max(0, Math.floor(d - 1)));
        dCounts[dIdx]++;
    }

    const stabilityBins: HistogramBin[] = [
        { label: "<1d", count: sCounts[0] },
        { label: "1-3d", count: sCounts[1] },
        { label: "3-7d", count: sCounts[2] },
        { label: "7-30d", count: sCounts[3] },
        { label: "1-3m", count: sCounts[4] },
        { label: "3-12m", count: sCounts[5] },
        { label: "1-3y", count: sCounts[6] },
        { label: ">3y", count: sCounts[7] }
    ];

    const difficultyBins: HistogramBin[] = [
        { label: "1-2", count: dCounts[0] },
        { label: "2-3", count: dCounts[1] },
        { label: "3-4", count: dCounts[2] },
        { label: "4-5", count: dCounts[3] },
        { label: "5-6", count: dCounts[4] },
        { label: "6-7", count: dCounts[5] },
        { label: "7-8", count: dCounts[6] },
        { label: "8-9", count: dCounts[7] },
        { label: "9-10", count: dCounts[8] },
        { label: "10", count: dCounts[9] }
    ];

    return {
        totalRememberedFacts,
        currentStreak,
        longestStreak,
        todayReviewsCount,
        dailyGoalCards: globalCounts.totalDueToday,
        dueTodayCards: globalCounts.totalDueToday,
        heatmapDays,
        cardStateDist,
        leechCount,
        trueRetentionRate,
        ratingDist,
        totalStudyTimeSeconds,
        totalStudyTimeFormatted: formatDuration(totalStudyTimeSeconds),
        avgSpeedSeconds,
        avgSpeedFormatted: `${avgSpeedSeconds.toFixed(1)}s`,
        todayStudyTimeSeconds,
        todayStudyTimeFormatted: formatDuration(todayStudyTimeSeconds),
        todayTimedReviewsCount,
        hourlyStats,
        forecastDays,
        stabilityBins,
        difficultyBins
    };
}

export interface DailyProgressAndStreak {
    currentStreak: number;
    todayReviewsCount: number;
    dailyGoalCards: number;
    dueTodayCards: number;
}

export async function getUserDailyProgressAndStreak(
    db: SQLiteDatabase
): Promise<DailyProgressAndStreak> {
    const dayCutoffHours = await getDayCutoffHours(db);
    const cutoffOffsetSec = dayCutoffHours * 3600;

    const globalCounts = await getGlobalDueCountsLocal(db, dayCutoffHours);

    const heatmapRows = await db.getAllAsync<{ study_date: string; review_count: number }>(
        "SELECT " +
        `  DATE(review / 1000 - ${cutoffOffsetSec}, 'unixepoch', 'localtime') AS study_date, ` +
        "  COUNT(*) AS review_count " +
        "FROM review_logs " +
        "GROUP BY study_date " +
        "ORDER BY study_date ASC"
    );

    const dateMap = new Map<string, number>();
    for (const r of heatmapRows) {
        if (r.study_date) {
            dateMap.set(r.study_date, r.review_count);
        }
    }

    const rolloverTs = getRolloverTimestamp(new Date(), dayCutoffHours);
    const studyDayDate = new Date(rolloverTs);
    const todayStr = getLocalYMD(studyDayDate);
    const todayReviewsCount = globalCounts.studiedToday;

    let currentStreak = 0;
    if (dateMap.size > 0) {
        const yesterday = new Date(studyDayDate);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = getLocalYMD(yesterday);

        let checkDate = new Date(studyDayDate);
        if (!dateMap.has(todayStr) && dateMap.has(yesterdayStr)) {
            checkDate = yesterday;
        }

        while (dateMap.has(getLocalYMD(checkDate))) {
            currentStreak += 1;
            checkDate.setDate(checkDate.getDate() - 1);
        }
    }

    return {
        currentStreak,
        todayReviewsCount,
        dailyGoalCards: globalCounts.totalDueToday,
        dueTodayCards: globalCounts.totalDueToday
    };
}

