import { SQLiteDatabase } from "expo-sqlite";
import * as Crypto from "expo-crypto";
import { createEmptyCard } from "ts-fsrs";
import { CardMode, CardPayload, Deck } from "../../types";
import { SupportedLanguage } from "./i18n";
import { setNoteTagsLocal } from "./tags";

interface TutorialCardTemplate {
    cardType: CardMode;
    activeClozeIndex: number;
    payload: CardPayload;
}

interface TutorialDeckTemplate {
    title: string;
    description: string;
    tag: string;
    cards: TutorialCardTemplate[];
}

const TUTORIAL_DECK_TEMPLATES: Record<SupportedLanguage, TutorialDeckTemplate> = {
    id: {
        title: "Panduan Synapz (Mulai di Sini)",
        description: "Dek latihan 5 kartu untuk mengenal algoritma FSRS dan cara membuat berbagai tipe kartu di Synapz.",
        tag: "panduan",
        cards: [
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "Apa itu **FSRS** dan bagaimana cara memilih 4 tombol penilaian di bawah?",
                    back: "**FSRS** menjadwalkan ulang kartu tepat sebelum Anda lupa sesuai daya ingat.\n\n**Ulangi** = lupa (ulang cepat)\n\n**Sulit** = ingat tapi ragu (jeda singkat)\n\n**Baik** = ingat lancar (jeda optimal)\n\n**Mudah** = sangat hafal (jeda terpanjang)"
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "Di mana melihat metrik **FSRS** per kartu dan apa itu kartu **Leech**?",
                    back: "Saat belajar, ketuk **⋮ → Lihat statistik** untuk memantau **Daya Ingat (%)**, **Stabilitas**, dan **Kesulitan** kartu.\n\nKartu yang sering salah (≥ 8 kali lupa) ditandai **Leech** agar Anda pertimbangkan untuk dipecah atau ditulis ulang."
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "Bagaimana langkah membuat kartu **Tanya Jawab (T & J)** baru?",
                    back: "Ketuk **+** di Beranda lalu pilih **Kartu baru**.\n\nPilih **Dek** dan tipe **T & J**, isi bagian **Depan** dan **Belakang** (mendukung Markdown & rumus matematika), cek lewat ikon **Mata**, lalu simpan dengan **✓**."
                }
            },
            {
                cardType: "Cloze Deletion",
                activeClozeIndex: 1,
                payload: {
                    text: "Kartu **Cloze** menyembunyikan bagian teks penting untuk melatih {{c1::ingatan aktif}}.\n\nUntuk membuatnya: pilih tipe **Cloze**, tulis kalimat, blok kata kunci, lalu tekan tombol **Cloze**."
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "Bagaimana cara memakai **Penutupan Gambar** dan **Buat dengan AI**?",
                    back: "Pilih tipe **Gambar**, unggah diagram atau catatan visual, gunakan **Zoom & Geser (+/− atau cubit)** untuk detail kecil, lalu gambar kotak penutup atau jalankan **OCR AI** otomatis.\n\nUntuk tipe **T & J** dan **Cloze**, tekan **Buat dengan AI** guna menghasilkan kartu langsung dari prompt, PDF, DOCX, atau PPT."
                }
            }
        ]
    },
    en: {
        title: "Synapz Guide (Start Here)",
        description: "5-card practice deck explaining FSRS scheduling and how to create every card type in Synapz.",
        tag: "tutorial",
        cards: [
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "What is **FSRS** and how do the 4 rating buttons below work?",
                    back: "**FSRS** schedules each review right before you forget, adapted to your memory.\n\n**Again** = forgot (repeats soon)\n\n**Hard** = recalled with effort (shorter gap)\n\n**Good** = recalled smoothly (optimal gap)\n\n**Easy** = effortless (longest gap)"
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "Where can you inspect per-card **FSRS** metrics, and what is a **Leech** card?",
                    back: "While studying, tap **⋮ → Show stats** to check **Retrievability (%)**, **Stability**, and **Difficulty**.\n\nCards missed repeatedly (≥ 8 lapses) trigger a **Leech** warning so you can simplify or rewrite them."
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "How do you create a **Question & Answer (Q & A)** flashcard?",
                    back: "Tap **+** on Home and choose **New card**.\n\nSelect a **Deck** and **Q & A**, enter **Front** and **Back** (with Markdown & math support), check the **Eye** preview, then tap **✓** to save."
                }
            },
            {
                cardType: "Cloze Deletion",
                activeClozeIndex: 1,
                payload: {
                    text: "**Cloze** cards hide key phrases inside a sentence to train {{c1::active recall}}.\n\nTo make one: pick **Cloze**, write your sentence, highlight a key term, and tap the **Cloze** button."
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "How do **Image Occlusion** and **Generate With AI** work?",
                    back: "Choose **Image**, upload a diagram or visual note, use **Zoom & Pan (+/− or pinch)** for fine labels, then draw mask boxes or run automatic **AI OCR**.\n\nFor **Q & A** and **Cloze**, tap **Generate With AI** to create cards from a prompt, PDF, DOCX, or PPT file."
                }
            }
        ]
    },
    ja: {
        title: "Synapz ガイド（ここから開始）",
        description: "FSRS アルゴリズムと各種カードの作成方法を学べる5枚構成の練習デッキです。",
        tag: "ガイド",
        cards: [
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "**FSRS** とは何ですか？下の4つの評価ボタンはどう使いますか？",
                    back: "**FSRS** は記憶が薄れる直前の最適なタイミングでカードを自動出題します。\n\n**もう一度** = 忘れた（すぐ再出題）\n\n**難しい** = 思い出したが不安（短めの間隔）\n\n**正解** = スムーズに思い出した（最適な間隔）\n\n**簡単** = 一瞬で思い出せた（最長の間隔）"
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "カードごとの **FSRS** 指標の確認方法と、**Leech** カードとは何ですか？",
                    back: "学習中に **⋮ → 情報と統計** をタップすると、**想起確率 (%)**・**安定度**・**難易度** を確認できます。\n\n何度も間違えるカード（8回以上忘却）は **Leech** 警告が表示され、分割や書き直しの目安になります。"
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "**一問一答 (Q & A)** カードの作り方は？",
                    back: "ホームの **+** をタップして **新しいカード** を選びます。\n\n**デッキ** と **Q & A** を選び、**表面** と **裏面**（Markdown・数式対応）を入力し、**目** アイコンでプレビューして **✓** で保存します。"
                }
            },
            {
                cardType: "Cloze Deletion",
                activeClozeIndex: 1,
                payload: {
                    text: "**穴埋め (Cloze)** カードは文中の重要語句を隠して {{c1::能動的想起 (Active Recall)}} を鍛えます。\n\n作り方：**穴埋め** を選び、文を入力してキーワードを範囲選択し、**穴埋め** ボタンを押します。"
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "**画像穴埋め** と **AI で生成** はどのように使いますか？",
                    back: "**画像** を選び、図表やノート画像をアップロードして **ズームと移動（+/− またはピンチ）** で細部を拡大し、隠し枠を描くか自動 **AI OCR** を実行します。\n\n**Q & A** と **穴埋め** では **AI で生成** からテキストや PDF・DOCX・PPT ファイルからカードを一括生成できます。"
                }
            }
        ]
    },
    zh: {
        title: "Synapz 指南（从这里开始）",
        description: "包含 5 张卡片的练习牌组，带您快速掌握 FSRS 调度算法与各类卡片创建方法。",
        tag: "指南",
        cards: [
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "什么是 **FSRS**，下方的 4 个评分按钮该如何选择？",
                    back: "**FSRS** 会根据您的记忆曲线，在即将遗忘前安排最合适的复习时间。\n\n**重来** = 忘记了（立即重新出现）\n\n**困难** = 费力想起（缩短间隔）\n\n**良好** = 顺利想起（最佳标准间隔）\n\n**简单** = 毫不费力（最长间隔）"
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "在哪里查看单张卡片的 **FSRS** 指标？什么是 **顽固卡片 (Leech)**？",
                    back: "学习时点击 **⋮ → 信息与统计** 即可查看 **提取率 (%)**、**稳定度** 和 **难度**。\n\n反复出错（遗忘 ≥ 8 次）的卡片会被标记为 **Leech（顽固卡片）**，提醒您将其拆简或重写。"
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "如何创建一张 **问答 (Q & A)** 闪卡？",
                    back: "点击首页底部的 **+**，选择 **新卡片**。\n\n选择 **牌组** 与 **问答** 类型，填写 **正面** 和 **背面**（支持 Markdown 与数学公式），点击 **眼睛** 图标预览效果，然后点击 **✓** 保存。"
                }
            },
            {
                cardType: "Cloze Deletion",
                activeClozeIndex: 1,
                payload: {
                    text: "**填空 (Cloze)** 卡片会隐藏句子中的关键短语，训练您的 {{c1::主动回忆能力}}。\n\n创建方法：选择 **填空** 类型，输入句子后选中关键词并点击 **填空** 按钮。"
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "**图像遮挡** 和 **AI 生成** 如何使用？",
                    back: "选择 **图像** 类型并上传图表或笔记图片，使用 **缩放与移动（+/− 或双指捏合）** 定位细节后绘制遮挡框，或运行自动 **AI OCR** 识别。\n\n在 **问答** 与 **填空** 模式下，点击 **AI 生成** 即可通过提示词、PDF、DOCX 或 PPT 自动生成卡片。"
                }
            }
        ]
    },
    es: {
        title: "Guía de Synapz (Empieza Aquí)",
        description: "Mazo de práctica de 5 tarjetas para conocer el algoritmo FSRS y crear cada tipo de tarjeta en Synapz.",
        tag: "guia",
        cards: [
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "¿Qué es **FSRS** y cómo funcionan los 4 botones de calificación de abajo?",
                    back: "**FSRS** programa cada repaso justo antes de que olvides, adaptado a tu memoria.\n\n**Otra vez** = olvidada (se repite pronto)\n\n**Difícil** = recordada con esfuerzo (intervalo más corto)\n\n**Bien** = recordada con fluidez (intervalo óptimo)\n\n**Fácil** = sin esfuerzo (intervalo más largo)"
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "¿Dónde ver las métricas **FSRS** de cada tarjeta y qué es una tarjeta **Leech**?",
                    back: "Mientras estudias, toca **⋮ → Info y Estadísticas** para revisar la **Recuperabilidad (%)**, **Estabilidad** y **Dificultad**.\n\nLas tarjetas falladas repetidamente (≥ 8 olvidos) muestran un aviso **Leech** para ayudarte a dividirlas o reescribirlas."
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "¿Cómo se crea una tarjeta de **Pregunta y Respuesta (P y R)**?",
                    back: "Toca **+** en Inicio y elige **Nueva tarjeta**.\n\nElige un **Mazo** y **P y R**, completa **Anverso** y **Reverso** (compatible con Markdown y fórmulas), revisa el icono del **Ojo** y toca **✓** para guardar."
                }
            },
            {
                cardType: "Cloze Deletion",
                activeClozeIndex: 1,
                payload: {
                    text: "Las tarjetas **Cloze** ocultan términos clave en una frase para entrenar el {{c1::recuerdo activo}}.\n\nPara crear una: elige **Cloze**, escribe tu oración, selecciona una palabra clave y pulsa el botón **Cloze**."
                }
            },
            {
                cardType: "Question and Answer",
                activeClozeIndex: 0,
                payload: {
                    front: "¿Cómo funcionan **Oclusión de Imagen** y **Generar con IA**?",
                    back: "Elige **Imagen**, sube un diagrama o apunte visual, usa **Zoom y Mover (+/− o pellizcar)** para ajustar detalles y dibuja recuadros o ejecuta **OCR IA**.\n\nPara **P y R** y **Cloze**, pulsa **Generar con IA** para crear tarjetas desde un texto, PDF, DOCX o PPT."
                }
            }
        ]
    }
};

