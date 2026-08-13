/**
 * @format
 */

// Must be the first import in the app: gesture-handler installs native event
// hooks that have to exist before any view is mounted.
import 'react-native-gesture-handler';

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);
