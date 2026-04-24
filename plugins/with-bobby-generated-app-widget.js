const { withDangerousMod } = require('@expo/config-plugins');

const { ensureIosWidgetTarget } = require('../scripts/ensure-ios-widget-target');

module.exports = function withBobbyGeneratedAppWidget(config) {
  return withDangerousMod(config, [
    'ios',
    async (modConfig) => {
      ensureIosWidgetTarget(modConfig.modRequest.projectRoot);
      return modConfig;
    },
  ]);
};
