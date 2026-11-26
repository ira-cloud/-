/** Home-screen and lock-screen widgets. The App Group must match app.json and src/services/widget.ts. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'OrientirWidget',
  displayName: 'Ориентир',
  deploymentTarget: '17.0',
  bundleIdentifier: '.widget',
  colors: {
    $accent: '#D9776B',
    $widgetBackground: '#FBF7F0', // same paper in dark mode: the widget text is dark
  },
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
