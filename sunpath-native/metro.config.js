const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;

const config = getDefaultConfig(projectRoot);

config.projectRoot = projectRoot;
config.watchFolders = [projectRoot, path.resolve(__dirname, 'packages')];

// Ensure we resolve the root index.tsx as entry
config.resolver.platforms = ['native', 'android', 'ios', 'web'];

// Ensure node_modules resolution works from project root
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];

// Add project root's node_modules to extraNodeModules for nested resolution
config.resolver.extraNodeModules = {
  'react-native-web': path.resolve(projectRoot, 'node_modules/react-native-web'),
  'react-native-web/dist/index': path.resolve(projectRoot, 'node_modules/react-native-web/dist/index.js'),
  'react-dom': path.resolve(projectRoot, 'node_modules/react-dom'),
};

// Disable hierarchical lookup to force using extraNodeModules
config.resolver.disableHierarchicalLookup = true;

console.log('METRO CONFIG LOADED', projectRoot);

module.exports = config;