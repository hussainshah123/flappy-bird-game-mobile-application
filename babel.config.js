module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // Must stay last: the worklets plugin rewrites the output of every other transform.
  plugins: ['react-native-worklets/plugin'],
};
