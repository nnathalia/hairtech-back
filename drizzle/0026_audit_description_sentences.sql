-- Older audit descriptions were parts separated by "; " ("Mariana Costa; campos: Telefone,
-- Observações"). Rewrite them as the sentences the API writes now ("Alterou telefone e
-- observações de "Mariana Costa"."), and name appointments with the date as 20/11/2026 às 14:00.
-- Access (Autenticação) and billing (Faturamento) entries are already sentences and stay as they are.
CREATE FUNCTION "audit_sentence"(p_action text, p_name text, p_rest text) RETURNS text
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  part text;
  labels text[];
  fields text;
  new_status text;
  automatic boolean := false;
  notes text := '';
  rec text;
  result text;
  n int;
BEGIN
  rec := CASE WHEN coalesce(p_name, '') = '' THEN 'um registro' ELSE '"' || p_name || '"' END;
  IF coalesce(p_rest, '') <> '' THEN
    FOREACH part IN ARRAY string_to_array(p_rest, '; ') LOOP
      IF part LIKE 'campos: %' THEN
        -- "Telefone, Observações" -> "telefone e observações"
        SELECT array_agg(lower(left(x, 1)) || substr(x, 2) ORDER BY i) INTO labels
        FROM unnest(string_to_array(substr(part, 9), ', ')) WITH ORDINALITY AS t(x, i);
        n := array_length(labels, 1);
        fields := CASE
          WHEN n = 1 THEN labels[1]
          ELSE array_to_string(labels[1:n - 1], ', ') || ' e ' || labels[n]
        END;
      ELSIF part LIKE 'novo status: %' THEN
        new_status := substr(part, 14);
        IF new_status LIKE '% (automático)' THEN
          automatic := true;
          new_status := left(new_status, length(new_status) - 13);
        END IF;
      ELSIF part LIKE 'status anterior: %' THEN
        notes := notes || ' Status anterior: ' || substr(part, 18) || '.';
      ELSIF part LIKE 'perfil: % → %' THEN
        notes := notes || ' Perfil mudou de ' || replace(substr(part, 9), ' → ', ' para ') || '.';
      ELSE
        notes := notes || ' ' || upper(left(part, 1)) || substr(part, 2) || '.';
      END IF;
    END LOOP;
  END IF;
  result := CASE
    WHEN p_action = 'Criar' THEN 'Cadastrou ' || rec || '.'
    WHEN p_action = 'Excluir' THEN 'Excluiu ' || rec || '.'
    WHEN p_action = 'Reenviar primeiro acesso' THEN 'Reenviou o link de primeiro acesso.'
    WHEN p_action = 'Alterar status' AND automatic
      THEN 'Status de ' || rec || ' alterado automaticamente para ' || new_status || '.'
    WHEN p_action = 'Alterar status' AND new_status IS NOT NULL
      THEN 'Alterou o status de ' || rec || ' para ' || new_status || '.'
    WHEN p_action = 'Alterar status' THEN 'Alterou o status de ' || rec || '.'
    WHEN fields IS NOT NULL THEN 'Alterou ' || fields || ' de ' || rec || '.'
    ELSE 'Editou ' || rec || '.'
  END || notes;
  RETURN CASE WHEN length(result) <= 1000 THEN result ELSE left(result, 999) || '…' END;
END;
$$;--> statement-breakpoint
WITH old AS (
  SELECT "id", "module", "action", "description",
    -- The record's name starts the text: the saved target name, or the first part when there is
    -- none (default shift and work days have no id); "registro" had no name
    CASE
      WHEN "description" = 'registro' THEN NULL
      WHEN "target_name" IS NOT NULL AND ("description" = "target_name"
        OR left("description", length("target_name") + 2) = "target_name" || '; ') THEN "target_name"
      ELSE split_part("description", '; ', 1)
    END AS "name"
  FROM "audit_logs"
  WHERE "module" NOT IN ('Autenticação', 'Faturamento')
    AND "action" IN ('Criar', 'Editar', 'Editar faixas', 'Excluir', 'Alterar status', 'Reenviar primeiro acesso')
    -- The new sentences end in "." (or "…" when cut): those are already converted
    AND right("description", 1) NOT IN ('.', '…')
),
named AS (
  SELECT "id", "action", "name" AS "old_name",
    CASE WHEN "name" IS NULL THEN NULL ELSE substr("description", length("name") + 3) END AS "rest",
    CASE
      WHEN "module" = 'Agendamentos' THEN regexp_replace("name",
        ', ([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}:[0-9]{2})$', ', \3/\2/\1 às \4')
      ELSE "name"
    END AS "name"
  FROM old
)
UPDATE "audit_logs" AS a SET
  "description" = "audit_sentence"(named."action", named."name", named."rest"),
  -- The appointments' new date format, and the name of targets that had none saved
  "target_name" = CASE
    WHEN a."target_name" IS NULL OR a."target_name" = named."old_name" THEN left(named."name", 300)
    ELSE a."target_name"
  END
FROM named
WHERE a."id" = named."id";--> statement-breakpoint
DROP FUNCTION "audit_sentence"(text, text, text);