async function insertTemplateCards(
    db: SQLiteDatabase,
    deckId: string,
    template: TutorialDeckTemplate,
    baseTime: number
): Promise<void> {
    for (let index = 0; index < template.cards.length; index++) {
        const cardTemplate = template.cards[index];
        const noteId = Crypto.randomUUID();
        const cardId = Crypto.randomUUID();
        const cardTs = baseTime - index * 1000;
        const emptyCard = createEmptyCard(new Date(cardTs));
        const payloadStr = JSON.stringify(cardTemplate.payload);

        await db.runAsync(
            "INSERT INTO notes (id, deck_id, card_type, payload, tags, updated_at, is_deleted, is_dirty) " +
            "VALUES (?, ?, ?, ?, ?, ?, 0, 1)",
            [noteId, deckId, cardTemplate.cardType, payloadStr, template.tag, cardTs]
        );

        await db.runAsync(
            "INSERT INTO cards (" +
            "  id, note_id, active_cloze_index, " +
            "  due, stability, difficulty, elapsed_days, scheduled_days, " +
            "  reps, lapses, state, last_review, updated_at, is_deleted, is_dirty" +
            ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)",
            [
                cardId,
                noteId,
                cardTemplate.activeClozeIndex,
                emptyCard.due.getTime(),
                emptyCard.stability,
                emptyCard.difficulty,
                emptyCard.elapsed_days,
                emptyCard.scheduled_days,
                emptyCard.reps,
                emptyCard.lapses,
                emptyCard.state,
                emptyCard.last_review ? emptyCard.last_review.getTime() : null,
                cardTs
            ]
        );

        try {
            await setNoteTagsLocal(db, noteId, [template.tag]);
        } catch {}
    }
}

