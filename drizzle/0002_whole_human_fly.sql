ALTER TABLE "messages" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
WITH ordered_messages AS (
  SELECT
    "conversation_id",
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "conversation_id"
      ORDER BY
        "created_at",
        CASE WHEN "role" = 'user' THEN 0 ELSE 1 END,
        "id"
    ) - 1 AS "position"
  FROM "messages"
)
UPDATE "messages"
SET "position" = "ordered_messages"."position"
FROM "ordered_messages"
WHERE "messages"."conversation_id" = "ordered_messages"."conversation_id"
  AND "messages"."id" = "ordered_messages"."id";--> statement-breakpoint
CREATE INDEX "messages_conversation_position_idx" ON "messages" USING btree ("conversation_id","position");