const development = process.env.NODE_ENV === 'development';

const reactOptimizePreset = [
  '@babel/plugin-transform-react-constant-elements',
  // Leaves out transform-react-inline-elements plugin due to incompatibility with Emotion
];

const presetEnv = [
  '@babel/preset-env',
  {
    targets: { electron: require('electron/package.json').version },
  },
];

const presetTypescript = ['@babel/preset-typescript', { onlyRemoveTypeImports: false }];
const presetReact = [
  '@babel/preset-react',
  { development, runtime: 'automatic' },
];
// The preset includes two plugins:
// - jotai-babel/plugin-react-refresh preserves atoms during hot reload
// - jotai-babel/plugin-debug-label adds debug labels to atoms
const presetJotai = 'module:jotai-babel/preset';

const devPlugins = [];
const prodPlugins = [];
const polyfillsPlugin = ['babel-plugin-polyfill-corejs3', {
  method: 'usage-global', version: require('core-js/package.json').version,
  targets: { electron: require('electron/package.json').version },
}];

export const rendererBabelConfig = ({ hot } = {}) => {
  const plugins = [
    polyfillsPlugin,
    ['@emotion', { sourceMap: development }],
    ...(development ? devPlugins : [...prodPlugins, ...reactOptimizePreset]),
  ];
  if (hot) {
    plugins.unshift('react-refresh/babel');
  }

  return [
    {
      test: /\.jsx?$/,
      exclude: /node_modules/,
      use: {
        loader: 'babel-loader',
        options: {
          cacheDirectory: true,
          plugins,
          presets: [presetEnv, presetReact, presetJotai],
        },
      },
    },
    {
      test: /\.ts$/,
      exclude: /node_modules/,
      use: {
        loader: 'babel-loader',
        options: {
          cacheDirectory: true,
          plugins,
          presets: [presetEnv, presetTypescript, presetJotai],
        },
      },
    },
    {
      test: /\.tsx$/,
      exclude: /node_modules/,
      use: {
        loader: 'babel-loader',
        options: {
          cacheDirectory: true,
          plugins,
          presets: [presetEnv, presetTypescript, presetReact, presetJotai],
        },
      },
    },
  ];
};

export const mainBabelConfig = () => [
  {
    test: /\.js?$/,
    exclude: /node_modules/,
    use: {
      loader: 'babel-loader',
      options: {
        cacheDirectory: true,
        plugins: [polyfillsPlugin, ...(development ? devPlugins : prodPlugins)],
        presets: [presetEnv],
      },
    },
  },
  {
    test: /\.ts?$/,
    exclude: /node_modules/,
    use: {
      loader: 'babel-loader',
      options: {
        cacheDirectory: true,
        plugins: [polyfillsPlugin, ...(development ? devPlugins : prodPlugins)],
        presets: [presetEnv, presetTypescript],
      },
    },
  },
];
