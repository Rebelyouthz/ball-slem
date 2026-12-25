CREATE TABLE racers (player TEXT NOT NULL PRIMARY KEY, attempt TEXT NOT NULL, started INTEGER NOT NULL, submitted INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE runs (season INTEGER NOT NULL, player TEXT NOT NULL, alias TEXT NOT NULL, metres INTEGER NOT NULL, PRIMARY KEY (season,player));
--> statement-breakpoint
CREATE INDEX by_depth ON runs(season,metres DESC);
