// Jest stub: the real module is ESM and needs the native app.
module.exports = {
  Asset: {
    fromModule: () => ({ downloadAsync: () => Promise.resolve({ localUri: 'file:///cache/asset' }) }),
  },
};
