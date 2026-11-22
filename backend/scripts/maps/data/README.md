# Podaci za build stvarnih mapa

- `bih-entities-1997.geojson` — Dayton entiteti Republika Srpska i Federacija BiH
  (geoBoundaries ADM1; u izvoru je Brcko spojen u FBiH; mapa 1997 ga kroz borderFixes daje RS). Ide u git.
- `ne_*.geojson` — Natural Earth (countries, rivers, lakes). Skidaju se po potrebi,
  nisu u gitu. Izvor: https://github.com/nvkelso/natural-earth-vector (folder `geojson`).

Primjer builda Balkan 1997:

```bash
# u ovaj folder stavi ne_10m_admin_0_countries.geojson (v5.1.2), ne_10m_rivers_lake_centerlines.geojson,
# ne_10m_lakes.geojson (i po zelji 50m varijante)
node backend/scripts/maps/buildRealMapPreset.js \
  backend/scripts/maps/configs/balkan-1997.json backend/scripts/maps/data
```
