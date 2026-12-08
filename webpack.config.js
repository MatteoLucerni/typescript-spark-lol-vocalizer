const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');

const windows = [
  { name: 'background', entry: './src/background/index.ts', template: './src/background/background.html' },
  { name: 'desktop', entry: './src/windows/desktop/index.ts', template: './src/windows/desktop/desktop.html' },
  { name: 'notices', entry: './src/windows/notices/index.ts', template: './src/windows/notices/notices.html' },
];

const tsRule = {
  test: /\.ts$/,
  use: 'ts-loader',
  exclude: /node_modules/,
};

const electronConfig = (argv, target, name, entry) => ({
  name,
  target,
  entry: { [name]: entry },
  devtool: argv.mode === 'production' ? false : 'inline-source-map',
  module: { rules: [tsRule] },
  resolve: { extensions: ['.ts', '.js'] },
  node: { __dirname: false },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js',
  },
});

const rendererConfig = argv => ({
  name: 'renderer',
  target: 'web',
  entry: Object.fromEntries(windows.map(w => [w.name, w.entry])),
  devtool: argv.mode === 'production' ? false : 'inline-source-map',
  module: {
    rules: [
      tsRule,
      {
        test: /\.css$/i,
        use: ['style-loader', { loader: 'css-loader', options: { url: { filter: url => !url.startsWith('img/') } } }],
      },
      {
        test: /\.(woff2?|eot|ttf|otf|svg|png|jpg|gif)$/,
        type: 'asset/resource',
      },
      {
        resourceQuery: /raw/,
        type: 'asset/source',
      },
    ],
  },
  resolve: {
    extensions: ['.ts', '.js'],
  },
  performance: {
    hints: false,
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'js/[name].js',
    clean: { keep: /^(main|preload)\.js$/ },
  },
  plugins: [
    new CopyPlugin({ patterns: [{ from: 'public', to: './' }] }),
    ...windows.map(w => new HtmlWebpackPlugin({
      template: w.template,
      filename: `${w.name}.html`,
      chunks: [w.name],
    })),
  ],
});

module.exports = (env = {}, argv = {}) => [
  rendererConfig(argv),
  electronConfig(argv, 'electron-main', 'main', './src/main/index.ts'),
  electronConfig(argv, 'electron-preload', 'preload', './src/preload/index.ts'),
];
