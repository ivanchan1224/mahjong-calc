module.exports = ({ config }) => {
  const baseUrl = process.env.PWA_BASE_PATH || '';
  if (!baseUrl) {
    return config;
  }
  return {
    ...config,
    experiments: {
      ...(config.experiments || {}),
      baseUrl,
    },
  };
};
