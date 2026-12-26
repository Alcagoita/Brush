import dev from '../../android/app/google-services-dev.json';
import prod from '../../android/app/google-services-prod.json';
import { googleWebClientId } from '../../src/config/oauthClient';

/** KAN-645: a build signs in with Google on the project it was built for. */
it.each([['brush-away', prod], ['brush-away-dev', dev]])('%s uses the web client of its own Firebase config', (project, config) => {
  expect(config.project_info.project_id).toBe(project);
  const web = config.client[0].oauth_client.find(client => client.client_type === 3);
  expect(googleWebClientId(project)).toBe(web?.client_id);
});

it('falls back to PROD when the project is not known', () => {
  expect(googleWebClientId(undefined)).toBe(googleWebClientId('brush-away'));
});
