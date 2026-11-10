-- Accent-insensitive search (e.g. "joao" finds "João"), used by GET /customers?search=
CREATE EXTENSION IF NOT EXISTS unaccent;
