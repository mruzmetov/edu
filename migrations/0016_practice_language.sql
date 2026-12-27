-- 0016: mashq tili. Har tilning klaviaturasi va zaif harflari alohida hisoblanadi (rus "а" si va o'zbek "a" si aralashmasin).
-- Mashqning o'zida til labs.practice_json ichida ("alphabet"); asosiy til yangi o'zbek lotini.
ALTER TABLE practice_results ADD COLUMN lang TEXT NOT NULL DEFAULT 'uz-new';
