# ATMOS · Interactive weather globe

[Explore the globe](https://atmos-3d.vankata034.chatgpt.site/?lang=en) · [Rendering code](dist/map.js) · [Weather requests](dist/app.js)

Rotate the globe, search for a city or select a point to see its local forecast. Switch between wind, temperature, precipitation, cloud cover and pressure to compare the same region across layers.

![ATMOS showing wind over Europe and northern Africa](docs/preview.webp)

## How it works

The globe uses D3 and a sampled weather grid. It interpolates values between points and draws moving particles to show wind direction. A separate forecast request supplies local conditions for the selected point. Zooming changes the view without increasing the grid resolution.

**Try it** — Select Sofia, change layers and then pick a city in another time zone. The forecast should follow the selected location and display its local time.

## Run locally

From the repository root, run `python -m http.server 8000 --directory dist` and open [the English interface](http://localhost:8000/?lang=en). An internet connection is required for forecasts.

## Data and limits

Weather data comes from [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The global view uses NOAA GFS samples on a 15° grid. Small weather systems can fall between samples. Place names come from [GeoNames](https://www.geonames.org/) and map boundaries from [Natural Earth](https://www.naturalearthdata.com/).