async function getUnreviewedTutorialDeckState(
    db: SQLiteDatabase,
    deckId: string
): Promise<{ title: string; noteIds: string[]; firstPayload: string | null } | null> {
    if (!deckId) return null;

    const deckRow = await db.getFirstAsync<{ id: string; title: string }>(
        "SELECT id, title FROM decks WHERE id = ? AND is_deleted = 0",
        [deckId]
    );

    if (!deckRow) return null;

    const isKnownTutorialTitle = Object.values(TUTORIAL_DECK_TEMPLATES).some(
        (tpl) => tpl.title === deckRow.title
    );

    if (!isKnownTutorialTitle) return null;

    const reviewCountRow = await db.getFirstAsync<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM review_logs rl " +
        "JOIN cards c ON rl.card_id = c.id " +
        "JOIN notes n ON c.note_id = n.id " +
        "WHERE n.deck_id = ?",
        [deckId]
    );

    if ((reviewCountRow?.cnt ?? 0) > 0) {
        return null;
    }

    const noteRows = await db.getAllAsync<{ id: string; payload: string }>(
        "SELECT id, payload FROM notes WHERE deck_id = ? AND is_deleted = 0 ORDER BY updated_at DESC",
        [deckId]
    );

    return {
        title: deckRow.title,
        noteIds: noteRows.map((r) => r.id),
        firstPayload: noteRows[0]?.payload ?? null
    };
}

