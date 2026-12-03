import {validateTimingInventory} from './timing-source.mjs';
import {compare} from './timing-comparison.mjs';
import {fetchJson} from './resource-loader.mjs';


export async function discoverSource({catalogUrl,fixtureUrl,load=fetchJson}) {
  try {
    const catalog = await load(catalogUrl);
    const session = catalog.sessions.find(item => item.session_key === 9590);
    if (!session) throw Error('Monza session is unavailable');
    const inventory = await load(new URL(session.laps_url, catalogUrl));
    validateTimingInventory(inventory,session.provider,session.revision);
    return {
      ...inventory,
      provider: session.provider,
      async compare(parameters) {
        const url = new URL(session.comparison_url, catalogUrl);
        url.search = parameters.toString();
        return load(url);
      }
    };
  } catch {
    const fixture = await load(fixtureUrl);
    validateTimingInventory(fixture,fixture.provider,fixture.revision);
    if(fixture.provider!=='fixture') throw new TypeError('Expected synthetic fixture');
    const lapsByKey = new Map(fixture.laps.map(lap => [
      lap.driver_number + ':' + lap.lap, lap
    ]));
    return {
      ...fixture,
      compare(parameters) {
        const first = lapsByKey.get('1:' + parameters.get('a'));
        const second = lapsByKey.get('4:' + parameters.get('b'));
        if (!first || !second) throw Error('Sample lap is unavailable');
        return {first, second, sectors: compare(first, second)};
      }
    };
  }
}

