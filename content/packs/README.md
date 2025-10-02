
# Game Packs for "Эрудит-баттл"
Generated: 2025-09-30T21:24:46.555417Z

## Contents
- 50 packs: `pack_001.json` ... `pack_050.json`
- Rounds per pack: BLITZ, FACT_MYTH, TIMELINE, ODD_ONE_OUT, COMMON_LINK, GEOMAP, FINAL, plus MELODY/SCENE stubs.

## Integration (Backend API)
1) Import via HTTP:
   POST /api/admin/questions/import
   Body: JSON file contents (one pack per request or batch array).

2) Media upload (optional):
   POST /api/admin/media/upload -> returns MediaAsset { id, url }
   Then, in admin UI, map returned `MediaAsset.id` to `clipId`/`stillId` in MELODY/SCENE questions.

3) Query packs/questions:
   GET /api/questions?type=&locale=&category=
   The server can expand `rounds[*].questions` accordingly.

## Integration (Admin UI)
- Drag&drop the JSON file into /admin import page.
- Review validation results (AJV/Zod).
- Save to DB. Then upload audio/video and attach to MELODY/SCENE with the same pack filter.

## Notes
- All geography coordinates are for large world cities; toleranceKm is modest (25–100).
- Fact/Myth and Timeline sets avoid controversial facts.
- Media rounds use placeholder IDs; replace with royalty-free or licensed assets before playing.

