-- Full-text search index for the directory, so a search no longer reads every listing and every
-- tag. In November 2026 the old LIKE search read about 13,500 rows per search on 501 listings,
-- 60% of the month's Turso reads.
--
-- The trigram tokenizer matches any run of 3+ characters anywhere in a word, case-insensitively,
-- so "hous" still finds "Housing" exactly as the old search did. One row per listing; rowid is
-- resources.id; tags are joined into one column. Triggers below keep it in step with every edit.
-- Only adds a table and triggers: existing listings are read, never changed.
CREATE VIRTUAL TABLE `resources_fts` USING fts5(
  name, services, mission, address, notes, tags,
  tokenize = 'trigram'
);
--> statement-breakpoint
INSERT INTO `resources_fts` (rowid, name, services, mission, address, notes, tags)
SELECT r.id, r.name, r.services, r.mission, r.address, r.notes,
  (SELECT group_concat(t.name, ' | ') FROM resource_tags rt JOIN tags t ON t.id = rt.tag_id
   WHERE rt.resource_id = r.id)
FROM `resources` r;
--> statement-breakpoint
CREATE TRIGGER `resources_fts_insert` AFTER INSERT ON `resources` BEGIN
  INSERT INTO resources_fts (rowid, name, services, mission, address, notes, tags)
  VALUES (new.id, new.name, new.services, new.mission, new.address, new.notes,
    (SELECT group_concat(t.name, ' | ') FROM resource_tags rt JOIN tags t ON t.id = rt.tag_id
     WHERE rt.resource_id = new.id));
END;
--> statement-breakpoint
CREATE TRIGGER `resources_fts_update` AFTER UPDATE OF name, services, mission, address, notes ON `resources` BEGIN
  UPDATE resources_fts
  SET name = new.name, services = new.services, mission = new.mission, address = new.address, notes = new.notes
  WHERE rowid = new.id;
END;
--> statement-breakpoint
CREATE TRIGGER `resources_fts_delete` AFTER DELETE ON `resources` BEGIN
  DELETE FROM resources_fts WHERE rowid = old.id;
END;
--> statement-breakpoint
CREATE TRIGGER `resource_tags_fts_insert` AFTER INSERT ON `resource_tags` BEGIN
  UPDATE resources_fts
  SET tags = (SELECT group_concat(t.name, ' | ') FROM resource_tags rt JOIN tags t ON t.id = rt.tag_id
              WHERE rt.resource_id = new.resource_id)
  WHERE rowid = new.resource_id;
END;
--> statement-breakpoint
CREATE TRIGGER `resource_tags_fts_delete` AFTER DELETE ON `resource_tags` BEGIN
  UPDATE resources_fts
  SET tags = (SELECT group_concat(t.name, ' | ') FROM resource_tags rt JOIN tags t ON t.id = rt.tag_id
              WHERE rt.resource_id = old.resource_id)
  WHERE rowid = old.resource_id;
END;
--> statement-breakpoint
CREATE TRIGGER `tags_fts_rename` AFTER UPDATE OF name ON `tags` BEGIN
  UPDATE resources_fts
  SET tags = (SELECT group_concat(t.name, ' | ') FROM resource_tags rt JOIN tags t ON t.id = rt.tag_id
              WHERE rt.resource_id = resources_fts.rowid)
  WHERE rowid IN (SELECT resource_id FROM resource_tags WHERE tag_id = new.id);
END;
