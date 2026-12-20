const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Configures Android release signing from environment variables only
 * (PEARL_KEYSTORE_PATH, PEARL_KEYSTORE_PASSWORD, PEARL_KEY_ALIAS, PEARL_KEY_PASSWORD),
 * keeping debug and release signing keys strictly separate and never storing secrets in Git.
 */
module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;

    if (!contents.includes('signingConfigs.release')) {
      contents = contents.replace(
        /signingConfigs\s*\{[\s\S]*?debug\s*\{[\s\S]*?\}\s*\}/,
        (match) => `${match.slice(0, -1)}
        release {
            def ksPath = System.getenv("PEARL_KEYSTORE_PATH")
            if (ksPath) {
                storeFile file(ksPath)
                storePassword System.getenv("PEARL_KEYSTORE_PASSWORD")
                keyAlias System.getenv("PEARL_KEY_ALIAS")
                keyPassword System.getenv("PEARL_KEY_PASSWORD")
            }
        }
    }`
      );

      contents = contents.replace(
        /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
        '$1signingConfig System.getenv("PEARL_KEYSTORE_PATH") ? signingConfigs.release : signingConfigs.debug'
      );
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
};
