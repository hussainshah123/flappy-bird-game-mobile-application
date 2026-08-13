module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: [
    '@shopify/react-native-skia/jestSetup.js',
    '<rootDir>/jest.setup.js',
  ],
  // These ship untranspiled ESM/Flow and must go through babel.
  transformIgnorePatterns: [
    'node_modules/(?!(?:@react-native|react-native|@react-navigation|react-native-.*|@shopify/react-native-skia)/)',
  ],
};