export async function createTutorialDemoDeck(
    db: SQLiteDatabase,
    language: SupportedLanguage
): Promise<Deck> {
    const template = TUTORIAL_DECK_TEMPLATES[language] ?? TUTORIAL_DECK_TEMPLATES.en;
    const deckId = Crypto.randomUUID();
    const baseTime = Date.now();

    await db.withTransactionAsync(async () => {
        await db.runAsync(
            "INSERT INTO decks (id, title, description, updated_at, is_deleted, is_dirty) VALUES (?, ?, ?, ?, 0, 1)",
            [deckId, template.title, template.description, baseTime]
        );

        await insertTemplateCards(db, deckId, template, baseTime);
    });

    return {
        id: deckId,
        title: template.title,
        description: template.description,
        updatedAt: new Date(baseTime),
        isDeleted: false
    };
}

export async function syncTutorialDemoDeckLanguage(
    db: SQLiteDatabase,
    deckId: string,
    targetLanguage: SupportedLanguage
): Promise<boolean> {
    const targetTemplate = TUTORIAL_DECK_TEMPLATES[targetLanguage] ?? TUTORIAL_DECK_TEMPLATES.en;
    const state = await getUnreviewedTutorialDeckState(db, deckId);

    if (!state || state.title === targetTemplate.title) {
        return false;
    }

    if (state.noteIds.length !== targetTemplate.cards.length) {
        return false;
    }

    const baseTime = Date.now();

    await db.withTransactionAsync(async () => {
        await db.runAsync(
            "UPDATE decks SET title = ?, description = ?, updated_at = ?, is_dirty = 1 WHERE id = ?",
            [targetTemplate.title, targetTemplate.description, baseTime, deckId]
        );

        for (let index = 0; index < state.noteIds.length; index++) {
            const noteId = state.noteIds[index];
            const cardTemplate = targetTemplate.cards[index];
            const cardTs = baseTime - index * 1000;
            const payloadStr = JSON.stringify(cardTemplate.payload);

            await db.runAsync(
                "UPDATE notes SET payload = ?, tags = ?, updated_at = ?, is_dirty = 1 WHERE id = ?",
                [payloadStr, targetTemplate.tag, cardTs, noteId]
            );

            await db.runAsync(
                "UPDATE cards SET updated_at = ?, is_dirty = 1 WHERE note_id = ? AND is_deleted = 0",
                [cardTs, noteId]
            );

            try {
                await setNoteTagsLocal(db, noteId, [targetTemplate.tag]);
            } catch {}
        }
    });

    return true;
}

