-- Bosh sahifa bannerlari uchun motivatsion rasmlar (web/public/banners)
UPDATE banners SET image_url = '/banners/attestatsiya.svg' WHERE image_url IS NULL AND link_url = '/attestatsiya';
UPDATE banners SET image_url = '/banners/kiberxavfsizlik.svg' WHERE image_url IS NULL AND title_uz LIKE 'Kiberxavfsizlik%';
UPDATE banners SET image_url = '/banners/python.svg' WHERE image_url IS NULL AND title_uz LIKE 'Python%';
