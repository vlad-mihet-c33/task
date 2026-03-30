const path = require('path');

const sharedDir = path.resolve(__dirname, '../reflow-backend/shared');

module.exports = {
  webpack: {
    alias: {
      '@shared': sharedDir,
    },
    configure: (webpackConfig) => {
      // 1. Remove ModuleScopePlugin so imports outside src/ are allowed.
      const { resolve } = webpackConfig;
      if (resolve && resolve.plugins) {
        resolve.plugins = resolve.plugins.filter(
          (p) => p.constructor && p.constructor.name !== 'ModuleScopePlugin',
        );
      }

      // 2. Extend the babel-loader / ts-loader rule to also compile the shared dir.
      const oneOfRules = webpackConfig.module.rules.find((r) => r.oneOf);
      if (oneOfRules) {
        for (const rule of oneOfRules.oneOf) {
          // The CRA rule that handles TS/TSX in src/ has `include: paths.appSrc`
          if (
            rule.test &&
            rule.test.toString().includes('ts') &&
            rule.include
          ) {
            // Extend include to also cover the shared dir
            rule.include = Array.isArray(rule.include)
              ? [...rule.include, sharedDir]
              : [rule.include, sharedDir];
          }
        }
      }

      return webpackConfig;
    },
  },
};
