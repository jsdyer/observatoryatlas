# Observatory Atlas

[Find a Canadian observatory](https://coolcode.ca/observatoryatlas/) · By Jeffrey Dyer

Compare telescope nights, tours and online programs across Canada. Use the program and admission filters together, select a place, then open the operator’s schedule. You can copy a link to one place or print a visit card with the source address.

<!-- coolcode:guide -->
Search for Burnaby and choose Online viewing. SFU’s Trottier Observatory holds its last Friday session online only. For Halifax, Burke-Gaffney’s free weekend open houses require an online reservation and the selected night depends on the weather.
Open Tonight’s sky in Nightfinder on a public card to compare the Moon and darkness at that site. Return to the card to check the operator’s schedule.
<!-- /coolcode:guide -->

## What the guide covers

The December 18, 2026 review includes 20 public entries across ten provinces, plus one private research site and one members’ facility. Both restricted listings appear only when requested. A campus observing program may meet outside a dome. The Winnipeg planetarium stream is included as an online alternative. The admission label covers the featured activity. A free event can require a ticket, and parking or other activities can cost extra.

The directory is a hand-reviewed reference. It cannot confirm tonight’s opening, available seats, physical accessibility or sky conditions. Always use the dated operator announcement before leaving. For example, [Saint Mary’s](https://observatory.smu.ca/bgo-visit/public-open-houses) explains its stairs and weekend weather policy and [SFU](https://www.sfu.ca/science/community/trottier-observatory---courtyard/starry-nights.html) explains Starry Nights. The [directory](https://coolcode.ca/observatoryatlas/#sources) includes a static operator link for every listing even with scripting disabled. Site names, visitor notes, review date and links are in [web/sites.json](web/sites.json).

Station identifiers are selected name and place matches in the [Minor Planet Center Observatory Codes API](https://docs.minorplanetcenter.net/mpc-ops-docs/apis/obscodes/). A registered station does not imply a visitor program. No code is assigned where the name or facility is uncertain. The location points are approximate town or campus locations. A private research location is represented by the nearby town only. For directions always use the operator’s instructions.

## Plan the sky at a public site

Choose [Trottier Observatory](https://coolcode.ca/observatoryatlas/#site-trottier) and follow [Tonight’s sky in Nightfinder](https://coolcode.ca/nightfinder/?observatory=trottier#sky-summary). Nightfinder calculates the local night at the same approximate location. Change the date to match an announced session and check the Moon, planets and visibility windows. **Programs and access in Observatory Atlas** returns to that card. Always confirm access with the operator, especially for online programs and daytime tours.

Only the public program ID crosses between tools. Distance origins, filters and searches stay here. Research and members-only entries have no site link. Both tools keep their own anonymous counters.

## Map and privacy

The map uses [Natural Earth’s public-domain 1:50m Admin 1 layer](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-1-states-provinces/) with a southern Canada crop. Nearby markers can overlap and selecting a group offers the matching places individually. Keyboard users can select any of the same records in Places. The map and markers use a spherical Lambert conformal conic projection, standard parallels 49° and 77° N, central meridian 94° W. Distance order uses the haversine great-circle distance on a sphere of radius 6,371 km. Estimated kilometres use approximate locations and exclude roads, ferries and terrain.

For example, use **Sort by distance** and enter 44.65, −63.57 for downtown Halifax. Burke-Gaffney should appear first at about 2 km. Coordinates, filters and queries stay in tab memory. The app requests no device location and stores no searches. The shared counter on CoolCode records anonymous aggregate opens for the tool ID. Copying a link puts only the public place ID in its fragment, such as [Trottier](https://coolcode.ca/observatoryatlas/#site-trottier). Opening a source or another tool visits that destination.

## Expand or customize

1. Edit `web/sites.json`. Change `featured` to any public listing ID to change the first place. To add a program, copy a similar record, assign a unique lowercase hyphenated `id` and replace the identity, operator, province code, city, approximate coordinates and notes. Use the operator’s HTTPS visitor page for `source`. Optional `extra` links to a second official page, `aliases` adds search terms, and `mpc` is a three-character string.
2. Describe the program in `types` using `observe`, `tour`, `online` or `visit`. For a public listing set `booking` to `book`, `drop` or `check`, and `cost` to `free`, `paid`, `donation` or `check`. Use `research` or `members` with both booking and cost set to `none` for restricted listings. Keep uncertain visitor programs separate from confirmed telescope sessions. Avoid storing private coordinates. Confirm additional vocabulary in `web/model.mjs` and ensure new points fit the map. Counts and filter choices follow the records.
3. For a public Nightfinder link, add a verified IANA `zone` to the listing. Keep existing IDs stable. The current zones follow local communities in Nightfinder’s bundled Canadian gazetteer. From a sibling Nightfinder checkout, run `node scripts/sync-observatories.mjs ../observatoryatlas/web/sites.json`. Review the public snapshot and test both directions. Publish new Nightfinder IDs before linking to them from Atlas. Omit the zone to leave a new card unlinked until it is ready.
4. To refresh, review every operator’s current access terms, special events and closures. Check each identifier against the MPC’s JSON response for the corresponding code. Update the notes, related examples or tests, and the top-level `reviewed` date only after that editorial check. Ordinary builds make no data requests and preserve this date. Past versions remain available through Git history. There are no API keys, hosted lookups, scheduled collectors or freshness probes.
5. Run the checks below and preview the result. Commit the new inputs alongside any code and documentation changes. Push to `main` for the existing **Browser tool · Check and publish** workflow. Confirm the actual [live result](https://coolcode.ca/observatoryatlas/), then reconcile the catalogue, guide, unscheduled-source review, repository audit, visitor Worker registry and sitemap following the [CoolCode tool lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md). The project is a curated reference and has no scheduled workflows to guard.

## Checks

Use Python 3.12+ and Node 24+. The normal app and build need only the standard libraries.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Check the preview at [localhost](http://localhost:8000/). Browser checks use Playwright as a test-only dependency.

```sh
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install --with-deps chromium
python3 tests/browser_smoke.py
```

The basemap is checked in. Reproduce it only if updating geography. The optional converter uses pyshp outside the normal build.

```sh
python3 -m pip install pyshp
curl -fL https://naturalearth.s3.amazonaws.com/50m_cultural/ne_50m_admin_1_states_provinces.zip -o /tmp/provinces.zip
python3 scripts/make_map.py /tmp/provinces.zip
```
