CREATE TYPE "public"."attendance_status" AS ENUM('compareceu', 'faltou', 'desmarcou');--> statement-breakpoint
CREATE TYPE "public"."price_policy" AS ENUM('divulgacao_direta', 'referencia_autorizada', 'uso_interno', 'confirmar_com_mel');--> statement-breakpoint
CREATE TYPE "public"."sales_strategy" AS ENUM('padrao', 'A', 'B');--> statement-breakpoint
CREATE TYPE "public"."treatment_status" AS ENUM('sem_plano', 'proposto', 'aceito', 'aceito_parcial', 'recusado');--> statement-breakpoint
CREATE TABLE "price_disclosures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"message_id" uuid,
	"item_key" text NOT NULL,
	"amount_brl" numeric(10, 2) NOT NULL,
	"patient_turn" integer NOT NULL,
	"patient_asked" boolean NOT NULL,
	"need_understood" boolean,
	"stage" text,
	"strategy" "sales_strategy" NOT NULL,
	"sent_by" "message_sender" DEFAULT 'ia' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "price_items" (
	"key" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"value_brl" numeric(10, 2),
	"unit" text,
	"policy" "price_policy" NOT NULL,
	"guidance" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "revenue_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid NOT NULL,
	"amount_brl" numeric(10, 2) NOT NULL,
	"description" text,
	"received_on" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD COLUMN "consult_price_informed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "appointment_requests" ADD COLUMN "attendance" "attendance_status";--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "treatment_status" "treatment_status";--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "treatment_proposed_brl" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "satisfaction" integer;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "strategy" "sales_strategy" DEFAULT 'padrao' NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "procedure_interest" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "price_asked_turn" integer;--> statement-breakpoint
ALTER TABLE "price_disclosures" ADD CONSTRAINT "price_disclosures_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_disclosures" ADD CONSTRAINT "price_disclosures_message_id_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revenue_entries" ADD CONSTRAINT "revenue_entries_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "price_disclosures_conv_idx" ON "price_disclosures" USING btree ("conversation_id");--> statement-breakpoint
CREATE INDEX "revenue_contact_idx" ON "revenue_entries" USING btree ("contact_id");--> statement-breakpoint
-- Bloco 3: as seções abaixo foram reescritas com os dados do guia interno. Versões editadas no painel
-- ficam preservadas no histórico (podem ser carregadas de volta em Ajustes > Versões anteriores).
INSERT INTO "prompt_section_versions" ("key", "content", "note")
  SELECT "key", "content", 'Versão anterior ao guia interno (substituída no bloco 3)' FROM "prompt_sections"
  WHERE "key" IN ('estrategia', 'consultorio', 'valores', 'procedimentos', 'objecoes', 'exemplos');--> statement-breakpoint
DELETE FROM "prompt_sections" WHERE "key" IN ('estrategia', 'consultorio', 'valores', 'procedimentos', 'objecoes', 'exemplos');
