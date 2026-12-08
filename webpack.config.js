const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');
const OverwolfPlugin = require('./overwolf.webpack');

const windows = [
  { name: 'background', entry: './src/background/index.ts', template: './src/background/background.html' },
  { name: 'desktop', entry: './src/windows/desktop/index.ts', template: './src/windows/desktop/desktop.html' },
  { name: 'in_game', entry: './src/windows/in_game/index.ts', template: './src/windows/in_game/in_game.html' },
  { name: 'notices', entry: './src/windows/notices/index.ts', template: './src/windows/notices/notices.html' },
];

module.exports = (env = {}, argv = {}) => ({
  entry: Object.fromEntries(windows.map(w => [w.name, w.entry])),
  devtool: argv.mode === 'production' ? false : 'inline-source-map',
  module: {
    rules: [
      {
        test: /\.ts$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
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
    clean: true,
  },
  plugins: [
    new CopyPlugin({ patterns: [{ from: 'public', to: './' }] }),
    ...windows.map(w => new HtmlWebpackPlugin({
      template: w.template,
      filename: `${w.name}.html`,
      chunks: [w.name],
    })),
    new OverwolfPlugin(env),
  ],
});
