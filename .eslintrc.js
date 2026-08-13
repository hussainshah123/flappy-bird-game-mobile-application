module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    {
      // Bitwise arithmetic is the point in the PRNG and hash helpers.
      files: ['src/game/art/paths.ts', 'src/game/physics.ts'],
      rules: { 'no-bitwise': 'off' },
    },
  ],
};
