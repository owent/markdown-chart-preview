const loaders = {
  'africa_110m': () => import('../../vendor/plotly/africa_110m.json').then((module) => module.default),
  'africa_50m': () => import('../../vendor/plotly/africa_50m.json').then((module) => module.default),
  'antarctica_110m': () => import('../../vendor/plotly/antarctica_110m.json').then((module) => module.default),
  'antarctica_50m': () => import('../../vendor/plotly/antarctica_50m.json').then((module) => module.default),
  'asia_110m': () => import('../../vendor/plotly/asia_110m.json').then((module) => module.default),
  'asia_50m': () => import('../../vendor/plotly/asia_50m.json').then((module) => module.default),
  'europe_110m': () => import('../../vendor/plotly/europe_110m.json').then((module) => module.default),
  'europe_50m': () => import('../../vendor/plotly/europe_50m.json').then((module) => module.default),
  'north-america_110m': () => import('../../vendor/plotly/north-america_110m.json').then((module) => module.default),
  'north-america_50m': () => import('../../vendor/plotly/north-america_50m.json').then((module) => module.default),
  'oceania_110m': () => import('../../vendor/plotly/oceania_110m.json').then((module) => module.default),
  'oceania_50m': () => import('../../vendor/plotly/oceania_50m.json').then((module) => module.default),
  'south-america_110m': () => import('../../vendor/plotly/south-america_110m.json').then((module) => module.default),
  'south-america_50m': () => import('../../vendor/plotly/south-america_50m.json').then((module) => module.default),
  'usa_110m': () => import('../../vendor/plotly/usa_110m.json').then((module) => module.default),
  'usa_50m': () => import('../../vendor/plotly/usa_50m.json').then((module) => module.default),
  'world_110m': () => import('../../vendor/plotly/world_110m.json').then((module) => module.default),
  'world_50m': () => import('../../vendor/plotly/world_50m.json').then((module) => module.default),
};

export async function installGeo(layout) {
  const scopes = new Set(['world']);
  for (const [name, geo] of Object.entries(layout ?? {})) {
    if (/^geo\d*$/.test(name) && typeof geo?.scope === 'string') scopes.add(geo.scope.replaceAll(' ', '-'));
  }
  const cache = (window.PlotlyGeoAssets ??= { topojson: {} }).topojson;
  for (const scope of scopes) {
    for (const resolution of [110, 50]) {
      const key = `${scope}_${resolution}m`;
      if (!Object.hasOwn(loaders, key)) throw Error(`Unsupported offline Plotly geo scope: ${scope}.`);
      cache[key] ??= await loaders[key]();
    }
  }
}