export async function upgradeTutorialDemoDeckIfUnreviewed(
    db: SQLiteDatabase,
    deckId: string,
    language: SupportedLanguage
): Promise<boolean> {
    const targetTemplate = TUTORIAL_DECK_TEMPLATES[language] ?? TUTORIAL_DECK_TEMPLATES.en;
    const state = await getUnreviewedTutorialDeckState(db, deckId);

    if (!state) {
        return false;
    }

    const matchesCurrentFirstCard = Object.values(TUTORIAL_DECK_TEMPLATES).some(
        (tpl) => state.firstPayload === JSON.stringify(tpl.cards[0].payload)
    );

    if (state.noteIds.length === targetTemplate.cards.length && matchesCurrentFirstCard) {
        return false;
    }

    const baseTime = Date.now();

    await db.withTransactionAsync(async () => {
        await db.runAsync(
            "UPDATE cards SET is_deleted = 1, updated_at = ?, is_dirty = 1 WHERE note_id IN (SELECT id FROM notes WHERE deck_id = ?)",
            [baseTime, deckId]
        );

        await db.runAsync(
            "UPDATE notes SET is_deleted = 1, updated_at = ?, is_dirty = 1 WHERE deck_id = ?",
            [baseTime, deckId]
        );

        await db.runAsync(
            "UPDATE decks SET title = ?, description = ?, updated_at = ?, is_dirty = 1 WHERE id = ?",
            [targetTemplate.title, targetTemplate.description, baseTime, deckId]
        );

        await insertTemplateCards(db, deckId, targetTemplate, baseTime);
    });

    return true;
}
