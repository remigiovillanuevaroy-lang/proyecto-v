module.exports = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.js'],
  transform: {
    '^.+\\.[jt]sx?$': 'babel-jest'
  },
  moduleNameMapper: {
    '^react-router/dom$': '<rootDir>/node_modules/react-router/dist/development/dom-export.js',
    '\\.(css|less|scss)$': 'identity-obj-proxy',
    '\\.(gif|jpe?g|png|svg|webp)$': '<rootDir>/src/test/fileMock.cjs'
  },
  clearMocks: true
};
