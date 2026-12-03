-- "Falha no envio de e-mail" entries were written as "Link de primeiro acesso não enviado para
-- Name (id)". Move the user to the target (the id, when it is still in the text, and the name)
-- and rewrite the text as the sentence the API writes now:
-- 'Não foi possível enviar o link de primeiro acesso para "Name".'
WITH old AS (
  SELECT "id",
    (regexp_match("description",
      '^Link de primeiro acesso não enviado para (.*?)(?: \(([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\))?$'
    )) AS "m"
  FROM "audit_logs"
  WHERE "action" = 'Falha no envio de e-mail'
    AND "description" LIKE 'Link de primeiro acesso não enviado para %'
)
UPDATE "audit_logs" AS a SET
  "target_id" = coalesce(a."target_id", old."m"[2]::uuid),
  "target_name" = left(old."m"[1], 300),
  "description" = left('Não foi possível enviar o link de primeiro acesso para "' || old."m"[1] || '".', 1000)
FROM old
WHERE a."id" = old."id" AND old."m" IS NOT NULL;
