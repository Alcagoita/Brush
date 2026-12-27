import { poiApiUrl } from '../../src/config/poiApiUrl';

/** KAN-681: a Dev build never asks PROD's Worker, and a PROD build never asks Dev's. */
it.each([
  ['brush-away-dev', 'https://poi-api-dev.brushaway.app'],
  ['brush-away', 'https://poi-api.brushaway.app'],
  ['some-other-project', 'https://poi-api.brushaway.app'],
  [undefined, 'https://poi-api.brushaway.app'],
])('%s asks %s', (project, address) => {
  expect(poiApiUrl(project)).toBe(address);
});

it.each([
  ['brush-away-dev', 'https://poi-api-dev.brushaway.app'],
  ['brush-away', 'https://poi-api.brushaway.app'],
])('the app built for %s calls %s', (projectId, address) => {
  jest.isolateModules(() => {
    jest.doMock('@react-native-firebase/app', () => ({ getApp: () => ({ options: { projectId } }) }));
    expect(require('../../src/services/poiApi').POI_API_BASE_URL).toBe(address);
  });
});
