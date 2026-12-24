ALTER TABLE scenes ADD COLUMN light TEXT; -- {on, dark}: visión por personaje y escenario a oscuras
ALTER TABLE tokens ADD COLUMN light REAL NOT NULL DEFAULT 0; -- casillas que ilumina lo que lleva
