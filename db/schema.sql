PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS site_content (
  content_key TEXT PRIMARY KEY,
  content_value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS properties (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  code TEXT,
  city TEXT,
  property_type TEXT,
  transaction_types_json TEXT NOT NULL DEFAULT '[]',
  price_sale REAL,
  price_rent REAL,
  condominium REAL,
  area_land REAL,
  area_built REAL,
  area_useful REAL,
  bedrooms INTEGER,
  suites INTEGER,
  bathrooms INTEGER,
  parking INTEGER,
  availability TEXT,
  description TEXT NOT NULL DEFAULT '',
  features_json TEXT NOT NULL DEFAULT '[]',
  gallery_json TEXT NOT NULL DEFAULT '[]',
  thumbnail_key TEXT,
  video_url TEXT,
  featured INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  source_date TEXT
);

CREATE INDEX IF NOT EXISTS idx_properties_city ON properties(city);
CREATE INDEX IF NOT EXISTS idx_properties_type ON properties(property_type);
CREATE INDEX IF NOT EXISTS idx_properties_sale_price ON properties(price_sale);
CREATE INDEX IF NOT EXISTS idx_properties_rent_price ON properties(price_rent);
CREATE INDEX IF NOT EXISTS idx_properties_featured ON properties(featured, published);

CREATE TABLE IF NOT EXISTS media_assets (
  media_key TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL,
  byte_length INTEGER NOT NULL,
  width INTEGER,
  height INTEGER
);

CREATE TABLE IF NOT EXISTS media_chunks (
  media_key TEXT NOT NULL,
  part INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (media_key, part),
  FOREIGN KEY (media_key) REFERENCES media_assets(media_key) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_media_chunks_key ON media_chunks(media_key, part);
