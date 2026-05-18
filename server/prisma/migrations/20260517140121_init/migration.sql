-- CreateEnum
CREATE TYPE "CardType" AS ENUM ('QNA', 'CLOZE', 'IMAGE_OCCLUSION');

-- CreateTable
CREATE TABLE "cards" (
    "id" TEXT NOT NULL,
    "type" "CardType" NOT NULL,
    "front" TEXT NOT NULL,
    "back" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "occlusion_boxes" (
    "id" TEXT NOT NULL,
    "card_id" TEXT NOT NULL,
    "points" TEXT NOT NULL,

    CONSTRAINT "occlusion_boxes_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "occlusion_boxes" ADD CONSTRAINT "occlusion_boxes_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
